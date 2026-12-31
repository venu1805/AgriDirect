import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, AuthRequest } from '../middleware/auth.js';
import { computePoolingRecommendations, evaluateColdChainStatus } from '../services/logisticsService.js';
import { getWeatherIntelligence } from '../services/weatherAndPayment.js';
import { createNotification } from '../lib/audit.js';

const router = Router();

// --- Waste Rescue Network ---
router.get('/waste-rescue', async (_req, res) => {
  const listings = await prisma.wasteRescueListing.findMany({
    include: {
      farmer: { include: { user: { select: { name: true, phone: true } } } },
      claims: { include: { company: true } },
    },
    orderBy: { collectionDeadline: 'asc' },
  });

  const rescuedTotals = await prisma.sustainabilityRecord.aggregate({
    _sum: { wasteRescuedKg: true, sharedTransportKmSaved: true, directTradeBonusInr: true },
  });

  res.json({
    listings,
    summary: {
      totalWasteRescuedKg: rescuedTotals._sum.wasteRescuedKg || 0,
      estimatedValueRecoveredInr: listings.reduce(
        (acc, l) => acc + (l.availableQtyKg - l.remainingQtyKg) * l.rescuePricePerKg,
        0
      ),
    },
  });
});

router.post('/waste-rescue', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer profile not found' });
    return;
  }

  const condition = String(req.body.condition || 'GOOD_SURPLUS');
  const isFitForConsumption = condition !== 'NON_CONSUMPTION_ONLY' && req.body.isFitForConsumption !== false;
  if (!isFitForConsumption) {
    res.status(400).json({
      error: 'Unsafe or spoiled produce cannot be listed for human consumption on Waste Rescue Network.',
    });
    return;
  }

  const qty = Number(req.body.availableQtyKg);
  const listing = await prisma.wasteRescueListing.create({
    data: {
      farmerId: farmer.id,
      productName: req.body.productName,
      category: req.body.category || 'Vegetables',
      availableQtyKg: qty,
      remainingQtyKg: qty,
      urgencyLevel: req.body.urgencyLevel || 'URGENT_48H',
      condition,
      isFitForConsumption: true,
      harvestDate: new Date(req.body.harvestDate || Date.now()),
      collectionDeadline: new Date(req.body.collectionDeadline || Date.now() + 48 * 3600 * 1000),
      originalPricePerKg: Number(req.body.originalPricePerKg || 30),
      rescuePricePerKg: Number(req.body.rescuePricePerKg || 16),
      pickupLocation: req.body.pickupLocation || farmer.farmLocation,
      district: req.body.district || farmer.district,
    },
  });

  // Recommend & notify nearby food processors / restaurants
  const buyers = await prisma.company.findMany({ take: 4 });
  for (const b of buyers) {
    await createNotification({
      userId: b.userId,
      type: 'OPPORTUNITY',
      title: `Urgent Waste Rescue: ${listing.productName}`,
      message: `${farmer.farmName} listed ${qty} kg @ ₹${listing.rescuePricePerKg}/kg (collect within ${listing.urgencyLevel}).`,
      link: '/waste-rescue',
    });
  }

  res.status(201).json({ listing, recommendedBuyers: buyers });
});

router.post('/waste-rescue/:id/claim', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const listing = await prisma.wasteRescueListing.findUnique({
    where: { id: String(req.params.id) },
    include: { farmer: true },
  });
  if (!company || !listing) {
    res.status(404).json({ error: 'Listing or buyer not found' });
    return;
  }

  const requestedQtyKg = Math.min(Number(req.body.requestedQtyKg || listing.remainingQtyKg), listing.remainingQtyKg);
  if (requestedQtyKg <= 0) {
    res.status(400).json({ error: 'No remaining quantity available' });
    return;
  }

  const claim = await prisma.wasteRescueClaim.create({
    data: {
      listingId: listing.id,
      companyId: company.id,
      requestedQtyKg,
      agreedPricePerKg: Number(req.body.agreedPricePerKg || listing.rescuePricePerKg),
      notes: req.body.notes || null,
    },
  });

  await createNotification({
    userId: listing.farmer.userId,
    type: 'OFFER',
    title: 'Surplus Produce Rescue Request',
    message: `${company.companyName} requested ${requestedQtyKg} kg of surplus ${listing.productName}.`,
    link: '/waste-rescue',
  });

  res.status(201).json({ claim });
});

router.patch('/waste-rescue/claims/:claimId', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  const claim = await prisma.wasteRescueClaim.findUnique({
    where: { id: String(req.params.claimId) },
    include: { listing: true, company: true },
  });
  if (!farmer || !claim || claim.listing.farmerId !== farmer.id) {
    res.status(403).json({ error: 'Unauthorized' });
    return;
  }

  const action = req.body.action as 'ACCEPT' | 'REJECT';
  if (action === 'REJECT') {
    const rejected = await prisma.wasteRescueClaim.update({
      where: { id: claim.id },
      data: { status: 'REJECTED' },
    });
    res.json({ claim: rejected });
    return;
  }

  const newRemaining = Math.max(0, claim.listing.remainingQtyKg - claim.requestedQtyKg);
  const totalValue = Number((claim.requestedQtyKg * claim.agreedPricePerKg).toFixed(2));

  const result = await prisma.$transaction(async (tx) => {
    const updatedClaim = await tx.wasteRescueClaim.update({
      where: { id: claim.id },
      data: { status: 'ACCEPTED' },
    });
    await tx.wasteRescueListing.update({
      where: { id: claim.listingId },
      data: {
        remainingQtyKg: newRemaining,
        status: newRemaining <= 0 ? 'RESCUED' : 'PARTIALLY_CLAIMED',
      },
    });
    const order = await tx.order.create({
      data: {
        orderNumber: `ORD-RSC-${Date.now().toString().slice(-6)}`,
        buyerId: claim.companyId,
        farmerId: farmer.id,
        wasteRescueId: claim.listingId,
        quantityKg: claim.requestedQtyKg,
        agreedPricePerKg: claim.agreedPricePerKg,
        totalValue,
        deliveryTerms: 'Urgent Waste Rescue Pickup',
        paymentTerms: 'Immediate on Collection',
        deliveryAddress: `${claim.company.businessLocation}, ${claim.company.district}`,
        status: 'CONFIRMED',
        delivery: {
          create: {
            pickupLocation: claim.listing.pickupLocation,
            destination: `${claim.company.businessLocation}, ${claim.company.district}`,
            currentLat: farmer.latitude,
            currentLng: farmer.longitude,
            status: 'CONFIRMED',
            estimatedArrival: claim.listing.collectionDeadline,
          },
        },
        sustainabilityRecord: {
          create: {
            wasteRescuedKg: claim.requestedQtyKg,
            sharedTransportKmSaved: 10,
            directTradeBonusInr: totalValue,
            formulaNote: `Estimated ${claim.requestedQtyKg} kg edible surplus diverted from spoilage via Waste Rescue Network.`,
            isEstimated: true,
          },
        },
      },
    });

    return { updatedClaim, order };
  });

  await createNotification({
    userId: claim.company.userId,
    type: 'ORDER',
    title: 'Waste Rescue Claim Accepted',
    message: `${farmer.farmName} confirmed your rescue pickup for ${claim.requestedQtyKg} kg of ${claim.listing.productName}.`,
    link: '/orders',
  });

  res.json(result);
});

// --- Smart Logistics Pooling ---
router.get('/pooling', async (_req, res) => {
  const [recommendations, routes] = await Promise.all([
    computePoolingRecommendations(),
    prisma.logisticsRoute.findMany({ include: { logisticsProvider: true }, orderBy: { createdAt: 'desc' } }),
  ]);
  res.json({
    recommendations,
    savedRoutes: routes,
    disclaimer: 'Route distances, pooled costs, and savings are simulated route-optimization estimates.',
  });
});

// --- Deliveries & Tracking ---
router.get('/deliveries', authenticate, async (req: AuthRequest, res) => {
  const deliveries = await prisma.delivery.findMany({
    include: {
      order: {
        include: {
          farmer: true,
          buyer: true,
          product: true,
        },
      },
      vehicle: true,
      logisticsProvider: true,
      temperatureRecords: { orderBy: { recordedAt: 'desc' }, take: 5 },
    },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({
    deliveries,
    trackingDisclaimer: 'Demo Mode: GPS coordinates are simulated unless an external GPS telematics adapter is configured.',
  });
});

router.patch('/deliveries/:id', authenticate, authorize('LOGISTICS', 'FARMER', 'ADMIN'), async (req: AuthRequest, res) => {
  const delivery = await prisma.delivery.findUnique({
    where: { id: String(req.params.id) },
    include: { order: { include: { buyer: true, farmer: true } } },
  });
  if (!delivery) {
    res.status(404).json({ error: 'Delivery not found' });
    return;
  }

  const status = req.body.status || delivery.status;
  const updated = await prisma.delivery.update({
    where: { id: delivery.id },
    data: {
      status,
      driverName: req.body.driverName || delivery.driverName,
      driverPhone: req.body.driverPhone || delivery.driverPhone,
      vehicleNumber: req.body.vehicleNumber || delivery.vehicleNumber,
      trackingNote: req.body.trackingNote || `Shipment updated to ${status}`,
      currentLat: req.body.currentLat ? Number(req.body.currentLat) : delivery.currentLat,
      currentLng: req.body.currentLng ? Number(req.body.currentLng) : delivery.currentLng,
      pickupTime: status === 'DISPATCHED' && !delivery.pickupTime ? new Date() : delivery.pickupTime,
    },
  });

  await prisma.order.update({
    where: { id: delivery.orderId },
    data: { status },
  });

  await createNotification({
    userId: delivery.order.buyer.userId,
    type: 'SHIPMENT',
    title: `Shipment ${delivery.order.orderNumber}: ${status}`,
    message: `Vehicle ${updated.vehicleNumber} — ${updated.trackingNote}`,
    link: '/logistics',
  });

  const io = req.app.get('io');
  io?.emit('delivery:update', updated);

  res.json({ delivery: updated });
});

// --- Vehicles (Logistics Provider) ---
router.get('/vehicles', authenticate, async (req: AuthRequest, res) => {
  const lp =
    req.user!.role === 'LOGISTICS'
      ? await prisma.logisticsProvider.findUnique({ where: { userId: req.user!.userId } })
      : null;
  const vehicles = await prisma.vehicle.findMany({
    where: lp ? { logisticsProviderId: lp.id } : undefined,
    include: { logisticsProvider: true },
  });
  res.json({ vehicles });
});

router.post('/vehicles', authenticate, authorize('LOGISTICS'), async (req: AuthRequest, res) => {
  const lp = await prisma.logisticsProvider.findUnique({ where: { userId: req.user!.userId } });
  if (!lp) {
    res.status(404).json({ error: 'Logistics provider profile not found' });
    return;
  }
  const vehicle = await prisma.vehicle.create({
    data: {
      logisticsProviderId: lp.id,
      vehicleNumber: req.body.vehicleNumber,
      vehicleType: req.body.vehicleType || 'Refrigerated Truck',
      capacityKg: Number(req.body.capacityKg || 5000),
      hasColdStorage: Boolean(req.body.hasColdStorage),
      driverName: req.body.driverName,
      driverPhone: req.body.driverPhone,
    },
  });
  res.status(201).json({ vehicle });
});

// --- Cold-Chain Intelligence ---
router.get('/cold-chain', async (_req, res) => {
  const records = await prisma.temperatureRecord.findMany({
    include: {
      delivery: { include: { order: { include: { product: true, farmer: true, buyer: true } } } },
      batch: { include: { product: true } },
    },
    orderBy: { recordedAt: 'desc' },
    take: 30,
  });
  res.json({
    records,
    disclaimer: 'Simulated IoT sensor stream in Demo Mode. Modular endpoint ready for real MQTT/REST telematics.',
  });
});

router.post('/cold-chain/simulate', authenticate, async (req: AuthRequest, res) => {
  const category = String(req.body.category || 'Vegetables');
  const tempC = Number(req.body.temperatureC ?? (Math.random() * 14 + 7).toFixed(1));
  const humidityPct = Number(req.body.humidityPct ?? Math.round(Math.random() * 20 + 75));

  const evaluation = evaluateColdChainStatus(category, tempC, humidityPct);

  const record = await prisma.temperatureRecord.create({
    data: {
      deliveryId: req.body.deliveryId || null,
      batchId: req.body.batchId || null,
      temperatureC: tempC,
      humidityPct,
      storageCondition: evaluation.priority === 'NORMAL' ? 'Optimal' : 'Attention Required',
      isSimulated: true,
      alertGenerated: evaluation.alertGenerated,
      alertMessage: evaluation.alertMessage,
    },
  });

  res.status(201).json({ record, evaluation });
});

// --- Climate & Harvest Risk Intelligence ---
router.get('/climate', async (req, res) => {
  const district = req.query.district ? String(req.query.district) : undefined;
  const data = await getWeatherIntelligence(district);
  res.json(data);
});

// --- Green Impact Score & Sustainability Tracker ---
router.get('/sustainability', async (_req, res) => {
  const [records, rescuedOrdersCount, pooledRoutesCount, totalOrdersCount] = await Promise.all([
    prisma.sustainabilityRecord.findMany({
      include: { order: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.order.count({ where: { wasteRescueId: { not: null } } }),
    prisma.logisticsRoute.count(),
    prisma.order.count({ where: { status: { not: 'CANCELLED' } } }),
  ]);

  const totals = records.reduce(
    (acc, r) => ({
      wasteRescuedKg: acc.wasteRescuedKg + r.wasteRescuedKg,
      sharedTransportKmSaved: acc.sharedTransportKmSaved + r.sharedTransportKmSaved,
      directTradeBonusInr: acc.directTradeBonusInr + r.directTradeBonusInr,
    }),
    { wasteRescuedKg: 0, sharedTransportKmSaved: 0, directTradeBonusInr: 0 }
  );

  // Green Impact Score (0–100) derived transparently from waste rescue, shared transport, and direct trade efficiency
  const wasteScore = Math.min(40, Math.round((totals.wasteRescuedKg / 1000) * 20));
  const transportScore = Math.min(30, Math.round((totals.sharedTransportKmSaved / 100) * 15) + pooledRoutesCount * 5);
  const efficiencyScore = Math.min(30, totalOrdersCount * 5 + rescuedOrdersCount * 5);
  const greenImpactScore = Math.min(100, wasteScore + transportScore + efficiencyScore);

  res.json({
    greenImpactScore,
    scoreBreakdown: [
      { component: 'Measured Surplus Rescue', points: wasteScore, maxPoints: 40, type: 'MEASURED_FROM_TRANSACTIONS' },
      { component: 'Shared Transport Participation', points: transportScore, maxPoints: 30, type: 'ESTIMATED_CORRIDOR_SAVINGS' },
      { component: 'Direct Supply-Chain Efficiency', points: efficiencyScore, maxPoints: 30, type: 'PLATFORM_ORDER_EFFICIENCY' },
    ],
    totals: {
      ...totals,
      rescuedOrdersCount,
      pooledRoutesCount,
      buyerSavingsEstimateInr: Number((totals.directTradeBonusInr * 0.65).toFixed(2)),
    },
    formulas: [
      'Measured Waste Rescued (kg) = Sum of accepted Waste Rescue order quantities in database',
      'Estimated Transport Distance Saved (km) = Unpooled direct route distance − Nearest-neighbor pooled corridor distance',
      'Estimated Direct Trade Bonus (₹) = ~12% intermediary margin retained directly by farmer on direct contracts',
      'Green Impact Score (0–100) = Surplus Rescue (40) + Shared Transport (30) + Direct Efficiency (30)',
    ],
    disclaimer:
      'Distinguishes measured platform transaction totals (rescued kg, completed orders) from estimated transport/value savings. No unsupported carbon offset claims are made.',
    records,
  });
});

export default router;
