import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';

async function main() {
  console.log('Running additive upgrade seed (preserving all existing records)...');

  const firstBuyer = await prisma.company.findFirst();
  const secondBuyer = await prisma.company.findFirst({ skip: 1 });
  const firstFarmer = await prisma.farmer.findFirst({ include: { farms: true } });

  if (firstBuyer) {
    const specCount = await prisma.buyerQualitySpec.count();
    if (specCount === 0) {
      await prisma.buyerQualitySpec.createMany({
        data: [
          {
            companyId: firstBuyer.id,
            cropType: 'Tomatoes',
            preferredSizeRange: 'Medium 5–7 cm, firm breaker-ripe',
            acceptableMaturity: 'SUITABLE_MATURITY',
            qualityGrade: 'Grade A',
            requiredQtyKg: 2500,
            minPricePerKg: 24,
            maxPricePerKg: 32,
            deliveryLocation: `${firstBuyer.businessLocation}, ${firstBuyer.district}`,
            requiresOrganic: false,
            notes: 'Retail shelf-life priority: zero radial cracking or soft bruising.',
          },
          {
            companyId: (secondBuyer || firstBuyer).id,
            cropType: 'Bottle Gourd',
            preferredSizeRange: '25–36 cm length, 6–9 cm diameter, tender skin',
            acceptableMaturity: 'SUITABLE_MATURITY',
            qualityGrade: 'Grade A',
            requiredQtyKg: 1200,
            minPricePerKg: 18,
            maxPricePerKg: 26,
            deliveryLocation: `${(secondBuyer || firstBuyer).businessLocation}`,
            requiresOrganic: false,
            notes: 'Reject woody/over-mature gourds above 42 cm.',
          },
        ],
      });
    }

    const braCount = await prisma.buyerReverseAuction.count();
    if (braCount === 0) {
      const auction = await prisma.buyerReverseAuction.create({
        data: {
          companyId: firstBuyer.id,
          title: '3,000 kg Grade-A Tomatoes — Buyer Procurement Reverse Auction',
          cropName: 'Tomatoes',
          category: 'Vegetables',
          requiredQtyKg: 3000,
          unit: 'kg',
          maxBudgetPerKg: 31,
          totalMaxBudget: 93000,
          deliveryLocation: `${firstBuyer.businessLocation}, ${firstBuyer.district}`,
          district: firstBuyer.district,
          deliveryDeadline: new Date(Date.now() + 6 * 24 * 3600 * 1000),
          qualityRequirements: 'Grade A, firm maturity, 5–7 cm diameter, ventilated crate packing',
          selectionCriteria: 'BALANCED',
          closingTime: new Date(Date.now() + 4 * 24 * 3600 * 1000),
        },
      });
      if (firstFarmer) {
        await prisma.buyerReverseAuctionBid.create({
          data: {
            auctionId: auction.id,
            farmerId: firstFarmer.id,
            offeredPricePerKg: 28.5,
            offeredQtyKg: 3000,
            qualityGrade: 'Grade A',
            compositeScore: 88.4,
            notes: 'Kolar drip-irrigated morning harvest; pre-cooled crates.',
          },
        });
      }
    }
  }

  if (firstFarmer) {
    const twinCount = await prisma.farmDigitalTwin.count();
    if (twinCount === 0) {
      await prisma.farmDigitalTwin.create({
        data: {
          farmerId: firstFarmer.id,
          farmId: firstFarmer.farms[0]?.id ?? null,
          farmAreaAcres: 4.5,
          cropType: 'Tomatoes',
          sowingDate: new Date(Date.now() - 42 * 24 * 3600 * 1000),
          expectedHarvestDate: new Date(Date.now() + 26 * 24 * 3600 * 1000),
          historicalYieldKgPerAcre: 3400,
          soilType: 'Red Sandy Loam',
          irrigationType: 'Drip Irrigation',
          notes: 'Winter hybrid block A with mulching.',
          lastSimulatedOutputKg: 15600,
        },
      });
    }
  }

  // 1. Seed Smart Logistics Pricing Rules (idempotent upsert by vehicleCategory)
  const defaultPricingRules = [
    {
      vehicleCategory: 'MINI_TRUCK',
      label: 'Mini Truck (Tata Ace / Dost)',
      baseFareInr: 450,
      ratePerKmInr: 18,
      loadingChargeInr: 250,
      refrigeratedSurchargePct: 0,
      taxPct: 5,
      minCapacityKg: 500,
      maxCapacityKg: 2200,
    },
    {
      vehicleCategory: 'PICKUP',
      label: 'Pickup Vehicle (Bolero Pickup)',
      baseFareInr: 550,
      ratePerKmInr: 21,
      loadingChargeInr: 300,
      refrigeratedSurchargePct: 0,
      taxPct: 5,
      minCapacityKg: 1000,
      maxCapacityKg: 3000,
    },
    {
      vehicleCategory: 'MEDIUM_GOODS',
      label: 'Medium Goods Vehicle (407 / Eicher)',
      baseFareInr: 900,
      ratePerKmInr: 28,
      loadingChargeInr: 500,
      refrigeratedSurchargePct: 0,
      taxPct: 5,
      minCapacityKg: 2500,
      maxCapacityKg: 6000,
    },
    {
      vehicleCategory: 'LARGE_TRUCK',
      label: 'Large Agricultural Truck (10-12 Tonne)',
      baseFareInr: 1450,
      ratePerKmInr: 38,
      loadingChargeInr: 800,
      refrigeratedSurchargePct: 0,
      taxPct: 5,
      minCapacityKg: 6000,
      maxCapacityKg: 14000,
    },
    {
      vehicleCategory: 'REFRIGERATED',
      label: 'Refrigerated Reefer Van / Truck',
      baseFareInr: 1200,
      ratePerKmInr: 34,
      loadingChargeInr: 600,
      refrigeratedSurchargePct: 15,
      taxPct: 5,
      minCapacityKg: 1500,
      maxCapacityKg: 8000,
    },
  ];

  for (const rule of defaultPricingRules) {
    await prisma.pricingRule.upsert({
      where: { vehicleCategory: rule.vehicleCategory },
      update: {},
      create: rule,
    });
  }

  // 2. Seed Demo Driver Accounts & Vehicles
  const demoPasswordHash = await bcrypt.hash('Demo@123', 10);
  const demoDrivers = [
    {
      email: 'driver@agridirect.in',
      name: 'Suresh Yadav',
      phone: '+91 98451 22001',
      licenceNumber: 'KA07-20210045891',
      verificationStatus: 'VERIFIED',
      isAvailable: true,
      currentLat: 13.095,
      currentLng: 77.982,
      vehicleNumber: 'KA-07-DR-2041',
      vehicleType: 'Mini Truck (Tata Ace Gold)',
      vehicleCategory: 'MINI_TRUCK',
      capacityKg: 2000,
      hasColdStorage: false,
      baseFareInr: 450,
      ratePerKmInr: 18,
      loadingChargeInr: 250,
      insuranceNumber: 'INS-KA07-2026-4412',
      fitnessCertNumber: 'FC-KA07-2027-9901',
    },
    {
      email: 'driver2@agridirect.in',
      name: 'Prakash Gowda',
      phone: '+91 98451 22002',
      licenceNumber: 'KA01-20190088123',
      verificationStatus: 'VERIFIED',
      isAvailable: true,
      currentLat: 13.142,
      currentLng: 78.128,
      vehicleNumber: 'KA-01-RF-7782',
      vehicleType: 'Refrigerated Reefer Truck',
      vehicleCategory: 'REFRIGERATED',
      capacityKg: 5000,
      hasColdStorage: true,
      baseFareInr: 1200,
      ratePerKmInr: 34,
      loadingChargeInr: 600,
      insuranceNumber: 'INS-KA01-2026-7782',
      fitnessCertNumber: 'FC-KA01-2027-3310',
    },
    {
      email: 'driver3@agridirect.in',
      name: 'Mahesh Kumar',
      phone: '+91 98451 22003',
      licenceNumber: 'KA43-20180034910',
      verificationStatus: 'VERIFIED',
      isAvailable: true,
      currentLat: 12.925,
      currentLng: 77.675,
      vehicleNumber: 'KA-43-HT-9015',
      vehicleType: 'Large Agricultural Truck (10 Tonne)',
      vehicleCategory: 'LARGE_TRUCK',
      capacityKg: 10000,
      hasColdStorage: false,
      baseFareInr: 1450,
      ratePerKmInr: 38,
      loadingChargeInr: 800,
      insuranceNumber: 'INS-KA43-2026-9015',
      fitnessCertNumber: 'FC-KA43-2027-6620',
    },
    {
      email: 'newdriver@agridirect.in',
      name: 'Kiran Naik (Pending Verification)',
      phone: '+91 98451 22004',
      licenceNumber: 'KA14-20230011229',
      verificationStatus: 'PENDING',
      isAvailable: false,
      currentLat: 13.285,
      currentLng: 77.54,
      vehicleNumber: 'KA-14-PK-3318',
      vehicleType: 'Pickup Vehicle (Bolero)',
      vehicleCategory: 'PICKUP',
      capacityKg: 2500,
      hasColdStorage: false,
      baseFareInr: 550,
      ratePerKmInr: 21,
      loadingChargeInr: 300,
      insuranceNumber: 'INS-KA14-2026-3318',
      fitnessCertNumber: 'FC-KA14-2027-1188',
    },
  ];

  for (const d of demoDrivers) {
    const existing = await prisma.user.findUnique({ where: { email: d.email } });
    if (!existing) {
      const user = await prisma.user.create({
        data: {
          email: d.email,
          name: d.name,
          phone: d.phone,
          role: 'DRIVER',
          passwordHash: demoPasswordHash,
          isVerified: d.verificationStatus === 'VERIFIED',
          driverProfile: {
            create: {
              fullName: d.name,
              mobileNumber: d.phone,
              licenceNumber: d.licenceNumber,
              licenceExpiry: new Date(Date.now() + 730 * 24 * 3600 * 1000),
              verificationStatus: d.verificationStatus,
              isAvailable: d.isAvailable,
              currentLat: d.currentLat,
              currentLng: d.currentLng,
              verifications: {
                create: {
                  licenceNumber: d.licenceNumber,
                  status: d.verificationStatus === 'VERIFIED' ? 'APPROVED' : 'PENDING',
                  notes:
                    d.verificationStatus === 'VERIFIED'
                      ? 'Demo driver pre-verified for immediate logistics dispatch.'
                      : 'Awaiting Admin review of driving licence & fitness certificate.',
                },
              },
              vehicles: {
                create: {
                  vehicleNumber: d.vehicleNumber,
                  vehicleType: d.vehicleType,
                  vehicleCategory: d.vehicleCategory,
                  capacityKg: d.capacityKg,
                  hasColdStorage: d.hasColdStorage,
                  driverName: d.name,
                  driverPhone: d.phone,
                  insuranceNumber: d.insuranceNumber,
                  fitnessCertNumber: d.fitnessCertNumber,
                  baseFareInr: d.baseFareInr,
                  ratePerKmInr: d.ratePerKmInr,
                  loadingChargeInr: d.loadingChargeInr,
                  status: 'AVAILABLE',
                  documents: {
                    create: [
                      {
                        docType: 'INSURANCE',
                        documentNumber: d.insuranceNumber,
                        validUntil: new Date(Date.now() + 365 * 24 * 3600 * 1000),
                        verificationStatus: d.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING',
                      },
                      {
                        docType: 'FITNESS',
                        documentNumber: d.fitnessCertNumber,
                        validUntil: new Date(Date.now() + 365 * 24 * 3600 * 1000),
                        verificationStatus: d.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING',
                      },
                    ],
                  },
                },
              },
            },
          },
        },
      });
      console.log(`Seeded demo driver: ${user.email}`);
    }
  }

  // 3. Seed 1 incoming TruckBooking request so Driver Dashboard shows a real demo request immediately
  if (firstBuyer && firstFarmer) {
    const bookingCount = await prisma.truckBooking.count();
    if (bookingCount === 0) {
      const booking = await prisma.truckBooking.create({
        data: {
          bookingNumber: 'TB-DEMO-1001',
          buyerId: firstBuyer.id,
          farmerId: firstFarmer.id,
          produceName: 'Fresh Hybrid Tomatoes (1,500 kg)',
          quantityKg: 1500,
          requiresRefrigeration: false,
          pickupAddress: `${firstFarmer.farmName}, ${firstFarmer.farmLocation}, ${firstFarmer.district}`,
          pickupDistrict: firstFarmer.district,
          pickupLat: firstFarmer.farms[0]?.latitude ?? 13.1367,
          pickupLng: firstFarmer.farms[0]?.longitude ?? 78.1292,
          destinationAddress: `${firstBuyer.companyName}, ${firstBuyer.businessLocation}, ${firstBuyer.district}`,
          destinationDistrict: firstBuyer.district,
          destLat: 12.9716,
          destLng: 77.5946,
          distanceKm: 64,
          expectedPickupDate: new Date(Date.now() + 6 * 3600 * 1000),
          expectedDeliveryDate: new Date(Date.now() + 24 * 3600 * 1000),
          status: 'REQUESTED',
          paymentStatus: 'PAID',
          paymentRef: 'DEMO-TRUCK-PAY-1001',
          fare: {
            create: {
              baseFare: 450,
              distanceCharge: 1152,
              loadingCharge: 250,
              refrigerationCharge: 0,
              taxAmount: 92.6,
              totalPayable: 1944.6,
              currency: 'INR',
              isDemoEstimate: true,
            },
          },
        },
      });
      console.log(`Seeded incoming demo truck booking: ${booking.bookingNumber}`);
    }
  }

  console.log('Additive upgrade seed completed cleanly.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
