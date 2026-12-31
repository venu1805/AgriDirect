import { prisma } from '../lib/prisma.js';
import { haversineKm } from '../utils/units.js';

export interface ColdChainRule {
  minC: number;
  maxC: number;
  shelfLifeDays: number;
  advice: string;
}

const COLD_CHAIN_RULES: Record<string, ColdChainRule> = {
  Vegetables: { minC: 8, maxC: 15, shelfLifeDays: 6, advice: 'Maintain ventilated cool storage (8–15°C); avoid direct sunlight.' },
  Fruits: { minC: 5, maxC: 13, shelfLifeDays: 8, advice: 'Store in pre-cooled crates (5–13°C) with 85–90% relative humidity.' },
  Dairy: { minC: 2, maxC: 5, shelfLifeDays: 3, advice: 'Strict refrigerated cold chain (2–5°C) mandatory.' },
  Grains: { minC: 15, maxC: 28, shelfLifeDays: 180, advice: 'Keep dry (<12% moisture) in aerated warehousing.' },
  Pulses: { minC: 15, maxC: 28, shelfLifeDays: 180, advice: 'Store in moisture-sealed bags away from dampness.' },
  Spices: { minC: 12, maxC: 24, shelfLifeDays: 240, advice: 'Keep cool, dry, and shaded to preserve essential oils.' },
};

export function evaluateColdChainStatus(category: string, tempC: number, humidityPct: number) {
  const rule = COLD_CHAIN_RULES[category] || COLD_CHAIN_RULES.Vegetables;
  const isOverheated = tempC > rule.maxC;
  const isTooCold = tempC < rule.minC;
  const alertGenerated = isOverheated || isTooCold;

  let alertMessage: string | null = null;
  let priority: 'NORMAL' | 'HIGH' | 'CRITICAL' = 'NORMAL';

  if (isOverheated) {
    const delta = Number((tempC - rule.maxC).toFixed(1));
    priority = delta > 5 ? 'CRITICAL' : 'HIGH';
    alertMessage = `Temperature ${tempC}°C exceeds recommended ${rule.maxC}°C threshold for ${category} by +${delta}°C. Prioritize dispatch or cooling.`;
  } else if (isTooCold) {
    alertMessage = `Temperature ${tempC}°C is below recommended ${rule.minC}°C minimum for ${category}; risk of chilling injury.`;
    priority = 'HIGH';
  }

  return {
    rule,
    alertGenerated,
    alertMessage,
    priority,
    humidityNote: humidityPct > 92 ? 'High humidity: watch for condensation/fungal risk.' : 'Humidity within safe band.',
  };
}

export async function computePoolingRecommendations() {
  const orders = await prisma.order.findMany({
    where: { status: { in: ['CONFIRMED', 'PREPARING'] } },
    include: {
      farmer: true,
      buyer: true,
      product: true,
      delivery: true,
    },
  });

  // Group by destination district (or buyer district)
  const clusters = new Map<string, typeof orders>();
  for (const order of orders) {
    const destKey = order.buyer.district || 'Bengaluru';
    const list = clusters.get(destKey) || [];
    list.push(order);
    clusters.set(destKey, list);
  }

  const pooledRecommendations = [];

  for (const [destDistrict, clusterOrders] of clusters.entries()) {
    if (clusterOrders.length < 2) continue;

    // Nearest-neighbor pickup ordering starting from first farmer
    const remaining = [...clusterOrders];
    const orderedStops = [remaining.shift()!];
    let totalDistanceKm = 0;

    while (remaining.length > 0) {
      const current = orderedStops[orderedStops.length - 1];
      let nearestIdx = 0;
      let nearestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = haversineKm(
          current.farmer.latitude,
          current.farmer.longitude,
          remaining[i].farmer.latitude,
          remaining[i].farmer.longitude
        );
        if (d < nearestDist) {
          nearestDist = d;
          nearestIdx = i;
        }
      }
      totalDistanceKm += nearestDist;
      orderedStops.push(remaining.splice(nearestIdx, 1)[0]);
    }

    // Add leg from last farm to destination hub
    const lastStop = orderedStops[orderedStops.length - 1];
    totalDistanceKm += haversineKm(
      lastStop.farmer.latitude,
      lastStop.farmer.longitude,
      lastStop.buyer.latitude,
      lastStop.buyer.longitude
    );

    const unpooledDistKm = orderedStops.reduce(
      (sum, o) =>
        sum + haversineKm(o.farmer.latitude, o.farmer.longitude, o.buyer.latitude, o.buyer.longitude),
      0
    );

    const distanceSavedKm = Math.max(12, Number((unpooledDistKm - totalDistanceKm).toFixed(1)));
    const combinedQtyKg = orderedStops.reduce((sum, o) => sum + o.quantityKg, 0);
    const ratePerKm = 22;
    const pooledCostInr = Math.round(totalDistanceKm * ratePerKm);
    const individualCostInr = Math.round(Math.max(unpooledDistKm, totalDistanceKm * 1.25) * ratePerKm);
    const savingsInr = Math.max(450, individualCostInr - pooledCostInr);
    const savingsPct = Math.min(42, Math.max(14, Math.round((savingsInr / Math.max(individualCostInr, 1)) * 100)));

    pooledRecommendations.push({
      clusterId: `pool-${destDistrict.toLowerCase()}`,
      routeName: `${orderedStops[0].farmer.district} → ${destDistrict} Shared Agri-Corridor`,
      destinationDistrict: destDistrict,
      combinedQtyKg,
      totalDistanceKm: Number(totalDistanceKm.toFixed(1)),
      distanceSavedKm,
      pooledCostInr,
      individualCostInr,
      savingsInr,
      savingsPct,
      isSimulated: true,
      waypoints: orderedStops.map((o, idx) => ({
        sequence: idx + 1,
        orderId: o.id,
        orderNumber: o.orderNumber,
        farmName: o.farmer.farmName,
        district: o.farmer.district,
        productName: o.product?.name || 'Produce',
        quantityKg: o.quantityKg,
        lat: o.farmer.latitude,
        lng: o.farmer.longitude,
      })),
      destinationCoords: {
        name: `${destDistrict} Buyer Hub`,
        lat: lastStop.buyer.latitude,
        lng: lastStop.buyer.longitude,
      },
    });
  }

  return pooledRecommendations;
}
