import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { prisma } from '../src/lib/prisma.js';

async function main() {
  console.log('Seeding AgriDirect Indian agricultural demo database...');

  // Clear existing data in safe dependency order
  await prisma.auditLog.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.chatSession.deleteMany();
  await prisma.qRTraceability.deleteMany();
  await prisma.sustainabilityRecord.deleteMany();
  await prisma.weatherAlert.deleteMany();
  await prisma.wasteRescueClaim.deleteMany();
  await prisma.wasteRescueListing.deleteMany();
  await prisma.cropRecommendation.deleteMany();
  await prisma.cropProfitability.deleteMany();
  await prisma.marketPrice.deleteMany();
  await prisma.dispute.deleteMany();
  await prisma.review.deleteMany();
  await prisma.reputationRecord.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.message.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.temperatureRecord.deleteMany();
  await prisma.delivery.deleteMany();
  await prisma.logisticsRoute.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.groupContribution.deleteMany();
  await prisma.groupProcurement.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.auctionBid.deleteMany();
  await prisma.auction.deleteMany();
  await prisma.negotiationRound.deleteMany();
  await prisma.negotiation.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.harvestPlan.deleteMany();
  await prisma.futureDemand.deleteMany();
  await prisma.procurementRequest.deleteMany();
  await prisma.certification.deleteMany();
  await prisma.productQuality.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.productBatch.deleteMany();
  await prisma.product.deleteMany();
  await prisma.farmPassport.deleteMany();
  await prisma.farm.deleteMany();
  await prisma.logisticsProvider.deleteMany();
  await prisma.company.deleteMany();
  await prisma.farmer.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('Demo@123', 10);

  // 1. Admin
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@agridirect.in',
      phone: '+91 98000 00001',
      passwordHash,
      role: 'ADMIN',
      name: 'Priya Nair (Platform Admin)',
      isVerified: true,
    },
  });

  // 2. Farmers (Ravi Farms, Green Valley Farm, Karnataka Fresh Farms, Sunshine Organic Farm)
  const farmersSeed = [
    {
      email: 'ravi@agridirect.in',
      name: 'Ravi Gowda',
      phone: '+91 98451 10001',
      farmName: 'Ravi Farms',
      farmLocation: 'Malur Agri Belt, Kolar',
      district: 'Kolar',
      state: 'Karnataka',
      lat: 13.0053,
      lng: 77.9383,
      acres: 14.5,
      crops: 'Tomatoes, Onions, Potatoes',
      exp: 12,
      verified: true,
      score: 4.8,
      soil: 'Red Sandy Loam',
    },
    {
      email: 'greenvalley@agridirect.in',
      name: 'Mahesh Patil',
      phone: '+91 98451 10002',
      farmName: 'Green Valley Farm',
      farmLocation: 'Nanjangud Belt, Mysuru',
      district: 'Mysuru',
      state: 'Karnataka',
      lat: 12.1200,
      lng: 76.6800,
      acres: 22.0,
      crops: 'Bananas, Rice, Leafy Vegetables',
      exp: 15,
      verified: true,
      score: 4.7,
      soil: 'Alluvial Loam',
    },
    {
      email: 'karnatakafresh@agridirect.in',
      name: 'Lakshmi Devi',
      phone: '+91 98451 10003',
      farmName: 'Karnataka Fresh Farms',
      farmLocation: 'Doddaballapur, Bengaluru Rural',
      district: 'Bengaluru Rural',
      state: 'Karnataka',
      lat: 13.2927,
      lng: 77.5389,
      acres: 18.0,
      crops: 'Tomatoes, Mangoes, Pulses',
      exp: 9,
      verified: true,
      score: 4.6,
      soil: 'Red Loam',
    },
    {
      email: 'sunshine@agridirect.in',
      name: 'Arjun Shetty',
      phone: '+91 98451 10004',
      farmName: 'Sunshine Organic Farm',
      farmLocation: 'Hassan Foothills',
      district: 'Hassan',
      state: 'Karnataka',
      lat: 13.0033,
      lng: 76.1004,
      acres: 11.0,
      crops: 'Spices, Wheat, Potatoes, Mangoes',
      exp: 7,
      verified: false,
      score: 4.5,
      soil: 'Laterite Rich Organic',
    },
  ];

  const createdFarmers: Array<{ user: { id: string; name: string }; farmer: { id: string; farmName: string; district: string; lat: number; lng: number }; farmId: string }> = [];

  for (let i = 0; i < farmersSeed.length; i++) {
    const f = farmersSeed[i];
    const u = await prisma.user.create({
      data: {
        email: f.email,
        phone: f.phone,
        passwordHash,
        role: 'FARMER',
        name: f.name,
        isVerified: f.verified,
      },
    });
    await prisma.reputationRecord.create({
      data: {
        userId: u.id,
        overallScore: f.score,
        fulfilmentRate: 94 + i,
        qualityConsistency: 92 + i,
        quantityAccuracy: 95,
        deliveryPerformance: 91 + i,
        paymentReliability: 98,
        completedOrders: 6 + i * 2,
      },
    });
    const farmer = await prisma.farmer.create({
      data: {
        userId: u.id,
        farmName: f.farmName,
        farmLocation: f.farmLocation,
        district: f.district,
        state: f.state,
        latitude: f.lat,
        longitude: f.lng,
        farmSizeAcres: f.acres,
        mainCrops: f.crops,
        yearsExperience: f.exp,
        verificationStatus: f.verified ? 'VERIFIED' : 'PENDING',
        bio: `${f.farmName} practices drip-irrigated sustainable cultivation in ${f.district}.`,
      },
    });
    const farm = await prisma.farm.create({
      data: {
        farmerId: farmer.id,
        name: `${f.farmName} Block A`,
        location: f.farmLocation,
        district: f.district,
        state: f.state,
        sizeAcres: f.acres,
        soilType: f.soil,
        latitude: f.lat,
        longitude: f.lng,
      },
    });
    const passportCode = `AGRI-FP-100${i + 1}`;
    const qrDataUrl = await QRCode.toDataURL(`http://localhost:5173/passport/${passportCode}`);
    await prisma.farmPassport.create({
      data: {
        farmerId: farmer.id,
        farmId: farm.id,
        passportCode,
        qrCodeDataUrl: qrDataUrl,
        publicSummary: `${f.farmName} (${f.acres} acres in ${f.district}, ${f.state}) specializing in ${f.crops}.`,
      },
    });

    await prisma.certification.create({
      data: {
        farmerId: farmer.id,
        name: i === 3 ? 'NPOP Organic Certificate (Demo)' : 'Karnataka GAP Quality Standard (Demo)',
        issuer: i === 3 ? 'India Organic Registry (Demo)' : 'State Agri Dept (Demo)',
        certificateNumber: `CERT-KA-2026-0${i + 1}`,
        validUntil: new Date('2027-12-31'),
        status: f.verified ? 'VERIFIED' : 'PENDING',
      },
    });

    await prisma.verification.create({
      data: {
        targetUserId: u.id,
        userRole: 'FARMER',
        documentType: 'RTC Land Record & Farmer ID',
        status: f.verified ? 'APPROVED' : 'PENDING',
        reviewedById: f.verified ? adminUser.id : null,
      },
    });

    createdFarmers.push({
      user: { id: u.id, name: u.name },
      farmer: { id: farmer.id, farmName: f.farmName, district: f.district, lat: f.lat, lng: f.lng },
      farmId: farm.id,
    });
  }

  // 3. Buyers (Restaurant, Supermarket, Grocery Platform, Food Processing, Hotel Chain)
  const buyersSeed = [
    {
      email: 'buyer@agridirect.in',
      name: 'Vikram Rao',
      phone: '+91 99001 20001',
      companyName: 'FreshMart Supermarkets Pvt Ltd',
      industry: 'Supermarket',
      location: 'Indiranagar, Bengaluru',
      district: 'Bengaluru',
      state: 'Karnataka',
      lat: 12.9784,
      lng: 77.6408,
      categories: 'Vegetables, Fruits, Grains',
      qty: 15000,
      verified: true,
    },
    {
      email: 'grocery@agridirect.in',
      name: 'Ananya Sharma',
      phone: '+91 99001 20002',
      companyName: 'QuickBasket Grocery Platform',
      industry: 'Grocery Platform',
      location: 'Whitefield Hub, Bengaluru',
      district: 'Bengaluru',
      state: 'Karnataka',
      lat: 12.9698,
      lng: 77.7500,
      categories: 'Vegetables, Leafy Vegetables, Fruits',
      qty: 22000,
      verified: true,
    },
    {
      email: 'processor@agridirect.in',
      name: 'Suresh Hegde',
      phone: '+91 99001 20003',
      companyName: 'Deccan Agro Foods Processing',
      industry: 'Food Processing',
      location: 'Peenya Industrial Area, Bengaluru',
      district: 'Bengaluru',
      state: 'Karnataka',
      lat: 13.0285,
      lng: 77.5197,
      categories: 'Tomatoes, Mangoes, Spices, Pulses',
      qty: 30000,
      verified: true,
    },
    {
      email: 'hotel@agridirect.in',
      name: 'Meera Menon',
      phone: '+91 99001 20004',
      companyName: 'Southern Spice Hotel & Restaurant Chain',
      industry: 'Hotel',
      location: 'MG Road, Mysuru',
      district: 'Mysuru',
      state: 'Karnataka',
      lat: 12.3052,
      lng: 76.6552,
      categories: 'Vegetables, Spices, Dairy, Fruits',
      qty: 8000,
      verified: true,
    },
  ];

  const createdBuyers: Array<{ userId: string; companyId: string; companyName: string; district: string }> = [];

  for (let i = 0; i < buyersSeed.length; i++) {
    const b = buyersSeed[i];
    const u = await prisma.user.create({
      data: {
        email: b.email,
        phone: b.phone,
        passwordHash,
        role: 'BUYER',
        name: b.name,
        isVerified: b.verified,
      },
    });
    await prisma.reputationRecord.create({
      data: {
        userId: u.id,
        overallScore: 4.7,
        fulfilmentRate: 97,
        paymentReliability: 98,
        completedOrders: 10 + i,
      },
    });
    const company = await prisma.company.create({
      data: {
        userId: u.id,
        companyName: b.companyName,
        contactPerson: b.name,
        industry: b.industry,
        businessLocation: b.location,
        district: b.district,
        state: b.state,
        latitude: b.lat,
        longitude: b.lng,
        procurementCategories: b.categories,
        expectedMonthlyQtyKg: b.qty,
        gstNumber: `29AABCA123${i}E1Z5`,
        verificationStatus: 'VERIFIED',
      },
    });
    createdBuyers.push({ userId: u.id, companyId: company.id, companyName: b.companyName, district: b.district });
  }

  // 4. Logistics Provider
  const logUser = await prisma.user.create({
    data: {
      email: 'logistics@agridirect.in',
      phone: '+91 98800 30001',
      passwordHash,
      role: 'LOGISTICS',
      name: 'Karthik Reddy (Kaveri Cold Chain)',
      isVerified: true,
    },
  });
  const logProvider = await prisma.logisticsProvider.create({
    data: {
      userId: logUser.id,
      companyName: 'Kaveri Agri Cold-Chain Logistics',
      contactPerson: 'Karthik Reddy',
      serviceAreas: 'Kolar, Bengaluru, Mysuru, Hassan, Tumakuru',
      vehicleTypes: 'Refrigerated Truck, Insulated Mini Tempo, 10-Ton Lorry',
      capacityKg: 35000,
      baseRatePerKm: 22,
      verificationStatus: 'VERIFIED',
    },
  });

  const vehicle1 = await prisma.vehicle.create({
    data: {
      logisticsProviderId: logProvider.id,
      vehicleNumber: 'KA-01-AG-4521',
      vehicleType: 'Refrigerated Truck',
      capacityKg: 8000,
      hasColdStorage: true,
      driverName: 'Ramesh Kumar',
      driverPhone: '+91 98450 11223',
      status: 'ON_ROUTE',
    },
  });
  await prisma.vehicle.create({
    data: {
      logisticsProviderId: logProvider.id,
      vehicleNumber: 'KA-09-TR-8812',
      vehicleType: 'Insulated Mini Tempo',
      capacityKg: 3500,
      hasColdStorage: false,
      driverName: 'Basavaraj S',
      driverPhone: '+91 98450 44556',
      status: 'AVAILABLE',
    },
  });

  // 5. Products across required categories + batches + QR traceability
  const productsSeed = [
    {
      farmerIdx: 0,
      name: 'Tomatoes',
      category: 'Vegetables',
      variety: 'Natti Hybrid Red',
      description: 'Firm, vine-ripened table & processing tomatoes harvested daily from drip-irrigated Kolar plots.',
      qtyKg: 4500,
      asking: 30,
      ref: 28,
      grade: 'Grade A',
      organic: false,
      img: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 0,
      name: 'Red Onions',
      category: 'Vegetables',
      variety: 'Bellary Nashik Red',
      description: 'Well-cured, uniform-sized dry red onions ideal for supermarkets and wholesale distribution.',
      qtyKg: 6000,
      asking: 26,
      ref: 25,
      grade: 'Grade A',
      organic: false,
      img: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 0,
      name: 'Potatoes',
      category: 'Vegetables',
      variety: 'Kufri Jyoti',
      description: 'Clean, low-moisture ware potatoes suitable for retail packs and chips processing.',
      qtyKg: 3500,
      asking: 24,
      ref: 23,
      grade: 'Grade A',
      organic: false,
      img: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 2,
      name: 'Alphonso & Mallika Mangoes',
      category: 'Fruits',
      variety: 'Carbide-Free Mallika',
      description: 'Naturally ripened export-grade mangoes with high Brix sweetness and zero chemical ripening.',
      qtyKg: 2800,
      asking: 95,
      ref: 90,
      grade: 'Export Grade',
      organic: true,
      img: 'https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 1,
      name: 'Yelakki Bananas',
      category: 'Fruits',
      variety: 'Nanjangud Yelakki',
      description: 'Aromatic sweet Yelakki bananas packed in ventilated plastic crates for zero bruising.',
      qtyKg: 3200,
      asking: 52,
      ref: 50,
      grade: 'Grade A',
      organic: false,
      img: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 1,
      name: 'Sona Masoori Rice',
      category: 'Grains',
      variety: 'Aged 12-Month Raw',
      description: 'Low-starch, aromatic Karnataka Sona Masoori rice milled cleanly in 50kg jute sacks.',
      qtyKg: 10000,
      asking: 54,
      ref: 52,
      grade: 'Grade A',
      organic: false,
      img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 3,
      name: 'Sharbati Wheat',
      category: 'Grains',
      variety: 'Organic Whole Grain',
      description: 'Sun-dried organic whole wheat grains with high protein profile for artisan flour mills.',
      qtyKg: 5000,
      asking: 36,
      ref: 35,
      grade: 'Grade A',
      organic: true,
      img: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 1,
      name: 'Fresh Palak & Coriander',
      category: 'Vegetables',
      variety: 'Hydro-Cooled Leafy Greens',
      description: 'Pre-cooled morning harvest palak & coriander bunches ready for quick-commerce dark stores.',
      qtyKg: 900,
      asking: 38,
      ref: 35,
      grade: 'Grade A',
      organic: true,
      img: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 2,
      name: 'Toor Dal (Pigeon Pea)',
      category: 'Pulses',
      variety: 'Gulbarga Unpolished',
      description: 'Farm-cleaned unpolished Toor Dal rich in protein, packed in moisture-proof 50 kg bags.',
      qtyKg: 4000,
      asking: 118,
      ref: 115,
      grade: 'Grade A',
      organic: false,
      img: 'https://images.unsplash.com/photo-1585996947908-69373f584880?auto=format&fit=crop&w=900&q=80',
    },
    {
      farmerIdx: 3,
      name: 'Byadgi Dry Chillies & Turmeric',
      category: 'Spices',
      variety: 'High-Color Byadgi',
      description: 'Sun-cured deep crimson Byadgi chillies & high-curcumin organic turmeric fingers.',
      qtyKg: 1800,
      asking: 210,
      ref: 205,
      grade: 'Export Grade',
      organic: true,
      img: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=900&q=80',
    },
  ];

  const createdProducts: Array<{ id: string; name: string; farmerIdx: number; asking: number }> = [];
  const createdBatches: Array<{ id: string }> = [];

  for (let i = 0; i < productsSeed.length; i++) {
    const p = productsSeed[i];
    const f = createdFarmers[p.farmerIdx];
    const prod = await prisma.product.create({
      data: {
        farmerId: f.farmer.id,
        farmId: f.farmId,
        name: p.name,
        category: p.category,
        variety: p.variety,
        description: p.description,
        availableQtyKg: p.qtyKg,
        unit: 'kg',
        askingPricePerKg: p.asking,
        referencePricePerKg: p.ref,
        minOrderQtyKg: 100,
        qualityGrade: p.grade,
        harvestDate: new Date(Date.now() - 2 * 24 * 3600 * 1000),
        isOrganic: p.organic,
        certifications: JSON.stringify([p.organic ? 'NPOP Organic (Demo)' : 'GAP Verified (Demo)']),
        deliveryAvailable: true,
        pickupLocation: `${f.farmer.district} Farm Gate`,
        district: f.farmer.district,
        state: 'Karnataka',
        latitude: f.farmer.lat,
        longitude: f.farmer.lng,
        isDemoData: true,
        images: {
          create: { url: p.img, caption: `${p.name} - ${p.variety}`, isPrimary: true },
        },
      },
    });

    const batchCode = `BATCH-KA-2026-0${i + 1}`;
    const qrToken = `demo-trace-${i + 1}`;
    const qrCodeDataUrl = await QRCode.toDataURL(`http://localhost:5173/trace/${qrToken}`);
    const batch = await prisma.productBatch.create({
      data: {
        productId: prod.id,
        farmerId: f.farmer.id,
        batchCode,
        quantityKg: p.qtyKg,
        harvestDate: new Date(Date.now() - 2 * 24 * 3600 * 1000),
        storageLocation: `${f.farmer.farmName} Packhouse`,
        storageTempC: p.category === 'Vegetables' ? 12.5 : 18.0,
        qualityStatus: 'INSPECTED',
        qrCodeDataUrl,
        qrTraceability: {
          create: {
            qrToken,
            scanCount: 4 + i,
            publicPayloadJson: JSON.stringify({ batchCode, productName: p.name, farmName: f.farmer.farmName }),
          },
        },
      },
    });

    createdProducts.push({ id: prod.id, name: p.name, farmerIdx: p.farmerIdx, asking: p.asking });
    createdBatches.push({ id: batch.id });
  }

  // 6. Market Prices (Seeded Demo Historical Data)
  const priceRows = [
    { name: 'Tomatoes', cat: 'Vegetables', dist: 'Kolar', min: 24, max: 33, modal: 28, dem: 'HIGH', sup: 'MEDIUM' },
    { name: 'Red Onions', cat: 'Vegetables', dist: 'Bengaluru', min: 22, max: 29, modal: 25, dem: 'HIGH', sup: 'MEDIUM' },
    { name: 'Potatoes', cat: 'Vegetables', dist: 'Hassan', min: 20, max: 26, modal: 23, dem: 'MEDIUM', sup: 'HIGH' },
    { name: 'Mangoes', cat: 'Fruits', dist: 'Bengaluru Rural', min: 80, max: 110, modal: 90, dem: 'HIGH', sup: 'LOW' },
    { name: 'Yelakki Bananas', cat: 'Fruits', dist: 'Mysuru', min: 44, max: 58, modal: 50, dem: 'HIGH', sup: 'MEDIUM' },
    { name: 'Sona Masoori Rice', cat: 'Grains', dist: 'Mysuru', min: 48, max: 58, modal: 52, dem: 'MEDIUM', sup: 'HIGH' },
    { name: 'Toor Dal', cat: 'Pulses', dist: 'Bengaluru', min: 108, max: 124, modal: 115, dem: 'HIGH', sup: 'MEDIUM' },
    { name: 'Byadgi Chillies', cat: 'Spices', dist: 'Hassan', min: 190, max: 230, modal: 205, dem: 'HIGH', sup: 'LOW' },
  ];
  for (const r of priceRows) {
    await prisma.marketPrice.create({
      data: {
        productName: r.name,
        category: r.cat,
        district: r.dist,
        state: 'Karnataka',
        grade: 'Grade A',
        minPricePerKg: r.min,
        maxPricePerKg: r.max,
        modalPricePerKg: r.modal,
        demandLevel: r.dem,
        supplyLevel: r.sup,
        season: 'Rabi / Post-Monsoon',
        isDemoData: true,
      },
    });
  }

  // 7. Procurement Requests & Future Demand & Harvest Plans
  await prisma.procurementRequest.createMany({
    data: [
      {
        companyId: createdBuyers[0].companyId,
        title: 'Weekly Grade-A Tomatoes for Bengaluru Supermarkets',
        productName: 'Tomatoes',
        category: 'Vegetables',
        requiredQtyKg: 2500,
        targetPricePerKg: 29,
        qualityGrade: 'Grade A',
        deliveryLocation: 'Indiranagar DC, Bengaluru',
        district: 'Bengaluru',
        state: 'Karnataka',
        latitude: 12.9784,
        longitude: 77.6408,
        deliveryByDate: new Date(Date.now() + 4 * 24 * 3600 * 1000),
        paymentTerms: '50% Advance, 50% on Delivery',
      },
      {
        companyId: createdBuyers[1].companyId,
        title: 'Bulk Red Onions for Dark Store Network',
        productName: 'Red Onions',
        category: 'Vegetables',
        requiredQtyKg: 5000,
        targetPricePerKg: 25,
        qualityGrade: 'Grade A',
        deliveryLocation: 'Whitefield Fulfillment Hub, Bengaluru',
        district: 'Bengaluru',
        state: 'Karnataka',
        latitude: 12.9698,
        longitude: 77.7500,
        deliveryByDate: new Date(Date.now() + 5 * 24 * 3600 * 1000),
        paymentTerms: 'Net 7 Days',
      },
      {
        companyId: createdBuyers[2].companyId,
        title: 'Processing-Grade Mangoes & Tomatoes Bulk Contract',
        productName: 'Tomatoes',
        category: 'Vegetables',
        requiredQtyKg: 4000,
        targetPricePerKg: 26,
        qualityGrade: 'Grade B',
        deliveryLocation: 'Peenya Processing Plant, Bengaluru',
        district: 'Bengaluru',
        state: 'Karnataka',
        latitude: 13.0285,
        longitude: 77.5197,
        deliveryByDate: new Date(Date.now() + 3 * 24 * 3600 * 1000),
        paymentTerms: 'Immediate on Weighbridge',
      },
    ],
  });

  await prisma.futureDemand.createMany({
    data: [
      {
        companyId: createdBuyers[0].companyId,
        productName: 'Tomatoes',
        category: 'Vegetables',
        expectedQtyKg: 6000,
        qualityGrade: 'Grade A',
        targetPricePerKg: 28,
        deliveryStartDate: new Date(Date.now() + 25 * 24 * 3600 * 1000),
        deliveryEndDate: new Date(Date.now() + 40 * 24 * 3600 * 1000),
        deliveryLocation: 'Bengaluru DC',
        district: 'Bengaluru',
        state: 'Karnataka',
        latitude: 12.9784,
        longitude: 77.6408,
        notes: 'Pre-harvest visibility for upcoming festival demand.',
      },
      {
        companyId: createdBuyers[2].companyId,
        productName: 'Mangoes',
        category: 'Fruits',
        expectedQtyKg: 8000,
        qualityGrade: 'Export Grade',
        targetPricePerKg: 88,
        deliveryStartDate: new Date(Date.now() + 45 * 24 * 3600 * 1000),
        deliveryEndDate: new Date(Date.now() + 65 * 24 * 3600 * 1000),
        deliveryLocation: 'Peenya Processing Hub',
        district: 'Bengaluru',
        state: 'Karnataka',
        latitude: 13.0285,
        longitude: 77.5197,
        notes: 'Looking for advance pulp & fresh retail commitments.',
      },
    ],
  });

  await prisma.harvestPlan.createMany({
    data: [
      {
        farmerId: createdFarmers[0].farmer.id,
        farmId: createdFarmers[0].farmId,
        cropName: 'Tomatoes',
        category: 'Vegetables',
        cultivationAreaAcres: 4.5,
        expectedYieldKg: 4200,
        estimatedHarvestDate: new Date(Date.now() + 28 * 24 * 3600 * 1000),
        expectedPricePerKg: 29,
        status: 'CULTIVATING',
        notes: 'Drip-irrigated winter crop progressing ahead of schedule.',
      },
      {
        farmerId: createdFarmers[2].farmer.id,
        farmId: createdFarmers[2].farmId,
        cropName: 'Mangoes',
        category: 'Fruits',
        cultivationAreaAcres: 6.0,
        expectedYieldKg: 3500,
        estimatedHarvestDate: new Date(Date.now() + 48 * 24 * 3600 * 1000),
        expectedPricePerKg: 92,
        status: 'PLANNED',
        notes: 'Flowering stage healthy; seeking advance buyer interest.',
      },
    ],
  });

  // 8. Active Negotiation (Workflow A Example)
  const offer1 = await prisma.offer.create({
    data: {
      productId: createdProducts[0].id,
      buyerId: createdBuyers[0].companyId,
      farmerId: createdFarmers[0].farmer.id,
      quantityKg: 2000,
      pricePerKg: 28,
      paymentTerms: '50% Advance, 50% on Delivery',
      deliveryTerms: 'Farm Gate Pickup by Kaveri Logistics',
      status: 'NEGOTIATING',
      message: 'We can commit 2,000 kg if price is ₹28/kg.',
    },
  });
  await prisma.negotiation.create({
    data: {
      offerId: offer1.id,
      productId: createdProducts[0].id,
      buyerId: createdBuyers[0].companyId,
      farmerId: createdFarmers[0].farmer.id,
      initialAskingPrice: 30,
      currentPricePerKg: 28,
      currentQtyKg: 2000,
      deliveryTerms: 'Farm Gate Pickup by Kaveri Logistics',
      paymentTerms: '50% Advance, 50% on Delivery',
      status: 'ACTIVE',
      rounds: {
        create: [
          {
            senderId: createdBuyers[0].userId,
            senderRole: 'BUYER',
            roundNumber: 1,
            pricePerKg: 27,
            quantityKg: 1500,
            message: 'Initial offer for 1,500 kg Grade A Tomatoes at ₹27/kg.',
          },
          {
            senderId: createdFarmers[0].user.id,
            senderRole: 'FARMER',
            roundNumber: 2,
            pricePerKg: 29,
            quantityKg: 2000,
            message: 'Can offer ₹29/kg if volume is increased to 2,000 kg.',
          },
          {
            senderId: createdBuyers[0].userId,
            senderRole: 'BUYER',
            roundNumber: 3,
            pricePerKg: 28,
            quantityKg: 2000,
            message: 'Agreed on 2,000 kg — final buyer counter at ₹28/kg.',
          },
        ],
      },
    },
  });

  // 9. Multi-Buyer Reverse Auction (5,000 kg Onions)
  const auction1 = await prisma.auction.create({
    data: {
      productId: createdProducts[1].id,
      farmerId: createdFarmers[0].farmer.id,
      title: '5,000 kg Bellary Red Onions — Open Multi-Buyer Reverse Auction',
      totalQtyKg: 5000,
      remainingQtyKg: 5000,
      reservePricePerKg: 24,
      minBidQtyKg: 500,
      status: 'OPEN',
      endsAt: new Date(Date.now() + 4 * 24 * 3600 * 1000),
    },
  });
  await prisma.auctionBid.createMany({
    data: [
      {
        auctionId: auction1.id,
        companyId: createdBuyers[0].companyId,
        pricePerKg: 24,
        requestedQtyKg: 2000,
        paymentTerms: 'Net 7 Days',
        deliveryTerms: 'Buyer Pickup',
        message: 'FreshMart Supermarket bid for 2,000 kg.',
      },
      {
        auctionId: auction1.id,
        companyId: createdBuyers[1].companyId,
        pricePerKg: 26,
        requestedQtyKg: 2500,
        paymentTerms: 'Immediate on Delivery',
        deliveryTerms: 'Shared Cold Logistics',
        message: 'QuickBasket priority bid for 2,500 kg.',
      },
      {
        auctionId: auction1.id,
        companyId: createdBuyers[2].companyId,
        pricePerKg: 25,
        requestedQtyKg: 3000,
        paymentTerms: '50% Advance',
        deliveryTerms: 'Farm Gate Pickup',
        message: 'Deccan Agro bid for 3,000 kg.',
      },
    ],
  });

  // 10. Group Procurement (5,000 kg Tomatoes pooled by multiple farmers)
  await prisma.groupProcurement.create({
    data: {
      companyId: createdBuyers[1].companyId,
      title: '5,000 kg Pooled Grade-A Tomatoes for QuickBasket Bengaluru',
      productName: 'Tomatoes',
      category: 'Vegetables',
      targetQtyKg: 5000,
      allocatedQtyKg: 3500,
      targetPricePerKg: 28,
      qualityGrade: 'Grade A',
      deliveryDate: new Date(Date.now() + 6 * 24 * 3600 * 1000),
      status: 'OPEN',
      contributions: {
        create: [
          {
            farmerId: createdFarmers[0].farmer.id,
            productId: createdProducts[0].id,
            contributedQtyKg: 1500,
            pricePerKg: 28,
            notes: 'Kolar lot ready for morning pickup',
          },
          {
            farmerId: createdFarmers[2].farmer.id,
            contributedQtyKg: 2000,
            pricePerKg: 28,
            notes: 'Doddaballapur farm lot graded',
          },
        ],
      },
    },
  });

  // 11. Orders + Deliveries (for Logistics Pooling, Tracking, Cold-Chain, Payments, Reviews)
  const order1 = await prisma.order.create({
    data: {
      orderNumber: 'ORD-AG-100201',
      buyerId: createdBuyers[0].companyId,
      farmerId: createdFarmers[0].farmer.id,
      productId: createdProducts[0].id,
      quantityKg: 1500,
      agreedPricePerKg: 28,
      totalValue: 42000,
      deliveryTerms: 'Shared Logistics Corridor',
      paymentTerms: '50% Advance, 50% on Delivery',
      deliveryAddress: 'Indiranagar, Bengaluru',
      status: 'IN_TRANSIT',
      items: {
        create: {
          productId: createdProducts[0].id,
          productName: 'Tomatoes',
          quantityKg: 1500,
          unitPricePerKg: 28,
          totalPrice: 42000,
        },
      },
    },
  });

  const order2 = await prisma.order.create({
    data: {
      orderNumber: 'ORD-AG-100202',
      buyerId: createdBuyers[1].companyId,
      farmerId: createdFarmers[2].farmer.id,
      productId: createdProducts[3].id,
      quantityKg: 1200,
      agreedPricePerKg: 92,
      totalValue: 110400,
      deliveryTerms: 'Shared Logistics Corridor',
      paymentTerms: 'Net 7 Days',
      deliveryAddress: 'Whitefield, Bengaluru',
      status: 'CONFIRMED',
      items: {
        create: {
          productId: createdProducts[3].id,
          productName: 'Alphonso & Mallika Mangoes',
          quantityKg: 1200,
          unitPricePerKg: 92,
          totalPrice: 110400,
        },
      },
    },
  });

  const order3 = await prisma.order.create({
    data: {
      orderNumber: 'ORD-AG-100198',
      buyerId: createdBuyers[3].companyId,
      farmerId: createdFarmers[1].farmer.id,
      productId: createdProducts[4].id,
      quantityKg: 1000,
      agreedPricePerKg: 50,
      totalValue: 50000,
      deliveryTerms: 'Direct Tempo Delivery',
      paymentTerms: 'Paid on Delivery',
      deliveryAddress: 'MG Road, Mysuru',
      status: 'DELIVERED',
      items: {
        create: {
          productId: createdProducts[4].id,
          productName: 'Yelakki Bananas',
          quantityKg: 1000,
          unitPricePerKg: 50,
          totalPrice: 50000,
        },
      },
    },
  });

  const delivery1 = await prisma.delivery.create({
    data: {
      orderId: order1.id,
      logisticsProviderId: logProvider.id,
      vehicleId: vehicle1.id,
      pickupLocation: 'Malur Agri Belt, Kolar',
      destination: 'Indiranagar, Bengaluru',
      driverName: 'Ramesh Kumar',
      driverPhone: '+91 98450 11223',
      vehicleNumber: 'KA-01-AG-4521',
      pickupTime: new Date(Date.now() - 2 * 3600 * 1000),
      estimatedArrival: new Date(Date.now() + 2 * 3600 * 1000),
      currentLat: 12.9892,
      currentLng: 77.7810,
      status: 'IN_TRANSIT',
      trackingNote: 'Crossed Hoskote toll plaza (Simulated GPS)',
      isSimulatedGps: true,
    },
  });
  await prisma.delivery.create({
    data: {
      orderId: order2.id,
      logisticsProviderId: logProvider.id,
      pickupLocation: 'Doddaballapur, Bengaluru Rural',
      destination: 'Whitefield, Bengaluru',
      currentLat: 13.2927,
      currentLng: 77.5389,
      status: 'CONFIRMED',
      estimatedArrival: new Date(Date.now() + 18 * 3600 * 1000),
      isSimulatedGps: true,
    },
  });
  await prisma.delivery.create({
    data: {
      orderId: order3.id,
      logisticsProviderId: logProvider.id,
      pickupLocation: 'Nanjangud, Mysuru',
      destination: 'MG Road, Mysuru',
      currentLat: 12.3052,
      currentLng: 76.6552,
      status: 'DELIVERED',
      isSimulatedGps: true,
    },
  });

  // 12. Cold-Chain IoT Simulated Telemetry
  await prisma.temperatureRecord.createMany({
    data: [
      {
        deliveryId: delivery1.id,
        batchId: createdBatches[0].id,
        temperatureC: 12.4,
        humidityPct: 86,
        storageCondition: 'Optimal',
        isSimulated: true,
        alertGenerated: false,
      },
      {
        deliveryId: delivery1.id,
        batchId: createdBatches[7].id,
        temperatureC: 18.2,
        humidityPct: 89,
        storageCondition: 'Attention Required',
        isSimulated: true,
        alertGenerated: true,
        alertMessage: 'Temperature 18.2°C exceeds 15°C threshold for perishable vegetables (Simulated Alert).',
      },
    ],
  });

  // 13. Payments, Invoices, Reviews, Sustainability, Waste Rescue, Weather
  const pay3 = await prisma.payment.create({
    data: {
      orderId: order3.id,
      payerId: createdBuyers[3].userId,
      payeeId: createdFarmers[1].user.id,
      amount: 50000,
      method: 'DEMO_UPI_ESCROW',
      transactionRef: 'DEMO-TXN-2026-8801',
      status: 'COMPLETED',
      isDemoMode: true,
      paidAt: new Date(Date.now() - 24 * 3600 * 1000),
    },
  });
  await prisma.invoice.create({
    data: {
      orderId: order3.id,
      paymentId: pay3.id,
      invoiceNumber: 'INV-AGRI-100198',
      subtotal: 50000,
      totalAmount: 50000,
      dueDate: new Date(),
      status: 'PAID',
    },
  });

  await prisma.review.create({
    data: {
      orderId: order3.id,
      reviewerId: createdBuyers[3].userId,
      targetUserId: createdFarmers[1].user.id,
      reviewerRole: 'BUYER',
      rating: 4.9,
      fulfilmentScore: 5,
      qualityScore: 5,
      quantityAccuracyScore: 5,
      deliveryScore: 4.8,
      paymentScore: 5,
      communicationScore: 4.9,
      comment: 'Zero bruising on Yelakki banana crates and punctual delivery to Mysuru kitchen.',
    },
  });

  await prisma.sustainabilityRecord.createMany({
    data: [
      {
        orderId: order1.id,
        wasteRescuedKg: 0,
        sharedTransportKmSaved: 28,
        directTradeBonusInr: 5040,
        formulaNote: '12% direct-trade value retention + pooled Kolar-Bengaluru corridor estimate.',
        isEstimated: true,
      },
      {
        orderId: order3.id,
        wasteRescuedKg: 250,
        sharedTransportKmSaved: 15,
        directTradeBonusInr: 6000,
        formulaNote: 'Direct trade bonus + surplus crate recovery estimate.',
        isEstimated: true,
      },
    ],
  });

  await prisma.wasteRescueListing.createMany({
    data: [
      {
        farmerId: createdFarmers[0].farmer.id,
        productName: 'Ripe Processing Tomatoes (Surplus)',
        category: 'Vegetables',
        availableQtyKg: 1200,
        remainingQtyKg: 1200,
        urgencyLevel: 'CRITICAL_24H',
        harvestDate: new Date(Date.now() - 3 * 24 * 3600 * 1000),
        collectionDeadline: new Date(Date.now() + 22 * 3600 * 1000),
        originalPricePerKg: 30,
        rescuePricePerKg: 15,
        pickupLocation: 'Malur Packhouse, Kolar',
        district: 'Kolar',
        status: 'AVAILABLE',
      },
      {
        farmerId: createdFarmers[2].farmer.id,
        productName: 'Over-Ripe Sweet Mangoes (Pulp Grade)',
        category: 'Fruits',
        availableQtyKg: 800,
        remainingQtyKg: 800,
        urgencyLevel: 'URGENT_48H',
        harvestDate: new Date(Date.now() - 2 * 24 * 3600 * 1000),
        collectionDeadline: new Date(Date.now() + 42 * 3600 * 1000),
        originalPricePerKg: 95,
        rescuePricePerKg: 48,
        pickupLocation: 'Doddaballapur Orchard',
        district: 'Bengaluru Rural',
        status: 'AVAILABLE',
      },
    ],
  });

  await prisma.weatherAlert.createMany({
    data: [
      {
        district: 'Kolar',
        state: 'Karnataka',
        alertType: 'RAINFALL',
        severity: 'HIGH',
        title: 'Moderate-to-Heavy Pre-Monsoon Showers Expected (Forecast)',
        description: '42 mm rainfall forecasted over next 48 hours in Kolar & Chikkaballapur belt.',
        forecastDate: new Date(Date.now() + 24 * 3600 * 1000),
        isForecast: true,
        storageAdvice: 'Move harvested tomatoes & onions to covered, elevated pallets; inspect tarpaulins.',
        harvestAdvice: 'Accelerate harvesting of ripe tomato lots before afternoon showers to prevent cracking.',
      },
      {
        district: 'Mysuru',
        state: 'Karnataka',
        alertType: 'HUMIDITY',
        severity: 'MODERATE',
        title: 'Elevated Morning Humidity Advisory (Forecast)',
        description: 'Relative humidity projected around 88–92% over next 72 hours.',
        forecastDate: new Date(Date.now() + 48 * 3600 * 1000),
        isForecast: true,
        storageAdvice: 'Ensure ventilated crates for bananas and leafy vegetables; monitor cold-room condensation.',
        harvestAdvice: 'Harvest leafy greens early morning and pre-cool within 2 hours.',
      },
      {
        district: 'Hassan',
        state: 'Karnataka',
        alertType: 'CLEAR',
        severity: 'LOW',
        title: 'Dry Sun-Curing Window (Forecast)',
        description: 'Clear skies and 29°C daytime highs ideal for grain & spice drying.',
        forecastDate: new Date(Date.now() + 36 * 3600 * 1000),
        isForecast: true,
        storageAdvice: 'Pack dry wheat and Byadgi chillies once moisture drops below 11%.',
        harvestAdvice: 'Optimal harvest and transport conditions across Hassan–Bengaluru corridor.',
      },
    ],
  });

  // 14. Sample Dispute & Messages & Notifications
  await prisma.dispute.create({
    data: {
      orderId: order1.id,
      raisedById: createdBuyers[0].userId,
      againstUserId: createdFarmers[0].user.id,
      type: 'LATE_DELIVERY',
      description: 'Highway traffic delay near Hoskote; requesting ETA update and cold-chain temperature log verification.',
      status: 'UNDER_REVIEW',
      adminNotes: 'Checking simulated cold-chain telemetry for delivery KA-01-AG-4521.',
    },
  });

  await prisma.message.create({
    data: {
      senderId: createdBuyers[0].userId,
      receiverId: createdFarmers[0].user.id,
      orderId: order1.id,
      content: 'Hi Ravi, please confirm the crate count for the 2,000 kg Tomato negotiation lot.',
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: createdFarmers[0].user.id,
        type: 'OFFER',
        title: 'Counter-Offer Ready for Review',
        message: 'FreshMart Supermarkets offered ₹28/kg for 2,000 kg Tomatoes.',
        link: '/negotiations',
      },
      {
        userId: createdFarmers[0].user.id,
        type: 'WEATHER',
        title: 'Kolar Rainfall Forecast Alert',
        message: 'Pre-monsoon showers expected in 24h. Prioritize ripe tomato harvest.',
        link: '/climate-intelligence',
      },
      {
        userId: createdBuyers[0].userId,
        type: 'SHIPMENT',
        title: 'Order ORD-AG-100201 In Transit',
        message: 'Kaveri Logistics KA-01-AG-4521 is en route from Kolar to Bengaluru.',
        link: '/logistics',
      },
    ],
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
