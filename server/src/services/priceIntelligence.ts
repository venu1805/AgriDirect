import { prisma } from '../lib/prisma.js';

export interface PriceFairnessResult {
  farmerAskingPrice: number;
  buyerOfferPrice: number;
  referenceMin: number;
  referenceMax: number;
  referenceModal: number;
  differencePerKg: number;
  differencePercent: number;
  suggestedRangeMin: number;
  suggestedRangeMax: number;
  assessmentLabel: 'FAIR_MATCH' | 'BELOW_MARKET' | 'ABOVE_ASKING' | 'NEGOTIABLE_GAP';
  explanation: string;
  factors: Array<{ factor: string; impact: string }>;
  isDemoReferenceData: boolean;
}

export async function analyzePriceFairness(params: {
  productName: string;
  qualityGrade: string;
  quantityKg: number;
  district: string;
  farmerAskingPrice: number;
  buyerOfferPrice: number;
}): Promise<PriceFairnessResult> {
  const { productName, qualityGrade, quantityKg, district, farmerAskingPrice, buyerOfferPrice } = params;

  const marketRows = await prisma.marketPrice.findMany({
    where: { productName: { contains: productName.split(' ')[0] } },
    orderBy: { recordedDate: 'desc' },
    take: 5,
  });

  const ref = marketRows[0];
  const gradeMultiplier = qualityGrade.toLowerCase().includes('export')
    ? 1.15
    : qualityGrade.toLowerCase().includes('a')
    ? 1.05
    : 0.92;

  const bulkDiscountFactor = quantityKg >= 2000 ? 0.96 : quantityKg >= 1000 ? 0.98 : 1.0;

  const referenceMin = Number(((ref?.minPricePerKg ?? farmerAskingPrice * 0.85) * gradeMultiplier).toFixed(2));
  const referenceMax = Number(((ref?.maxPricePerKg ?? farmerAskingPrice * 1.1) * gradeMultiplier).toFixed(2));
  const referenceModal = Number(((ref?.modalPricePerKg ?? farmerAskingPrice * 0.95) * gradeMultiplier).toFixed(2));

  const differencePerKg = Number((buyerOfferPrice - farmerAskingPrice).toFixed(2));
  const differencePercent = Number(((differencePerKg / Math.max(farmerAskingPrice, 1)) * 100).toFixed(1));

  const suggestedRangeMin = Number(
    Math.max(referenceMin, (buyerOfferPrice * 0.4 + referenceModal * 0.6) * bulkDiscountFactor).toFixed(2)
  );
  const suggestedRangeMax = Number(
    Math.min(Math.max(farmerAskingPrice, referenceMax), Math.max(suggestedRangeMin + 1, farmerAskingPrice * 0.98)).toFixed(2)
  );

  let assessmentLabel: PriceFairnessResult['assessmentLabel'] = 'NEGOTIABLE_GAP';
  if (buyerOfferPrice >= farmerAskingPrice) assessmentLabel = 'ABOVE_ASKING';
  else if (buyerOfferPrice >= referenceModal * 0.95 && Math.abs(differencePercent) <= 10) assessmentLabel = 'FAIR_MATCH';
  else if (buyerOfferPrice < referenceMin) assessmentLabel = 'BELOW_MARKET';

  const explanation =
    assessmentLabel === 'BELOW_MARKET'
      ? `Buyer offer (₹${buyerOfferPrice}/kg) is ₹${Math.abs(differencePerKg)}/kg (${Math.abs(differencePercent)}%) below asking price and below the seeded ${district} reference band (₹${referenceMin}–₹${referenceMax}/kg). Counter-offering within ₹${suggestedRangeMin}–₹${suggestedRangeMax}/kg is suggested. Final price remains strictly negotiable between parties.`
      : assessmentLabel === 'FAIR_MATCH'
      ? `Buyer offer (₹${buyerOfferPrice}/kg) aligns well with the seeded reference modal price (₹${referenceModal}/kg) after factoring ${qualityGrade} quality and ${quantityKg} kg volume.`
      : `Difference between asking price (₹${farmerAskingPrice}/kg) and offer (₹${buyerOfferPrice}/kg) is ${Math.abs(differencePercent)}%. Suggested negotiation window based on seeded reference data: ₹${suggestedRangeMin}–₹${suggestedRangeMax}/kg.`;

  return {
    farmerAskingPrice,
    buyerOfferPrice,
    referenceMin,
    referenceMax,
    referenceModal,
    differencePerKg,
    differencePercent,
    suggestedRangeMin,
    suggestedRangeMax,
    assessmentLabel,
    explanation,
    factors: [
      { factor: 'Seeded Reference Market Band', impact: `₹${referenceMin}–₹${referenceMax}/kg (Modal ₹${referenceModal}/kg) [Demo Reference Data]` },
      { factor: 'Quality Grade Adjustment', impact: `${qualityGrade} (${gradeMultiplier >= 1 ? '+' : ''}${Math.round((gradeMultiplier - 1) * 100)}% baseline)` },
      { factor: 'Order Volume Factor', impact: `${quantityKg} kg (${bulkDiscountFactor < 1 ? 'Bulk tier ~2-4% flexibility' : 'Standard lot'})` },
      { factor: 'Demand & Supply Indicator', impact: `Demand: ${ref?.demandLevel || 'HIGH'} | Supply: ${ref?.supplyLevel || 'MEDIUM'} in ${ref?.district || district}` },
    ],
    isDemoReferenceData: true,
  };
}

export async function getPriceIntelligenceForecast(cropName: string) {
  const [marketRows, orders, products] = await Promise.all([
    prisma.marketPrice.findMany({
      where: { productName: { contains: cropName.split(' ')[0] } },
      orderBy: { recordedDate: 'asc' },
    }),
    prisma.order.findMany({
      where: { product: { name: { contains: cropName.split(' ')[0] } } },
      select: { agreedPricePerKg: true, quantityKg: true, createdAt: true },
    }),
    prisma.product.findMany({
      where: { isActive: true, name: { contains: cropName.split(' ')[0] } },
      include: { farmer: true },
    }),
  ]);

  const baseModal = marketRows[0]?.modalPricePerKg || 30;
  const baseMin = marketRows[0]?.minPricePerKg || Math.round(baseModal * 0.85);
  const baseMax = marketRows[0]?.maxPricePerKg || Math.round(baseModal * 1.15);
  const demandLevel = marketRows[0]?.demandLevel || 'MEDIUM';

  // Historical monthly series derived from seeded reference baseline + seasonal agricultural curve
  const seasonalOffsets = [0.92, 0.95, 1.02, 0.98, 1.04, 1.0];
  const monthLabels = ['Jul (Hist)', 'Aug (Hist)', 'Sep (Hist)', 'Oct (Hist)', 'Nov (Hist)', 'Dec (Ref)'];

  const series = monthLabels.map((m, idx) => ({
    period: m,
    modalPrice: Number((baseModal * seasonalOffsets[idx]).toFixed(1)),
    lowerRange: Number((baseMin * seasonalOffsets[idx]).toFixed(1)),
    upperRange: Number((baseMax * seasonalOffsets[idx]).toFixed(1)),
    dataType: idx === 5 ? 'SEEDED_REFERENCE' : 'HISTORICAL_DEMO',
  }));

  const trendBias = demandLevel === 'HIGH' ? 1.04 : demandLevel === 'LOW' ? 0.95 : 1.0;
  const forecastMonths = ['Jan (Est)', 'Feb (Est)', 'Mar (Est)'];
  forecastMonths.forEach((m, idx) => {
    const step = 1 + (idx + 1) * (trendBias - 1) * 0.7;
    const uncertaintyPct = 8 + idx * 4; // widening uncertainty band over horizon
    const expected = Number((baseModal * step).toFixed(1));
    series.push({
      period: m,
      modalPrice: expected,
      lowerRange: Number((expected * (1 - uncertaintyPct / 100)).toFixed(1)),
      upperRange: Number((expected * (1 + uncertaintyPct / 100)).toFixed(1)),
      dataType: 'ESTIMATED_FORECAST',
    });
  });

  const avgPlatformOrderPrice = orders.length
    ? Number((orders.reduce((s, o) => s + o.agreedPricePerKg, 0) / orders.length).toFixed(2))
    : null;

  return {
    cropName,
    series,
    forecastSummary: {
      forecastPeriod: 'Next 90 Days (Jan–Mar)',
      expectedRangeMin: series[series.length - 1].lowerRange,
      expectedRangeMax: series[series.length - 1].upperRange,
      uncertaintyNote: '±8% to ±16% widening uncertainty band — forecasts are estimates, NEVER guaranteed future prices.',
      factorsInfluencing: [
        `Current seeded demand indicator: ${demandLevel}`,
        `Current seeded supply indicator: ${marketRows[0]?.supplyLevel || 'MEDIUM'}`,
        `Active farmer listings on AgriDirect: ${products.length} lot(s)`,
        avgPlatformOrderPrice
          ? `Platform completed/active contract average: ₹${avgPlatformOrderPrice}/kg`
          : 'No platform orders recorded yet for this crop',
      ],
    },
    farmerAskingComparisons: products.map((p) => ({
      farmName: p.farmer.farmName,
      district: p.district,
      qualityGrade: p.qualityGrade,
      askingPricePerKg: p.askingPricePerKg,
      vsReferencePct: Number((((p.askingPricePerKg - baseModal) / baseModal) * 100).toFixed(1)),
    })),
    disclaimers: {
      historical: 'Historical & reference bands are seeded demonstration datasets (not live APMC/exchange feeds).',
      forecast: 'Estimated future price ranges are statistical scenario projections, not price guarantees.',
      platform: avgPlatformOrderPrice ? 'Platform contract average is derived from actual database Order records.' : null,
    },
  };
}
