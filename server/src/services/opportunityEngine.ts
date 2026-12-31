import { prisma } from '../lib/prisma.js';
import { haversineKm } from '../utils/units.js';

export interface OpportunityFactor {
  label: string;
  score: number;
  maxScore: number;
  detail: string;
}

export interface OpportunityMatch {
  id: string;
  type: 'PROCUREMENT_REQUEST' | 'FUTURE_DEMAND' | 'SURPLUS_BUYER' | 'FARMER_SUPPLY' | 'HARVEST_SUPPLY';
  title: string;
  targetName: string;
  targetDistrict: string;
  productName: string;
  quantityKg: number;
  pricePerKg: number;
  distanceKm: number;
  matchPercentage: number;
  factors: OpportunityFactor[];
  explanation: string;
  missingRequirements: string[];
  suggestedNextAction: string;
  entityId: string;
}

function computeExplainableScore(params: {
  nameMatch: boolean;
  categoryMatch: boolean;
  supplyQty: number;
  demandQty: number;
  askingPrice: number;
  targetPrice: number;
  distanceKm: number;
  qualityMatch: boolean;
  maturityMatch: boolean;
  deliveryFeasible: boolean;
  missingRequirements: string[];
  suggestedNextAction: string;
}): {
  matchPercentage: number;
  factors: OpportunityFactor[];
  explanation: string;
  missingRequirements: string[];
  suggestedNextAction: string;
} {
  // 1. Crop Alignment (max 25)
  const cropScore = params.nameMatch ? 25 : params.categoryMatch ? 16 : 6;
  // 2. Quantity Compatibility (max 20)
  const qtyRatio = Math.min(params.supplyQty, params.demandQty) / Math.max(params.supplyQty, params.demandQty, 1);
  const qtyScore = Math.round(qtyRatio * 20);
  // 3. Price Alignment (max 15)
  const priceDiffPct = Math.abs(params.targetPrice - params.askingPrice) / Math.max(params.askingPrice, 1);
  const priceScore =
    params.targetPrice >= params.askingPrice
      ? 15
      : Math.max(3, Math.round((1 - Math.min(priceDiffPct, 0.5) * 1.8) * 15));
  // 4. Geographic Proximity (max 10)
  const locationScore = params.distanceKm <= 50 ? 10 : params.distanceKm <= 150 ? 8 : params.distanceKm <= 300 ? 5 : 3;
  // 5. Quality Compatibility (max 10)
  const qualityScore = params.qualityMatch ? 10 : 5;
  // 6. Maturity Compatibility (max 10)
  const maturityScore = params.maturityMatch ? 10 : 5;
  // 7. Delivery Feasibility (max 10)
  const deliveryScore = params.deliveryFeasible ? 10 : 5;

  const matchPercentage = Math.min(
    99,
    Math.max(25, cropScore + qtyScore + priceScore + locationScore + qualityScore + maturityScore + deliveryScore)
  );

  const factors: OpportunityFactor[] = [
    { label: 'Crop Alignment', score: cropScore, maxScore: 25, detail: params.nameMatch ? 'Exact crop match' : params.categoryMatch ? 'Category match' : 'Related crop' },
    { label: 'Quantity Compatibility', score: qtyScore, maxScore: 20, detail: `${Math.round(qtyRatio * 100)}% volume fit (${params.supplyQty} kg vs ${params.demandQty} kg)` },
    { label: 'Price Alignment', score: priceScore, maxScore: 15, detail: `Target ₹${params.targetPrice}/kg vs Asking ₹${params.askingPrice}/kg` },
    { label: 'Geographic Proximity', score: locationScore, maxScore: 10, detail: `${params.distanceKm} km distance` },
    { label: 'Quality Compatibility', score: qualityScore, maxScore: 10, detail: params.qualityMatch ? 'Matches grade specification' : 'Grade verification advised' },
    { label: 'Maturity Compatibility', score: maturityScore, maxScore: 10, detail: params.maturityMatch ? 'Suitable harvest/maturity stage' : 'Confirm maturity/harvest window' },
    { label: 'Delivery Feasibility', score: deliveryScore, maxScore: 10, detail: params.deliveryFeasible ? 'Corridor & delivery available' : 'Arrange shared transport' },
  ];

  const explanation = `Scored ${matchPercentage}% across 7 criteria: Crop (${cropScore}/25), Volume (${qtyScore}/20), Price (${priceScore}/15), Proximity (${locationScore}/10), Quality (${qualityScore}/10), Maturity (${maturityScore}/10), and Delivery (${deliveryScore}/10).`;

  return {
    matchPercentage,
    factors,
    explanation,
    missingRequirements: params.missingRequirements,
    suggestedNextAction: params.suggestedNextAction,
  };
}

export async function getFarmerOpportunities(userId: string): Promise<OpportunityMatch[]> {
  const farmer = await prisma.farmer.findUnique({
    where: { userId },
    include: {
      products: { where: { isActive: true }, include: { qualityAssessments: true } },
      harvestPlans: true,
    },
  });
  if (!farmer) return [];

  const [requests, futureDemands] = await Promise.all([
    prisma.procurementRequest.findMany({ where: { status: 'OPEN' }, include: { company: true } }),
    prisma.futureDemand.findMany({ where: { status: 'ACTIVE' }, include: { company: true } }),
  ]);

  const matches: OpportunityMatch[] = [];

  for (const req of requests) {
    const bestProduct =
      farmer.products.find((p) => p.name.toLowerCase().includes(req.productName.toLowerCase())) ||
      farmer.products.find((p) => p.category === req.category) ||
      farmer.products[0];

    const supplyQty = bestProduct?.availableQtyKg || 1000;
    const askingPrice = bestProduct?.askingPricePerKg || req.targetPricePerKg;
    const nameMatch = Boolean(bestProduct && bestProduct.name.toLowerCase().includes(req.productName.toLowerCase()));
    const categoryMatch = Boolean(bestProduct && bestProduct.category === req.category);
    const distanceKm = haversineKm(farmer.latitude, farmer.longitude, req.latitude, req.longitude);
    const qualityMatch = Boolean(bestProduct && bestProduct.qualityGrade === req.qualityGrade);
    const hasRecentQuality = Boolean(bestProduct && bestProduct.qualityAssessments.length > 0);
    const deliveryFeasible = Boolean(bestProduct?.deliveryAvailable ?? true) || distanceKm <= 250;

    const missing: string[] = [];
    if (!nameMatch) missing.push(`No active listing titled "${req.productName}"`);
    if (supplyQty < req.requiredQtyKg) missing.push(`Short by ${Math.round(req.requiredQtyKg - supplyQty)} kg (consider Group Procurement)`);
    if (!qualityMatch) missing.push(`Buyer specifies ${req.qualityGrade}`);
    if (!hasRecentQuality) missing.push('No AgriGrade AI inspection uploaded yet');
    if (req.requiresOrganic && !bestProduct?.isOrganic) missing.push('Buyer requires Organic certification');

    const scored = computeExplainableScore({
      nameMatch,
      categoryMatch,
      supplyQty,
      demandQty: req.requiredQtyKg,
      askingPrice,
      targetPrice: req.targetPricePerKg,
      distanceKm,
      qualityMatch,
      maturityMatch: hasRecentQuality || nameMatch,
      deliveryFeasible,
      missingRequirements: missing,
      suggestedNextAction: supplyQty < req.requiredQtyKg
        ? 'Join Group Procurement or submit partial supply quote'
        : 'Submit direct quote on Procurement Opportunities',
    });

    matches.push({
      id: `req-${req.id}`,
      type: 'PROCUREMENT_REQUEST',
      title: req.title,
      targetName: req.company.companyName,
      targetDistrict: req.district,
      productName: req.productName,
      quantityKg: req.requiredQtyKg,
      pricePerKg: req.targetPricePerKg,
      distanceKm,
      ...scored,
      entityId: req.id,
    });
  }

  for (const fd of futureDemands) {
    const matchingPlan = farmer.harvestPlans.find((h) =>
      h.cropName.toLowerCase().includes(fd.productName.toLowerCase())
    );
    const supplyQty = matchingPlan?.expectedYieldKg || 1500;
    const askingPrice = matchingPlan?.expectedPricePerKg || fd.targetPricePerKg;
    const distanceKm = haversineKm(farmer.latitude, farmer.longitude, fd.latitude, fd.longitude);

    const missing: string[] = [];
    if (!matchingPlan) missing.push(`Register a Harvest Plan for ${fd.productName} to align delivery timing`);

    const scored = computeExplainableScore({
      nameMatch: Boolean(matchingPlan) || farmer.mainCrops.toLowerCase().includes(fd.productName.toLowerCase()),
      categoryMatch: true,
      supplyQty,
      demandQty: fd.expectedQtyKg,
      askingPrice,
      targetPrice: fd.targetPricePerKg,
      distanceKm,
      qualityMatch: true,
      maturityMatch: Boolean(matchingPlan),
      deliveryFeasible: distanceKm <= 300,
      missingRequirements: missing,
      suggestedNextAction: 'View Demand-to-Harvest timeline & register planned harvest',
    });

    matches.push({
      id: `fd-${fd.id}`,
      type: 'FUTURE_DEMAND',
      title: `Future Harvest Demand: ${fd.productName}`,
      targetName: fd.company.companyName,
      targetDistrict: fd.district,
      productName: fd.productName,
      quantityKg: fd.expectedQtyKg,
      pricePerKg: fd.targetPricePerKg,
      distanceKm,
      ...scored,
      entityId: fd.id,
    });
  }

  return matches.sort((a, b) => b.matchPercentage - a.matchPercentage);
}

export async function getBuyerOpportunities(userId: string): Promise<OpportunityMatch[]> {
  const company = await prisma.company.findUnique({
    where: { userId },
    include: {
      procurementRequests: { where: { status: 'OPEN' } },
      qualitySpecs: { where: { isActive: true } },
    },
  });
  if (!company) return [];

  const [products, harvestPlans] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, moderationStatus: 'APPROVED' },
      include: { farmer: true, qualityAssessments: true },
    }),
    prisma.harvestPlan.findMany({
      where: { status: { in: ['PLANNED', 'CULTIVATING', 'READY'] } },
      include: { farmer: true },
    }),
  ]);

  const matches: OpportunityMatch[] = [];
  const primaryReq = company.procurementRequests[0];

  for (const prod of products) {
    const reqForProd =
      company.procurementRequests.find((r) => prod.name.toLowerCase().includes(r.productName.toLowerCase())) ||
      primaryReq;
    const specForProd = company.qualitySpecs.find((s) =>
      prod.name.toLowerCase().includes(s.cropType.toLowerCase())
    );

    const demandQty = specForProd?.requiredQtyKg || reqForProd?.requiredQtyKg || company.expectedMonthlyQtyKg || 1000;
    const targetPrice = specForProd?.maxPricePerKg || reqForProd?.targetPricePerKg || prod.referencePricePerKg;
    const nameMatch = reqForProd
      ? prod.name.toLowerCase().includes(reqForProd.productName.toLowerCase())
      : company.procurementCategories.toLowerCase().includes(prod.category.toLowerCase());
    const distanceKm = haversineKm(company.latitude, company.longitude, prod.latitude, prod.longitude);

    const reqGrade = specForProd?.qualityGrade || reqForProd?.qualityGrade || 'Grade A';
    const qualityMatch = prod.qualityGrade === reqGrade;
    const latestQuality = prod.qualityAssessments[0];
    const maturityMatch = latestQuality ? latestQuality.assessmentCategory !== 'DAMAGED' : true;

    const missing: string[] = [];
    if (!qualityMatch) missing.push(`Requires ${reqGrade} (listing is ${prod.qualityGrade})`);
    if (specForProd?.requiresOrganic && !prod.isOrganic) missing.push('Requires Organic certification');
    if (prod.availableQtyKg < demandQty) missing.push(`Single farm has ${prod.availableQtyKg} kg vs ${demandQty} kg needed`);

    const scored = computeExplainableScore({
      nameMatch,
      categoryMatch: company.procurementCategories.toLowerCase().includes(prod.category.toLowerCase()),
      supplyQty: prod.availableQtyKg,
      demandQty,
      askingPrice: prod.askingPricePerKg,
      targetPrice,
      distanceKm,
      qualityMatch,
      maturityMatch,
      deliveryFeasible: prod.deliveryAvailable || distanceKm <= 250,
      missingRequirements: missing,
      suggestedNextAction: prod.availableQtyKg < demandQty
        ? 'Use Group Procurement or make direct offer for available lot'
        : 'Inspect Farm Passport & submit direct offer',
    });

    matches.push({
      id: `prod-${prod.id}`,
      type: 'FARMER_SUPPLY',
      title: `${prod.name} (${prod.variety}) — ${prod.qualityGrade}`,
      targetName: prod.farmer.farmName,
      targetDistrict: prod.district,
      productName: prod.name,
      quantityKg: prod.availableQtyKg,
      pricePerKg: prod.askingPricePerKg,
      distanceKm,
      ...scored,
      entityId: prod.id,
    });
  }

  for (const plan of harvestPlans) {
    const distanceKm = haversineKm(company.latitude, company.longitude, plan.farmer.latitude, plan.farmer.longitude);
    const scored = computeExplainableScore({
      nameMatch: company.procurementCategories.toLowerCase().includes(plan.category.toLowerCase()),
      categoryMatch: true,
      supplyQty: plan.expectedYieldKg,
      demandQty: company.expectedMonthlyQtyKg || 1500,
      askingPrice: plan.expectedPricePerKg,
      targetPrice: plan.expectedPricePerKg * 0.98,
      distanceKm,
      qualityMatch: true,
      maturityMatch: true,
      deliveryFeasible: distanceKm <= 300,
      missingRequirements: ['Pre-harvest supply — express non-binding interest to track maturity'],
      suggestedNextAction: 'Express non-binding advance interest in Demand-to-Harvest',
    });

    matches.push({
      id: `hp-${plan.id}`,
      type: 'HARVEST_SUPPLY',
      title: `Upcoming Harvest: ${plan.cropName}`,
      targetName: plan.farmer.farmName,
      targetDistrict: plan.farmer.district,
      productName: plan.cropName,
      quantityKg: plan.expectedYieldKg,
      pricePerKg: plan.expectedPricePerKg,
      distanceKm,
      ...scored,
      entityId: plan.id,
    });
  }

  return matches.sort((a, b) => b.matchPercentage - a.matchPercentage);
}
