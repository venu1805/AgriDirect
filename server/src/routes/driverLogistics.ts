import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, AuthRequest } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { createNotification, recordAuditLog } from '../lib/audit.js';
import { calculateFareBreakdown, recommendTrucksForShipment } from '../services/smartLogisticsService.js';

const router = Router();

const TRIP_STATUSES = [
  'BOOKING_RECEIVED',
  'BOOKING_ACCEPTED',
  'TRAVELLING_TO_PICKUP',
  'ARRIVED_AT_PICKUP',
  'PRODUCE_LOADING',
  'PICKUP_COMPLETED',
  'IN_TRANSIT',
  'ARRIVED_AT_DESTINATION',
  'DELIVERY_VERIFICATION',
  'DELIVERY_COMPLETED',
] as const;

// --- 1. Smart Truck Recommendations & Pickup Options (Buyer) ---
router.get('/pickup-options', authenticate, authorize('BUYER', 'ADMIN'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const [farmers, orders] = await Promise.all([
    prisma.farmer.findMany({
      include: { user: { select: { name: true, phone: true } }, products: { where: { isActive: true }, take: 3 } },
      take: 20,
    }),
    company
      ? prisma.order.findMany({
          where: { buyerId: company.id, status: { not: 'CANCELLED' } },
          include: { farmer: true, product: true },
          orderBy: { createdAt: 'desc' },
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  res.json({
    farmers: farmers.map((f) => ({
      id: f.id,
      farmName: f.farmName,
      farmLocation: f.farmLocation,
      district: f.district,
      state: f.state,
      latitude: f.latitude,
      longitude: f.longitude,
      products: f.products.map((p) => ({ id: p.id, name: p.name, availableQtyKg: p.availableQtyKg })),
    })),
    orders: orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      produceName: o.product?.name || 'Agricultural Produce',
      quantityKg: o.quantityKg,
      farmerId: o.farmerId,
      farmName: o.farmer.farmName,
      pickupAddress: `${o.farmer.farmLocation}, ${o.farmer.district}`,
      pickupDistrict: o.farmer.district,
      pickupLat: o.farmer.latitude,
      pickupLng: o.farmer.longitude,
      destinationAddress: o.deliveryAddress,
    })),
    defaultDestination: company
      ? {
          address: `${company.businessLocation}, ${company.district}`,
          district: company.district,
          lat: company.latitude,
          lng: company.longitude,
        }
      : null,
  });
});

router.post('/recommend-trucks', authenticate, authorize('BUYER', 'ADMIN'), async (req: AuthRequest, res) => {
  const quantityKg = Number(req.body.quantityKg || 1000);
  const requiresRefrigeration = Boolean(req.body.requiresRefrigeration);
  const pickupLat = Number(req.body.pickupLat || 13.0053);
  const pickupLng = Number(req.body.pickupLng || 77.9383);
  const destLat = Number(req.body.destLat || 12.9716);
  const destLng = Number(req.body.destLng || 77.5946);

  const result = await recommendTrucksForShipment({
    quantityKg,
    requiresRefrigeration,
    pickupLat,
    pickupLng,
    destLat,
    destLng,
  });

  res.json({
    ...result,
    fareNote: 'All charges (Base Fare, Distance, Loading, Refrigeration, 5% GST) are displayed upfront with zero hidden charges.',
  });
});

// --- 2. Buyer Truck Booking & Payment (ONLY BUYER CAN CONFIRM & PAY) ---
const bookingSchema = z.object({
  orderId: z.string().optional(),
  farmerId: z.string().optional(),
  vehicleId: z.string().min(1),
  produceName: z.string().min(2),
  quantityKg: z.coerce.number().positive(),
  requiresRefrigeration: z.boolean().default(false),
  pickupAddress: z.string().min(3),
  pickupDistrict: z.string().min(2),
  pickupLat: z.coerce.number().default(13.0053),
  pickupLng: z.coerce.number().default(77.9383),
  destinationAddress: z.string().min(3),
  destinationDistrict: z.string().min(2),
  destLat: z.coerce.number().default(12.9716),
  destLng: z.coerce.number().default(77.5946),
  expectedPickupDate: z.string(),
  expectedDeliveryDate: z.string(),
  truckCount: z.coerce.number().int().min(1).max(5).default(1),
});

router.post('/bookings', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  try {
    const parsed = bookingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid booking fields', details: parsed.error.flatten() });
      return;
    }

    const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
    if (!company) {
      res.status(404).json({ error: 'Buyer company profile not found' });
      return;
    }

    const d = parsed.data;
    const selectedVehicle = await prisma.vehicle.findUnique({
      where: { id: d.vehicleId },
      include: { driver: true },
    });
    if (!selectedVehicle || !selectedVehicle.driver || selectedVehicle.driver.verificationStatus !== 'VERIFIED') {
      res.status(400).json({ error: 'Selected vehicle or verified driver is unavailable' });
      return;
    }

    const rec = await recommendTrucksForShipment({
      quantityKg: d.quantityKg,
      requiresRefrigeration: d.requiresRefrigeration,
      pickupLat: d.pickupLat,
      pickupLng: d.pickupLng,
      destLat: d.destLat,
      destLng: d.destLng,
    });

    const trucksNeeded = Math.max(1, d.truckCount);
    const groupCode = trucksNeeded > 1 ? `GRP-TRK-${Date.now().toString().slice(-6)}` : null;

    // Support multiple truck bookings for large orders
    const createdBookings = [];
    let remainingQty = d.quantityKg;

    for (let i = 0; i < trucksNeeded; i++) {
      const candidateOption = rec.options[i] || rec.options[0];
      const vehicleForLeg = i === 0 ? selectedVehicle : await prisma.vehicle.findUnique({ where: { id: candidateOption.vehicleId }, include: { driver: true } });
      if (!vehicleForLeg) continue;

      const lotQty = i === trucksNeeded - 1 ? remainingQty : Math.min(remainingQty, vehicleForLeg.capacityKg);
      remainingQty = Math.max(0, remainingQty - lotQty);

      const fare = await calculateFareBreakdown({
        vehicleCategory: vehicleForLeg.vehicleCategory,
        distanceKm: rec.distanceKm,
        requiresRefrigeration: d.requiresRefrigeration,
      });

      const booking = await prisma.truckBooking.create({
        data: {
          bookingNumber: `TRK-${Date.now().toString().slice(-6)}-${i + 1}`,
          bookingGroupCode: groupCode,
          orderId: d.orderId || null,
          buyerId: company.id,
          farmerId: d.farmerId || null,
          vehicleId: vehicleForLeg.id,
          driverId: null, // Remains null until a verified driver accepts (prevents double-claim)
          produceName: d.produceName,
          quantityKg: lotQty > 0 ? lotQty : d.quantityKg,
          requiresRefrigeration: d.requiresRefrigeration,
          pickupAddress: d.pickupAddress,
          pickupDistrict: d.pickupDistrict,
          pickupLat: d.pickupLat,
          pickupLng: d.pickupLng,
          destinationAddress: d.destinationAddress,
          destinationDistrict: d.destinationDistrict,
          destLat: d.destLat,
          destLng: d.destLng,
          distanceKm: rec.distanceKm,
          expectedPickupDate: new Date(d.expectedPickupDate),
          expectedDeliveryDate: new Date(d.expectedDeliveryDate),
          status: 'REQUESTED',
          paymentStatus: 'PENDING',
          fare: { create: fare },
        },
        include: { fare: true, vehicle: true },
      });

      createdBookings.push(booking);
    }

    // Notify verified available drivers
    const verifiedDrivers = await prisma.driver.findMany({
      where: { verificationStatus: 'VERIFIED', isAvailable: true },
      take: 8,
    });
    for (const drv of verifiedDrivers) {
      await createNotification({
        userId: drv.userId,
        type: 'SHIPMENT',
        title: `New Truck Booking Request: ${d.produceName}`,
        message: `${d.pickupDistrict} → ${d.destinationDistrict} (${d.quantityKg} kg). Open Driver Dashboard to accept.`,
        link: '/driver/dashboard',
      });
    }

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'TRUCK_BOOKING_CREATED',
      entityType: 'TruckBooking',
      entityId: createdBookings[0]?.id,
      details: { count: createdBookings.length, quantityKg: d.quantityKg },
    });

    res.status(201).json({
      booking: createdBookings[0],
      bookings: createdBookings,
    });
  } catch (err) {
    console.error('Create truck booking error:', err);
    res.status(500).json({ error: 'Failed to create truck booking' });
  }
});

router.post('/bookings/:id/pay', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const booking = await prisma.truckBooking.findUnique({
    where: { id: String(req.params.id) },
    include: { fare: true, farmer: true },
  });

  if (!company || !booking || booking.buyerId !== company.id) {
    res.status(403).json({ error: 'Only the booking Buyer can pay for transportation' });
    return;
  }
  if (booking.paymentStatus === 'PAID') {
    res.status(400).json({ error: 'Booking transportation fare is already paid' });
    return;
  }

  const paymentRef = `DEMO-TRK-PAY-${Date.now().toString().slice(-7)}`;
  const updated = await prisma.truckBooking.update({
    where: { id: booking.id },
    data: { paymentStatus: 'PAID', paymentRef },
    include: { fare: true },
  });

  await recordAuditLog({
    actorId: req.user!.userId,
    action: 'TRUCK_BOOKING_PAID_DEMO',
    entityType: 'TruckBooking',
    entityId: booking.id,
    details: { paymentRef, totalPayable: booking.fare?.totalPayable },
  });

  res.json({
    booking: updated,
    disclaimer: 'Demo Mode Transportation Payment recorded. No real money transferred.',
  });
});

router.get('/buyer-bookings', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const bookings = await prisma.truckBooking.findMany({
    where: { buyerId: company?.id || 'none' },
    include: {
      fare: true,
      farmer: true,
      driver: true,
      vehicle: true,
      trip: {
        include: {
          locations: { orderBy: { recordedAt: 'desc' }, take: 10 },
          statusHistory: { orderBy: { createdAt: 'asc' } },
          proofs: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ bookings });
});

router.post('/trips/:tripId/buyer-verify-delivery', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const trip = await prisma.trip.findUnique({
    where: { id: String(req.params.tripId) },
    include: {
      booking: { include: { fare: true, farmer: true } },
      driver: true,
    },
  });

  if (!company || !trip || trip.booking.buyerId !== company.id) {
    res.status(403).json({ error: 'Only the Buyer of this booking can verify delivery' });
    return;
  }

  const enteredOtp = String(req.body.otp || '').trim();
  if (enteredOtp !== trip.deliveryOtp) {
    res.status(400).json({ error: `Invalid delivery OTP. Expected 4-digit OTP shared with buyer.` });
    return;
  }

  const grossFare = trip.booking.fare?.totalPayable || 1500;
  const platformFee = 0; // Transparent zero hidden deduction in demo mode
  const netEarning = grossFare - platformFee;

  const result = await prisma.$transaction(async (tx) => {
    const updatedTrip = await tx.trip.update({
      where: { id: trip.id },
      data: {
        status: 'DELIVERY_COMPLETED',
        deliveryVerifiedByBuyer: true,
        deliveryVerifiedAt: new Date(),
        locationSharingActive: false, // Stop location sharing upon completion
        completedAt: new Date(),
      },
    });

    await tx.tripStatusHistory.create({
      data: {
        tripId: trip.id,
        status: 'DELIVERY_COMPLETED',
        note: 'Buyer verified delivery via OTP. Location sharing stopped.',
        updatedByUserId: req.user!.userId,
      },
    });

    await tx.deliveryProof.create({
      data: {
        tripId: trip.id,
        proofType: 'OTP_VERIFICATION',
        otpVerified: true,
        notes: req.body.notes || 'Buyer OTP delivery verification completed.',
        confirmedByUserId: req.user!.userId,
      },
    });

    await tx.truckBooking.update({
      where: { id: trip.bookingId },
      data: { status: 'COMPLETED' },
    });

    await tx.vehicle.update({
      where: { id: trip.vehicleId },
      data: { status: 'AVAILABLE' },
    });

    const earning = await tx.driverEarning.upsert({
      where: { tripId: trip.id },
      update: {
        payoutStatus: trip.booking.paymentStatus === 'PAID' ? 'PAID' : 'PENDING',
        paidAt: trip.booking.paymentStatus === 'PAID' ? new Date() : null,
      },
      create: {
        driverId: trip.driverId,
        tripId: trip.id,
        bookingId: trip.bookingId,
        grossFare,
        platformFee,
        netEarning,
        payoutStatus: trip.booking.paymentStatus === 'PAID' ? 'PAID' : 'PENDING',
        payoutRef: trip.booking.paymentStatus === 'PAID' ? `DRV-PAY-${Date.now().toString().slice(-6)}` : null,
        paidAt: trip.booking.paymentStatus === 'PAID' ? new Date() : null,
      },
    });

    await tx.driver.update({
      where: { id: trip.driverId },
      data: {
        completedTrips: { increment: 1 },
        totalEarnings: { increment: netEarning },
      },
    });

    return { updatedTrip, earning };
  });

  await createNotification({
    userId: trip.driver.userId,
    type: 'PAYMENT',
    title: 'Trip Completed & Earning Recorded',
    message: `Buyer verified delivery for ${trip.booking.bookingNumber}. Earning: ₹${netEarning.toLocaleString('en-IN')}.`,
    link: '/driver/dashboard',
  });

  if (trip.booking.farmer) {
    await createNotification({
      userId: trip.booking.farmer.userId,
      type: 'SHIPMENT',
      title: 'Produce Delivery Verified',
      message: `${trip.booking.produceName} (${trip.booking.bookingNumber}) delivery verified by buyer.`,
      link: '/farmer/tracking',
    });
  }

  res.json(result);
});

// --- 3. Farmer Truck Tracking (NO Booking/Payment Required) ---
router.get('/farmer-tracking', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found' });
    return;
  }

  const bookings = await prisma.truckBooking.findMany({
    where: {
      OR: [{ farmerId: farmer.id }, { order: { farmerId: farmer.id } }],
    },
    include: {
      buyer: { select: { companyName: true, district: true } },
      driver: { select: { id: true, fullName: true, mobileNumber: true, currentLat: true, currentLng: true, rating: true } },
      vehicle: { select: { id: true, vehicleNumber: true, vehicleType: true, hasColdStorage: true } },
      trip: {
        include: {
          locations: { orderBy: { recordedAt: 'desc' }, take: 5 },
          statusHistory: { orderBy: { createdAt: 'asc' } },
          proofs: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Hide buyer financial fare internals from farmer tracking if unneeded; farmer pays ₹0
  res.json({
    bookings: bookings.map((b) => ({
      ...b,
      farmerChargeInr: 0,
      trackingNote: 'Transportation arranged & paid by Buyer. Real-time/simulated tracking stops automatically after delivery.',
    })),
  });
});

router.post('/trips/:tripId/farmer-confirm-pickup', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  const trip = await prisma.trip.findUnique({
    where: { id: String(req.params.tripId) },
    include: { booking: { include: { order: true, buyer: true } }, driver: true },
  });

  const isOwner =
    farmer &&
    trip &&
    (trip.booking.farmerId === farmer.id || trip.booking.order?.farmerId === farmer.id);

  if (!isOwner) {
    res.status(403).json({ error: 'Unauthorized pickup confirmation' });
    return;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const t = await tx.trip.update({
      where: { id: trip.id },
      data: {
        pickupConfirmedByFarmer: true,
        pickupConfirmedAt: new Date(),
        status: 'PICKUP_COMPLETED',
      },
    });
    await tx.tripStatusHistory.create({
      data: {
        tripId: trip.id,
        status: 'PICKUP_COMPLETED',
        note: req.body.notes || 'Farmer digitally confirmed produce pickup.',
        updatedByUserId: req.user!.userId,
      },
    });
    await tx.deliveryProof.create({
      data: {
        tripId: trip.id,
        proofType: 'PICKUP_CONFIRMATION',
        notes: req.body.notes || 'Farmer confirmed crate count & loading.',
        confirmedByUserId: req.user!.userId,
      },
    });
    return t;
  });

  await createNotification({
    userId: trip.booking.buyer.userId,
    type: 'SHIPMENT',
    title: 'Produce Pickup Confirmed by Farmer',
    message: `Farmer confirmed pickup for ${trip.booking.bookingNumber} (${trip.booking.produceName}).`,
    link: '/buyer/truck-booking',
  });

  res.json({ trip: updated });
});

// --- 4. Driver Dashboard, Requests, 10-Stage Trips, GPS, Vehicles, Earnings & Safety ---
router.get('/driver/overview', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({
    where: { userId: req.user!.userId },
    include: {
      vehicles: { include: { documents: true } },
      verifications: true,
      earnings: { include: { trip: { include: { booking: true } } }, orderBy: { createdAt: 'desc' } },
      emergencyReports: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });
  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found' });
    return;
  }

  const [openRequests, myTrips] = await Promise.all([
    driver.verificationStatus === 'VERIFIED'
      ? prisma.truckBooking.findMany({
          where: { status: 'REQUESTED', driverId: null },
          include: {
            fare: true,
            buyer: { select: { companyName: true, district: true } },
            farmer: { select: { farmName: true } },
            vehicle: true,
          },
          orderBy: { createdAt: 'desc' },
        })
      : Promise.resolve([]),
    prisma.trip.findMany({
      where: { driverId: driver.id },
      include: {
        booking: {
          include: {
            fare: true,
            buyer: { select: { companyName: true, contactPerson: true } },
            farmer: { select: { farmName: true, farmLocation: true } },
          },
        },
        vehicle: true,
        locations: { orderBy: { recordedAt: 'desc' }, take: 10 },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        proofs: true,
      },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const activeTrips = myTrips.filter((t) => !['DELIVERY_COMPLETED', 'CANCELLED'].includes(t.status));
  const completedTrips = myTrips.filter((t) => t.status === 'DELIVERY_COMPLETED');

  res.json({
    driver,
    stats: {
      newRequestsCount: openRequests.length,
      acceptedBookingsCount: myTrips.filter((t) => t.status === 'BOOKING_ACCEPTED').length,
      activeTripsCount: activeTrips.length,
      completedTripsCount: completedTrips.length,
      totalEarnings: driver.totalEarnings,
      pendingEarnings: driver.earnings
        .filter((e) => e.payoutStatus === 'PENDING')
        .reduce((s, e) => s + e.netEarning, 0),
    },
    openRequests,
    trips: myTrips,
    tripStages: TRIP_STATUSES,
  });
});

router.patch('/driver/availability', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const isAvailable = Boolean(req.body.isAvailable);
  const driver = await prisma.driver.update({
    where: { userId: req.user!.userId },
    data: { isAvailable },
  });
  await prisma.vehicle.updateMany({
    where: { driverId: driver.id, breakdownReported: false },
    data: { status: isAvailable ? 'AVAILABLE' : 'MAINTENANCE' },
  });
  res.json({ driver });
});

router.post('/driver/bookings/:id/accept', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({
    where: { userId: req.user!.userId },
    include: { vehicles: true },
  });
  if (!driver) {
    res.status(404).json({ error: 'Driver profile not found' });
    return;
  }
  if (driver.verificationStatus !== 'VERIFIED') {
    res.status(403).json({ error: 'Driver account must be approved by Admin before accepting bookings' });
    return;
  }

  const bookingId = String(req.params.id);
  const assignedVehicle = driver.vehicles[0];
  if (!assignedVehicle) {
    res.status(400).json({ error: 'Register a vehicle before accepting bookings' });
    return;
  }

  try {
    const trip = await prisma.$transaction(async (tx) => {
      // Atomic check prevents two drivers from accepting the same booking simultaneously
      const claim = await tx.truckBooking.updateMany({
        where: { id: bookingId, status: 'REQUESTED', driverId: null },
        data: {
          driverId: driver.id,
          vehicleId: assignedVehicle.id,
          status: 'ACCEPTED',
        },
      });
      if (claim.count === 0) {
        throw new Error('Booking already accepted by another driver or no longer available');
      }

      const booking = await tx.truckBooking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { buyer: true, farmer: true },
      });

      const otp = String(Math.floor(1000 + Math.random() * 9000));
      const createdTrip = await tx.trip.create({
        data: {
          bookingId: booking.id,
          driverId: driver.id,
          vehicleId: assignedVehicle.id,
          status: 'BOOKING_ACCEPTED',
          deliveryOtp: otp,
          etaMinutes: Math.max(30, Math.round((booking.distanceKm / 38) * 60)),
          isSimulatedGps: true,
          locationSharingActive: true,
          startedAt: new Date(),
          statusHistory: {
            create: [
              { status: 'BOOKING_RECEIVED', note: 'Booking submitted by buyer', updatedByUserId: booking.buyer.userId },
              { status: 'BOOKING_ACCEPTED', note: `Accepted by ${driver.fullName} (${assignedVehicle.vehicleNumber})`, updatedByUserId: req.user!.userId },
            ],
          },
          locations: {
            create: {
              latitude: driver.currentLat,
              longitude: driver.currentLng,
              speedKmh: 0,
              isSimulated: true,
            },
          },
        },
        include: { booking: { include: { buyer: true, farmer: true } }, vehicle: true },
      });

      await tx.vehicle.update({ where: { id: assignedVehicle.id }, data: { status: 'ON_ROUTE' } });
      return createdTrip;
    });

    await createNotification({
      userId: trip.booking.buyer.userId,
      type: 'SHIPMENT',
      title: `Driver Assigned: ${driver.fullName}`,
      message: `${driver.fullName} (${assignedVehicle.vehicleNumber}) accepted booking ${trip.booking.bookingNumber}. Delivery OTP: ${trip.deliveryOtp}.`,
      link: '/buyer/truck-booking',
    });

    if (trip.booking.farmer) {
      await createNotification({
        userId: trip.booking.farmer.userId,
        type: 'SHIPMENT',
        title: `Truck Assigned for Produce Pickup`,
        message: `${driver.fullName} (${assignedVehicle.vehicleNumber}, ${driver.mobileNumber}) will arrive for ${trip.booking.produceName}.`,
        link: '/farmer/tracking',
      });
    }

    res.status(201).json({ trip });
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});

router.post('/driver/bookings/:id/reject', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  await recordAuditLog({
    actorId: req.user!.userId,
    action: 'DRIVER_PASSED_BOOKING',
    entityType: 'TruckBooking',
    entityId: String(req.params.id),
    details: { reason: req.body.reason || 'Driver declined request' },
  });
  res.json({ message: 'Booking request declined' });
});

router.patch('/driver/trips/:tripId/status', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  const trip = await prisma.trip.findUnique({
    where: { id: String(req.params.tripId) },
    include: { booking: { include: { buyer: true, farmer: true } } },
  });

  if (!driver || !trip || trip.driverId !== driver.id) {
    res.status(403).json({ error: 'Unauthorized trip update' });
    return;
  }

  const nextStatus = String(req.body.status || '').toUpperCase();
  if (!TRIP_STATUSES.includes(nextStatus as (typeof TRIP_STATUSES)[number])) {
    res.status(400).json({ error: 'Invalid trip status' });
    return;
  }

  const stopSharing = nextStatus === 'DELIVERY_COMPLETED';
  const updated = await prisma.$transaction(async (tx) => {
    const t = await tx.trip.update({
      where: { id: trip.id },
      data: {
        status: nextStatus,
        locationSharingActive: !stopSharing,
        ...(nextStatus === 'IN_TRANSIT' ? { etaMinutes: Math.max(20, Math.round(trip.etaMinutes * 0.6)) } : {}),
        ...(stopSharing ? { completedAt: new Date() } : {}),
      },
    });
    await tx.tripStatusHistory.create({
      data: {
        tripId: trip.id,
        status: nextStatus,
        note: req.body.note || `Trip status updated to ${nextStatus.replace(/_/g, ' ')}`,
        updatedByUserId: req.user!.userId,
      },
    });
    await tx.truckBooking.update({
      where: { id: trip.bookingId },
      data: { status: stopSharing ? 'COMPLETED' : 'IN_PROGRESS' },
    });
    return t;
  });

  await createNotification({
    userId: trip.booking.buyer.userId,
    type: 'SHIPMENT',
    title: `Trip ${trip.booking.bookingNumber}: ${nextStatus.replace(/_/g, ' ')}`,
    message: req.body.note || `Shipment progress updated to ${nextStatus.replace(/_/g, ' ')}.`,
    link: '/buyer/truck-booking',
  });
  if (trip.booking.farmer) {
    await createNotification({
      userId: trip.booking.farmer.userId,
      type: 'SHIPMENT',
      title: `Pickup & Delivery Update: ${nextStatus.replace(/_/g, ' ')}`,
      message: `${trip.booking.produceName} (${trip.booking.bookingNumber}) is now ${nextStatus.replace(/_/g, ' ')}.`,
      link: '/farmer/tracking',
    });
  }

  const io = req.app.get('io');
  io?.emit('trip:update', updated);

  res.json({ trip: updated });
});

router.post('/driver/trips/:tripId/location', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  const trip = await prisma.trip.findUnique({
    where: { id: String(req.params.tripId) },
    include: { booking: true },
  });

  if (!driver || !trip || trip.driverId !== driver.id) {
    res.status(403).json({ error: 'Unauthorized location update' });
    return;
  }
  if (!trip.locationSharingActive || trip.status === 'DELIVERY_COMPLETED') {
    res.status(400).json({ error: 'Location sharing automatically stops after trip completion' });
    return;
  }

  const isSimulated = req.body.isSimulated !== false;
  // In simulated mode, interpolate cleanly toward destination if coordinates are not passed
  const lat = req.body.latitude
    ? Number(req.body.latitude)
    : Number(((driver.currentLat * 0.65 + trip.booking.destLat * 0.35)).toFixed(5));
  const lng = req.body.longitude
    ? Number(req.body.longitude)
    : Number(((driver.currentLng * 0.65 + trip.booking.destLng * 0.35)).toFixed(5));

  const loc = await prisma.tripLocation.create({
    data: {
      tripId: trip.id,
      latitude: lat,
      longitude: lng,
      speedKmh: Number(req.body.speedKmh || (isSimulated ? 44 : 38)),
      isSimulated,
    },
  });

  await prisma.driver.update({
    where: { id: driver.id },
    data: { currentLat: lat, currentLng: lng },
  });
  await prisma.trip.update({
    where: { id: trip.id },
    data: { isSimulatedGps: isSimulated, etaMinutes: Math.max(10, trip.etaMinutes - 15) },
  });

  const io = req.app.get('io');
  io?.emit('trip:location', loc);

  res.status(201).json({ location: loc });
});

router.post('/driver/trips/:tripId/proof', authenticate, authorize('DRIVER'), upload.single('photo'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  const trip = await prisma.trip.findUnique({ where: { id: String(req.params.tripId) } });
  if (!driver || !trip || trip.driverId !== driver.id) {
    res.status(403).json({ error: 'Unauthorized' });
    return;
  }

  const photoUrl = req.file ? `/uploads/${req.file.filename}` : req.body.photoUrl || null;
  const proof = await prisma.deliveryProof.create({
    data: {
      tripId: trip.id,
      proofType: 'DELIVERY_PHOTO',
      photoUrl,
      notes: req.body.notes || 'Driver uploaded delivery proof photograph.',
      confirmedByUserId: req.user!.userId,
    },
  });
  res.status(201).json({ proof });
});

router.get('/driver/vehicles', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({
    where: { userId: req.user!.userId },
    include: { vehicles: { include: { documents: true } } },
  });
  res.json({ vehicles: driver?.vehicles || [] });
});

router.post('/driver/vehicles', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  if (!driver) {
    res.status(404).json({ error: 'Driver not found' });
    return;
  }
  const hasCold = Boolean(req.body.hasColdStorage);
  const vehicle = await prisma.vehicle.create({
    data: {
      driverId: driver.id,
      vehicleNumber: String(req.body.vehicleNumber).toUpperCase(),
      vehicleType: String(req.body.vehicleType || (hasCold ? 'Refrigerated Truck' : 'Mini Truck')),
      vehicleCategory: String(req.body.vehicleCategory || (hasCold ? 'REFRIGERATED' : 'MINI_TRUCK')),
      capacityKg: Number(req.body.capacityKg || 2000),
      hasColdStorage: hasCold,
      driverName: driver.fullName,
      driverPhone: driver.mobileNumber,
      insuranceNumber: req.body.insuranceNumber || 'INS-NEW',
      fitnessCertNumber: req.body.fitnessCertNumber || 'FIT-NEW',
    },
  });
  res.status(201).json({ vehicle });
});

router.patch('/driver/vehicles/:vehicleId', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  const vehicle = await prisma.vehicle.findUnique({ where: { id: String(req.params.vehicleId) } });
  if (!driver || !vehicle || vehicle.driverId !== driver.id) {
    res.status(403).json({ error: 'Unauthorized vehicle update' });
    return;
  }
  const updated = await prisma.vehicle.update({
    where: { id: vehicle.id },
    data: {
      status: req.body.status || vehicle.status,
      breakdownReported: req.body.breakdownReported !== undefined ? Boolean(req.body.breakdownReported) : vehicle.breakdownReported,
      maintenanceNotes: req.body.maintenanceNotes ?? vehicle.maintenanceNotes,
      hasColdStorage: req.body.hasColdStorage !== undefined ? Boolean(req.body.hasColdStorage) : vehicle.hasColdStorage,
      capacityKg: req.body.capacityKg ? Number(req.body.capacityKg) : vehicle.capacityKg,
    },
  });
  res.json({ vehicle: updated });
});

router.post('/driver/emergencies', authenticate, authorize('DRIVER'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
  if (!driver) {
    res.status(404).json({ error: 'Driver not found' });
    return;
  }

  const report = await prisma.emergencyReport.create({
    data: {
      driverId: driver.id,
      tripId: req.body.tripId || null,
      reportType: String(req.body.reportType || 'DELAY'),
      severity: req.body.reportType === 'SOS' || req.body.reportType === 'BREAKDOWN' ? 'HIGH' : 'MEDIUM',
      description: String(req.body.description || 'Driver reported issue'),
      latitude: driver.currentLat,
      longitude: driver.currentLng,
    },
  });

  if (req.body.tripId) {
    const trip = await prisma.trip.findUnique({
      where: { id: String(req.body.tripId) },
      include: { booking: { include: { buyer: true, farmer: true } } },
    });
    if (trip) {
      await createNotification({
        userId: trip.booking.buyer.userId,
        type: 'SHIPMENT',
        title: `Driver Alert (${report.reportType})`,
        message: `${driver.fullName}: ${report.description}`,
        link: '/buyer/truck-booking',
      });
      if (trip.booking.farmer) {
        await createNotification({
          userId: trip.booking.farmer.userId,
          type: 'SHIPMENT',
          title: `Transport Alert (${report.reportType})`,
          message: `${driver.fullName}: ${report.description}`,
          link: '/farmer/tracking',
        });
      }
    }
  }

  res.status(201).json({ report });
});

// --- 5. Admin Logistics Management ---
router.get('/admin/overview', authenticate, authorize('ADMIN'), async (_req, res) => {
  const [drivers, vehicles, bookings, trips, pricingRules, emergencies, earnings] = await Promise.all([
    prisma.driver.findMany({
      include: {
        user: { select: { id: true, email: true, isActive: true, isVerified: true } },
        verifications: true,
        vehicles: { include: { documents: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.vehicle.findMany({ include: { driver: true, documents: true } }),
    prisma.truckBooking.findMany({
      include: { buyer: true, farmer: true, driver: true, vehicle: true, fare: true, trip: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.trip.findMany({
      include: { booking: true, driver: true, vehicle: true },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.pricingRule.findMany({ orderBy: { minCapacityKg: 'asc' } }),
    prisma.emergencyReport.findMany({ include: { driver: true, trip: { include: { booking: true } } }, orderBy: { createdAt: 'desc' } }),
    prisma.driverEarning.findMany({ include: { driver: true, trip: { include: { booking: true } } }, orderBy: { createdAt: 'desc' } }),
  ]);

  res.json({
    drivers,
    vehicles,
    bookings,
    trips,
    pricingRules,
    emergencies,
    earnings,
    analytics: {
      totalDrivers: drivers.length,
      verifiedDrivers: drivers.filter((d) => d.verificationStatus === 'VERIFIED').length,
      availableDrivers: drivers.filter((d) => d.isAvailable && d.verificationStatus === 'VERIFIED').length,
      totalBookings: bookings.length,
      activeTrips: trips.filter((t) => !['DELIVERY_COMPLETED', 'CANCELLED'].includes(t.status)).length,
      completedTrips: trips.filter((t) => t.status === 'DELIVERY_COMPLETED').length,
      totalFreightValue: bookings.reduce((s, b) => s + (b.fare?.totalPayable || 0), 0),
      openEmergencies: emergencies.filter((e) => e.status === 'OPEN').length,
    },
  });
});

router.patch('/admin/drivers/:id/verify', authenticate, authorize('ADMIN'), async (req: AuthRequest, res) => {
  const status = String(req.body.status || 'VERIFIED'); // VERIFIED | REJECTED
  const driver = await prisma.driver.update({
    where: { id: String(req.params.id) },
    data: { verificationStatus: status },
  });

  await prisma.user.update({
    where: { id: driver.userId },
    data: { isVerified: status === 'VERIFIED' },
  });

  await prisma.driverVerification.updateMany({
    where: { driverId: driver.id },
    data: { status: status === 'VERIFIED' ? 'APPROVED' : 'REJECTED', reviewedById: req.user!.userId, notes: req.body.notes || null },
  });

  await prisma.vehicleDocument.updateMany({
    where: { vehicle: { driverId: driver.id } },
    data: { verificationStatus: status },
  });

  await createNotification({
    userId: driver.userId,
    type: 'OPPORTUNITY',
    title: `Driver Account ${status}`,
    message: status === 'VERIFIED' ? 'Admin approved your driving licence & vehicle documents. You can now accept truck bookings!' : 'Admin rejected your driver verification. Review document notes.',
    link: '/driver/dashboard',
  });

  await recordAuditLog({
    actorId: req.user!.userId,
    action: `DRIVER_VERIFICATION_${status}`,
    entityType: 'Driver',
    entityId: driver.id,
  });

  res.json({ driver });
});

router.patch('/admin/drivers/:id/status', authenticate, authorize('ADMIN'), async (req: AuthRequest, res) => {
  const driver = await prisma.driver.findUnique({ where: { id: String(req.params.id) } });
  if (!driver) {
    res.status(404).json({ error: 'Driver not found' });
    return;
  }
  const isActive = Boolean(req.body.isActive);
  await prisma.user.update({ where: { id: driver.userId }, data: { isActive } });
  await recordAuditLog({
    actorId: req.user!.userId,
    action: isActive ? 'ADMIN_DRIVER_ACTIVATED' : 'ADMIN_DRIVER_SUSPENDED',
    entityType: 'Driver',
    entityId: driver.id,
  });
  res.json({ ok: true, isActive });
});

router.put('/admin/pricing-rules/:category', authenticate, authorize('ADMIN'), async (req: AuthRequest, res) => {
  const category = String(req.params.category);
  const updated = await prisma.pricingRule.update({
    where: { vehicleCategory: category },
    data: {
      baseFareInr: Number(req.body.baseFareInr),
      ratePerKmInr: Number(req.body.ratePerKmInr),
      loadingChargeInr: Number(req.body.loadingChargeInr),
      refrigeratedSurchargePct: Number(req.body.refrigeratedSurchargePct ?? 18),
      taxPct: Number(req.body.taxPct ?? 5),
    },
  });
  await recordAuditLog({
    actorId: req.user!.userId,
    action: 'PRICING_RULE_UPDATED',
    entityType: 'PricingRule',
    entityId: updated.id,
    details: { vehicleCategory: category },
  });
  res.json({ pricingRule: updated });
});

router.patch('/admin/emergencies/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res) => {
  const updated = await prisma.emergencyReport.update({
    where: { id: String(req.params.id) },
    data: {
      status: String(req.body.status || 'RESOLVED'),
      adminNotes: req.body.adminNotes || 'Reviewed by Admin Logistics Desk.',
    },
  });
  res.json({ report: updated });
});

router.patch('/admin/earnings/:id/payout', authenticate, authorize('ADMIN'), async (req: AuthRequest, res) => {
  const updated = await prisma.driverEarning.update({
    where: { id: String(req.params.id) },
    data: {
      payoutStatus: 'PAID',
      payoutRef: `ADM-PAY-${Date.now().toString().slice(-6)}`,
      paidAt: new Date(),
    },
  });
  res.json({ earning: updated });
});

export default router;
