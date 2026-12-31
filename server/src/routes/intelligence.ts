import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, AuthRequest } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { getBuyerOpportunities, getFarmerOpportunities } from '../services/opportunityEngine.js';
import { analyzePriceFairness, getPriceIntelligenceForecast } from '../services/priceIntelligence.js';
import { generateProcurementAssistantReply } from '../services/aiProvider.js';
import { CROP_CONFIGS, runAgriGradeAssessment } from '../services/agrigradeService.js';
import { getFarmerDailyActions } from '../services/dailyActionService.js';
import { simulateFarmDigitalTwin } from '../services/digitalTwinService.js';
import { createNotification } from '../lib/audit.js';

const router = Router();

// Smart Opportunity Engine
router.get('/opportunities', authenticate, async (req: AuthRequest, res) => {
  if (req.user!.role === 'FARMER') {
    const opportunities = await getFarmerOpportunities(req.user!.userId);
    res.json({ role: 'FARMER', opportunities });
    return;
  }
  if (req.user!.role === 'BUYER') {
    const opportunities = await getBuyerOpportunities(req.user!.userId);
    res.json({ role: 'BUYER', opportunities });
    return;
  }
  res.json({ role: req.user!.role, opportunities: [] });
});

// Demand-to-Harvest Intelligence
router.get('/future-demand', async (_req, res) => {
  const futureDemands = await prisma.futureDemand.findMany({
    include: { company: true },
    orderBy: { deliveryStartDate: 'asc' },
  });
  res.json({ futureDemands });
});

router.post('/future-demand', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  if (!company) {
    res.status(404).json({ error: 'Company not found' });
    return;
  }
  const fd = await prisma.futureDemand.create({
    data: {
      companyId: company.id,
      productName: req.body.productName,
      category: req.body.category || 'Vegetables',
      expectedQtyKg: Number(req.body.expectedQtyKg),
      qualityGrade: req.body.qualityGrade || 'Grade A',
      targetPricePerKg: Number(req.body.targetPricePerKg),
      deliveryStartDate: new Date(req.body.deliveryStartDate),
      deliveryEndDate: new Date(req.body.deliveryEndDate || req.body.deliveryStartDate),
      deliveryLocation: req.body.deliveryLocation || company.businessLocation,
      district: req.body.district || company.district,
      state: req.body.state || company.state,
      latitude: company.latitude,
      longitude: company.longitude,
      notes: req.body.notes || null,
      isDemoData: false,
    },
  });
  res.status(201).json({ futureDemand: fd });
});

router.get('/harvest-plans', async (_req, res) => {
  const harvestPlans = await prisma.harvestPlan.findMany({
    include: { farmer: true, farm: true },
    orderBy: { estimatedHarvestDate: 'asc' },
  });
  res.json({ harvestPlans });
});

router.post('/harvest-plans', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({
    where: { userId: req.user!.userId },
    include: { farms: true },
  });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found' });
    return;
  }
  const plan = await prisma.harvestPlan.create({
    data: {
      farmerId: farmer.id,
      farmId: farmer.farms[0]?.id ?? null,
      cropName: req.body.cropName,
      category: req.body.category || 'Vegetables',
      cultivationAreaAcres: Number(req.body.cultivationAreaAcres),
      expectedYieldKg: Number(req.body.expectedYieldKg),
      estimatedHarvestDate: new Date(req.body.estimatedHarvestDate),
      expectedPricePerKg: Number(req.body.expectedPricePerKg),
      status: req.body.status || 'PLANNED',
      notes: req.body.notes || null,
    },
  });
  res.status(201).json({ harvestPlan: plan });
});

// Clearly separate buyer interest from confirmed contracts
router.post('/harvest-plans/:id/express-interest', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const plan = await prisma.harvestPlan.findUnique({
    where: { id: String(req.params.id) },
    include: { farmer: true },
  });
  if (!company || !plan) {
    res.status(404).json({ error: 'Harvest plan or buyer not found' });
    return;
  }

  const existing = JSON.parse(plan.interestedBuyersJson || '[]') as Array<Record<string, unknown>>;
  existing.push({
    companyId: company.id,
    companyName: company.companyName,
    requestedQtyKg: Number(req.body.requestedQtyKg || plan.expectedYieldKg * 0.5),
    indicativePricePerKg: Number(req.body.indicativePricePerKg || plan.expectedPricePerKg),
    type: 'EXPRESSED_INTEREST_NOT_CONTRACT',
    createdAt: new Date().toISOString(),
  });

  const updated = await prisma.harvestPlan.update({
    where: { id: plan.id },
    data: { interestedBuyersJson: JSON.stringify(existing) },
  });

  await createNotification({
    userId: plan.farmer.userId,
    type: 'OPPORTUNITY',
    title: 'Buyer Expressed Interest in Planned Harvest',
    message: `${company.companyName} expressed interest (non-binding) in your planned ${plan.cropName} harvest.`,
    link: '/future-demand',
  });

  res.json({ harvestPlan: updated });
});

router.get('/demand-harvest-matches', async (_req, res) => {
  const [demands, plans] = await Promise.all([
    prisma.futureDemand.findMany({ include: { company: true } }),
    prisma.harvestPlan.findMany({ include: { farmer: true } }),
  ]);

  const matches = demands.map((demand) => {
    const matchingPlans = plans.filter(
      (p) =>
        p.cropName.toLowerCase().includes(demand.productName.toLowerCase()) ||
        demand.productName.toLowerCase().includes(p.cropName.toLowerCase())
    );
    const totalPlannedSupplyKg = matchingPlans.reduce((sum, p) => sum + p.expectedYieldKg, 0);
    const shortageKg = Math.max(0, demand.expectedQtyKg - totalPlannedSupplyKg);

    return {
      demand,
      matchingPlans,
      totalPlannedSupplyKg,
      shortageKg,
      supplyStatus: shortageKg > 0 ? 'SUPPLY_SHORTAGE_OPPORTUNITY' : 'ADEQUATE_PLANNED_SUPPLY',
    };
  });

  res.json({ matches });
});

// AI Crop Profitability Simulator
router.get('/profitability', authenticate, async (req: AuthRequest, res) => {
  if (req.user!.role === 'FARMER') {
    const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
    const plans = await prisma.cropProfitability.findMany({
      where: { farmerId: farmer?.id || 'none' },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ simulations: plans });
    return;
  }
  const plans = await prisma.cropProfitability.findMany({ orderBy: { createdAt: 'desc' }, take: 10 });
  res.json({ simulations: plans });
});

router.post('/profitability', authenticate, async (req: AuthRequest, res) => {
  const landAreaAcres = Number(req.body.landAreaAcres || 1);
  const seedCost = Number(req.body.seedCost || 0);
  const fertilizerCost = Number(req.body.fertilizerCost || 0);
  const labourCost = Number(req.body.labourCost || 0);
  const irrigationCost = Number(req.body.irrigationCost || 0);
  const transportCost = Number(req.body.transportCost || 0);
  const packagingCost = Number(req.body.packagingCost || 0);
  const storageCost = Number(req.body.storageCost || 0);
  const otherCost = Number(req.body.otherCost || 0);
  const expectedYieldKg = Number(req.body.expectedYieldKg || 1);
  const expectedPricePerKg = Number(req.body.expectedPricePerKg || 1);

  const totalInvestment =
    seedCost +
    fertilizerCost +
    labourCost +
    irrigationCost +
    transportCost +
    packagingCost +
    storageCost +
    otherCost;
  const estimatedRevenue = Number((expectedYieldKg * expectedPricePerKg).toFixed(2));
  const estimatedProfit = Number((estimatedRevenue - totalInvestment).toFixed(2));
  const breakEvenPrice = Number((totalInvestment / Math.max(expectedYieldKg, 1)).toFixed(2));
  const profitMarginPct = Number(((estimatedProfit / Math.max(estimatedRevenue, 1)) * 100).toFixed(1));

  // Best-case (+10% yield, +12% price) & Worst-case (-15% yield & price)
  const bestCaseProfit = Number((expectedYieldKg * 1.1 * (expectedPricePerKg * 1.12) - totalInvestment).toFixed(2));
  const worstCaseProfit = Number((expectedYieldKg * 0.85 * (expectedPricePerKg * 0.85) - totalInvestment).toFixed(2));

  // Scenario A (Local Mandi -8% net realization due to commission), B (Direct Bulk), C (Group Procurement -18% transport)
  const scenarios = [
    {
      name: 'Scenario A: Local Market (Mandi)',
      pricePerKg: Number((expectedPricePerKg * 0.92).toFixed(2)),
      transportAdjusted: transportCost,
      revenue: Number((expectedYieldKg * expectedPricePerKg * 0.92).toFixed(0)),
      netProfit: Number((expectedYieldKg * expectedPricePerKg * 0.92 - totalInvestment).toFixed(0)),
      assumption: 'Assumes ~8% intermediary/mandi commission & handling deduction.',
    },
    {
      name: 'Scenario B: Direct Bulk Buyer',
      pricePerKg: expectedPricePerKg,
      transportAdjusted: transportCost,
      revenue: Math.round(estimatedRevenue),
      netProfit: Math.round(estimatedProfit),
      assumption: 'Direct farm-to-business price with zero middleman commission.',
    },
    {
      name: 'Scenario C: Group Procurement + Pooled Transport',
      pricePerKg: Number((expectedPricePerKg * 1.02).toFixed(2)),
      transportAdjusted: Math.round(transportCost * 0.82),
      revenue: Number((expectedYieldKg * expectedPricePerKg * 1.02).toFixed(0)),
      netProfit: Number((expectedYieldKg * expectedPricePerKg * 1.02 - (totalInvestment - transportCost * 0.18)).toFixed(0)),
      assumption: 'Assumes ~2% bulk contract premium & ~18% shared transport cost reduction.',
    },
  ];

  let saved = null;
  if (req.body.save && req.user!.role === 'FARMER') {
    const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
    if (farmer) {
      saved = await prisma.cropProfitability.create({
        data: {
          farmerId: farmer.id,
          cropName: req.body.cropName || 'Tomatoes',
          landAreaAcres,
          seedCost,
          fertilizerCost,
          labourCost,
          irrigationCost,
          transportCost,
          packagingCost,
          storageCost,
          otherCost,
          expectedYieldKg,
          expectedPricePerKg,
          estimatedRevenue,
          estimatedProfit,
          breakEvenPrice,
        },
      });
    }
  }

  res.json({
    result: {
      cropName: req.body.cropName || 'Tomatoes',
      landAreaAcres,
      totalInvestment,
      estimatedRevenue,
      estimatedProfit,
      breakEvenPrice,
      profitMarginPct,
      bestCaseProfit,
      worstCaseProfit,
      scenarios,
      disclaimer:
        'Scenario estimate using farmer-supplied assumptions. Market prices and actual yields are not guaranteed.',
    },
    saved,
  });
});

// Smart Price Intelligence, Forecasting & Price Fairness Explainer
router.get('/market-prices', async (req, res) => {
  const { product, district } = req.query;
  const prices = await prisma.marketPrice.findMany({
    where: {
      ...(product ? { productName: { contains: String(product) } } : {}),
      ...(district ? { district: { contains: String(district) } } : {}),
    },
    orderBy: { recordedDate: 'desc' },
  });
  res.json({
    prices,
    disclaimer: 'Seeded historical & reference demo market data. Not live APMC/exchange feeds.',
  });
});

router.get('/price-forecast', async (req, res) => {
  const crop = String(req.query.crop || 'Tomatoes');
  const forecast = await getPriceIntelligenceForecast(crop);
  res.json(forecast);
});

router.post('/price-fairness', async (req, res) => {
  const analysis = await analyzePriceFairness({
    productName: String(req.body.productName || 'Tomatoes'),
    qualityGrade: String(req.body.qualityGrade || 'Grade A'),
    quantityKg: Number(req.body.quantityKg || 1000),
    district: String(req.body.district || 'Kolar'),
    farmerAskingPrice: Number(req.body.farmerAskingPrice || 30),
    buyerOfferPrice: Number(req.body.buyerOfferPrice || 26),
  });
  res.json({ analysis });
});

// Agricultural Demand Heatmap
router.get('/demand-heatmap', async (req, res) => {
  const { product, region } = req.query;

  const [requests, futureDemands, products] = await Promise.all([
    prisma.procurementRequest.findMany({
      where: {
        ...(product ? { productName: { contains: String(product) } } : {}),
        ...(region ? { district: { contains: String(region) } } : {}),
      },
      include: { company: true },
    }),
    prisma.futureDemand.findMany({
      where: {
        ...(product ? { productName: { contains: String(product) } } : {}),
        ...(region ? { district: { contains: String(region) } } : {}),
      },
      include: { company: true },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        ...(product ? { name: { contains: String(product) } } : {}),
        ...(region ? { district: { contains: String(region) } } : {}),
      },
      include: { farmer: true },
    }),
  ]);

  res.json({
    disclaimer: 'Illustrative seeded demand & supply clusters for demonstration.',
    demandPoints: [
      ...requests.map((r) => ({
        id: r.id,
        type: 'IMMEDIATE_DEMAND',
        label: r.company.companyName,
        product: r.productName,
        qtyKg: r.requiredQtyKg,
        pricePerKg: r.targetPricePerKg,
        district: r.district,
        lat: r.latitude,
        lng: r.longitude,
        deliveryDate: r.deliveryByDate,
      })),
      ...futureDemands.map((fd) => ({
        id: fd.id,
        type: 'FUTURE_CLUSTER',
        label: fd.company.companyName,
        product: fd.productName,
        qtyKg: fd.expectedQtyKg,
        pricePerKg: fd.targetPricePerKg,
        district: fd.district,
        lat: fd.latitude,
        lng: fd.longitude,
        deliveryDate: fd.deliveryStartDate,
      })),
    ],
    supplyPoints: products.map((p) => ({
      id: p.id,
      type: 'FARM_SUPPLY',
      label: p.farmer.farmName,
      product: p.name,
      qtyKg: p.availableQtyKg,
      pricePerKg: p.askingPricePerKg,
      district: p.district,
      lat: p.latitude,
      lng: p.longitude,
    })),
  });
});

// AgriGrade AI – Product Quality & Maturity Intelligence
router.get('/crop-configs', (_req, res) => {
  res.json({ configs: Object.values(CROP_CONFIGS) });
});

router.get('/quality-assessments', async (_req, res) => {
  const assessments = await prisma.productQuality.findMany({
    include: { product: true, batch: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ assessments });
});

router.post('/quality-analyze', authenticate, upload.single('image'), async (req: AuthRequest, res) => {
  const imageUrl = req.file
    ? `/uploads/${req.file.filename}`
    : req.body.imageUrl || 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80';

  const cropType = String(req.body.cropType || req.body.productName || 'Tomatoes');
  const measurements = {
    lengthCm: req.body.lengthCm ? Number(req.body.lengthCm) : undefined,
    diameterCm: req.body.diameterCm ? Number(req.body.diameterCm) : undefined,
    weightGrams: req.body.weightGrams ? Number(req.body.weightGrams) : undefined,
    maturityObservation: req.body.maturityObservation || 'UNKNOWN',
    defectObservation: req.body.defectObservation || undefined,
  };

  const result = await runAgriGradeAssessment({
    cropType,
    imageFilename: req.file?.originalname || 'sample-produce.jpg',
    notes: req.body.notes,
    measurements,
  });

  const record = await prisma.productQuality.create({
    data: {
      productId: req.body.productId || null,
      batchId: req.body.batchId || null,
      imageUrl,
      cropType: result.cropType,
      colorAnalysis: result.colorAnalysis,
      sizeUniformity: result.sizeUniformity,
      defectObservations: result.defectObservations,
      preliminaryGrade: result.preliminaryGrade,
      assessmentCategory: result.assessmentCategory,
      inspectionMethod: result.inspectionMethod,
      visualAppearance: result.visualAppearance,
      maturityIndicators: result.maturityIndicators,
      overgrowthRisk: result.overgrowthRisk,
      manualMeasurementsJson: JSON.stringify(result.manualMeasurements),
      marketAcceptanceJson: JSON.stringify(result.marketAcceptance),
      confidenceNote: result.confidenceNote,
      providerType: result.providerType,
      humanReviewStatus: 'PENDING_REVIEW',
    },
  });

  res.status(201).json({
    assessment: record,
    marketAcceptance: result.marketAcceptance,
    disclaimer:
      'Preliminary/Experimental AgriGrade indicator only. Not a certified laboratory inspection; never used to auto-reject produce.',
  });
});

router.patch('/quality-assessments/:id/verify', authenticate, authorize('ADMIN', 'FARMER'), async (req: AuthRequest, res) => {
  const updated = await prisma.productQuality.update({
    where: { id: String(req.params.id) },
    data: {
      humanReviewStatus: req.body.status || 'VERIFIED',
      reviewerNotes: req.body.reviewerNotes || 'Manually reviewed and documented.',
    },
  });
  res.json({ assessment: updated });
});

// Farmer "What Should I Do Today?"
router.get('/farmer-daily-actions', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const actions = await getFarmerDailyActions(req.user!.userId);
  res.json({ actions });
});

// Buyer-Specific Quality & Maturity Requirements
router.get('/buyer-specs', authenticate, async (req: AuthRequest, res) => {
  if (req.user!.role === 'BUYER') {
    const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
    const specs = await prisma.buyerQualitySpec.findMany({
      where: { companyId: company?.id || 'none' },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ specs });
    return;
  }
  const specs = await prisma.buyerQualitySpec.findMany({
    where: { isActive: true },
    include: { company: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ specs });
});

router.post('/buyer-specs', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  if (!company) {
    res.status(404).json({ error: 'Buyer company not found' });
    return;
  }
  const spec = await prisma.buyerQualitySpec.create({
    data: {
      companyId: company.id,
      cropType: String(req.body.cropType || 'Tomatoes'),
      preferredSizeRange: String(req.body.preferredSizeRange || 'Medium 5–7 cm'),
      acceptableMaturity: String(req.body.acceptableMaturity || 'SUITABLE_MATURITY'),
      qualityGrade: String(req.body.qualityGrade || 'Grade A'),
      requiredQtyKg: Number(req.body.requiredQtyKg || 1000),
      minPricePerKg: Number(req.body.minPricePerKg || 22),
      maxPricePerKg: Number(req.body.maxPricePerKg || 32),
      deliveryLocation: String(req.body.deliveryLocation || company.businessLocation),
      requiresOrganic: Boolean(req.body.requiresOrganic),
      notes: req.body.notes ? String(req.body.notes) : null,
    },
  });
  res.status(201).json({ spec });
});

router.delete('/buyer-specs/:id', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const spec = await prisma.buyerQualitySpec.findUnique({ where: { id: String(req.params.id) } });
  if (!company || !spec || spec.companyId !== company.id) {
    res.status(403).json({ error: 'Unauthorized' });
    return;
  }
  await prisma.buyerQualitySpec.delete({ where: { id: spec.id } });
  res.json({ ok: true });
});

// AI Farm Digital Twin
router.get('/digital-twin', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found' });
    return;
  }
  const twins = await prisma.farmDigitalTwin.findMany({
    where: { farmerId: farmer.id },
    orderBy: { createdAt: 'desc' },
  });
  const simulations = await Promise.all(twins.map((t) => simulateFarmDigitalTwin(t.id)));
  res.json({ twins: simulations.filter(Boolean) });
});

router.post('/digital-twin', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({
    where: { userId: req.user!.userId },
    include: { farms: true },
  });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found' });
    return;
  }
  const twin = await prisma.farmDigitalTwin.create({
    data: {
      farmerId: farmer.id,
      farmId: farmer.farms[0]?.id ?? null,
      farmAreaAcres: Number(req.body.farmAreaAcres || farmer.farmSizeAcres),
      cropType: String(req.body.cropType || 'Tomatoes'),
      sowingDate: new Date(req.body.sowingDate || Date.now() - 20 * 24 * 3600 * 1000),
      expectedHarvestDate: new Date(req.body.expectedHarvestDate || Date.now() + 45 * 24 * 3600 * 1000),
      historicalYieldKgPerAcre: Number(req.body.historicalYieldKgPerAcre || 3200),
      soilType: String(req.body.soilType || farmer.farms[0]?.soilType || 'Red Loam'),
      irrigationType: String(req.body.irrigationType || farmer.farms[0]?.irrigationType || 'Drip Irrigation'),
      notes: req.body.notes ? String(req.body.notes) : null,
    },
  });
  const simulation = await simulateFarmDigitalTwin(twin.id);
  res.status(201).json(simulation);
});

// AI Agricultural Procurement Assistant (Multilingual EN/KN)
router.get('/assistant/sessions', authenticate, async (req: AuthRequest, res) => {
  const sessions = await prisma.chatSession.findMany({
    where: { userId: req.user!.userId },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
    orderBy: { updatedAt: 'desc' },
    take: 5,
  });
  res.json({ sessions });
});

router.post('/assistant/chat', authenticate, async (req: AuthRequest, res) => {
  const message = String(req.body.message || '').trim();
  const language = String(req.body.language || 'en');
  if (!message) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  let session = req.body.sessionId
    ? await prisma.chatSession.findUnique({ where: { id: String(req.body.sessionId) } })
    : null;

  if (!session || session.userId !== req.user!.userId) {
    session = await prisma.chatSession.create({
      data: {
        userId: req.user!.userId,
        title: message.slice(0, 40),
        language,
      },
    });
  }

  await prisma.chatMessage.create({
    data: { sessionId: session.id, role: 'user', content: message },
  });

  const aiReply = await generateProcurementAssistantReply({
    userId: req.user!.userId,
    role: req.user!.role,
    message,
    language,
  });

  await prisma.chatMessage.create({
    data: {
      sessionId: session.id,
      role: 'assistant',
      content: aiReply.reply,
      metadataJson: JSON.stringify({ provider: aiReply.provider, suggestions: aiReply.suggestions }),
    },
  });

  res.json({
    sessionId: session.id,
    ...aiReply,
  });
});

export default router;
