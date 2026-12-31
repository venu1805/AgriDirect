import { prisma } from '../lib/prisma.js';
import { haversineKm } from '../utils/units.js';

export interface FareBreakdown {
  baseFare: number;
  distanceCharge: number;
  loadingCharge: number;
  refrigerationCharge: number;
  taxAmount: number;
  totalPayable: number;
  currency: 'INR';
  isDemoEstimate: boolean;
}

export async function calculateFareBreakdown(params: {
  vehicleCategory: string;
  distanceKm: number;
  requiresRefrigeration: boolean;
  includeLoading?: boolean;
}): Promise<FareBreakdown> {
  const rule = await prisma.pricingRule.findUnique({
    where: { vehicleCategory: params.vehicleCategory },
  });

  const baseFare = rule?.baseFareInr ?? 600;
  const ratePerKm = rule?.ratePerKmInr ?? 22;
  const loadingCharge = params.includeLoading === false ? 0 : rule?.loadingChargeInr ?? 350;
  const refPct = params.requiresRefrigeration ? (rule?.refrigeratedSurchargePct ?? 18) : 0;
  const taxPct = rule?.taxPct ?? 5;

  const distanceCharge = Math.round(params.distanceKm * ratePerKm);
  const subtotalBeforeRef = baseFare + distanceCharge + loadingCharge;
  const refrigerationCharge = Math.round((subtotalBeforeRef * refPct) / 100);
  const taxableAmount = subtotalBeforeRef + refrigerationCharge;
  const taxAmount = Math.round((taxableAmount * taxPct) / 100);
  const totalPayable = Math.round(taxableAmount + taxAmount);

  return {
    baseFare,
    distanceCharge,
    loadingCharge,
    refrigerationCharge,
    taxAmount,
    totalPayable,
    currency: 'INR',
    isDemoEstimate: true,
  };
}

export async function recommendTrucksForShipment(params: {
  quantityKg: number;
  requiresRefrigeration: boolean;
  pickupLat: number;
  pickupLng: number;
  destLat: number;
  destLng: number;
}) {
  const distanceKm = Math.max(8, haversineKm(params.pickupLat, params.pickupLng, params.destLat, params.destLng));

  const vehicles = await prisma.vehicle.findMany({
    where: {
      status: 'AVAILABLE',
      breakdownReported: false,
      driver: {
        verificationStatus: 'VERIFIED',
        isAvailable: true,
        user: { isActive: true },
      },
      ...(params.requiresRefrigeration ? { hasColdStorage: true } : {}),
    },
    include: {
      driver: {
        include: { user: { select: { name: true, phone: true } } },
      },
      documents: true,
    },
  });

  const scoredOptions = [];
  for (const v of vehicles) {
    const fare = await calculateFareBreakdown({
      vehicleCategory: v.vehicleCategory,
      distanceKm,
      requiresRefrigeration: params.requiresRefrigeration,
    });

    const capacityUtilizationPct = Math.min(100, Math.round((params.quantityKg / Math.max(v.capacityKg, 1)) * 100));
    const fitsSingleTruck = v.capacityKg >= params.quantityKg;
    const trucksNeeded = Math.ceil(params.quantityKg / Math.max(v.capacityKg, 1));
    const driverDistKm = v.driver
      ? haversineKm(v.driver.currentLat, v.driver.currentLng, params.pickupLat, params.pickupLng)
      : 15;
    const etaMinutes = Math.round((distanceKm / 38) * 60 + (driverDistKm / 35) * 60 + 25);

    // Explainable recommendation score
    const fitScore = fitsSingleTruck ? 45 : 20;
    const utilScore = fitsSingleTruck ? Math.round((capacityUtilizationPct / 100) * 25) : 15;
    const coldScore = params.requiresRefrigeration ? (v.hasColdStorage ? 15 : 0) : 15;
    const ratingScore = Math.round(((v.driver?.rating ?? 4.7) / 5) * 15);
    const recommendationScore = Math.min(99, fitScore + utilScore + coldScore + ratingScore);

    scoredOptions.push({
      vehicleId: v.id,
      vehicleNumber: v.vehicleNumber,
      vehicleType: v.vehicleType,
      vehicleCategory: v.vehicleCategory,
      capacityKg: v.capacityKg,
      hasColdStorage: v.hasColdStorage,
      driverId: v.driverId,
      driverName: v.driver?.fullName || v.driverName,
      driverPhone: v.driver?.mobileNumber || v.driverPhone,
      driverRating: v.driver?.rating ?? 4.8,
      driverCompletedTrips: v.driver?.completedTrips ?? 0,
      fitsSingleTruck,
      trucksNeeded,
      capacityUtilizationPct,
      distanceKm,
      etaMinutes,
      farePerTruck: fare,
      multiTruckTotalPayable: fare.totalPayable * trucksNeeded,
      recommendationScore,
      recommendationReason: fitsSingleTruck
        ? `Fits ${params.quantityKg} kg in 1 trip (${capacityUtilizationPct}% load factor)${v.hasColdStorage ? ' with active refrigeration' : ''}.`
        : `Large order (${params.quantityKg} kg): requires ${trucksNeeded} trucks of ${v.capacityKg} kg capacity.`,
    });
  }

  return {
    distanceKm,
    options: scoredOptions.sort((a, b) => b.recommendationScore - a.recommendationScore),
  };
}
