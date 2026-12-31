import { prisma } from '../lib/prisma.js';

export async function simulateFarmDigitalTwin(twinId: string) {
  const twin = await prisma.farmDigitalTwin.findUnique({
    where: { id: twinId },
    include: { farmer: true },
  });
  if (!twin) return null;

  const [alerts, openRequests, futureDemands] = await Promise.all([
    prisma.weatherAlert.findMany({
      where: { district: { contains: twin.farmer.district } },
      orderBy: { forecastDate: 'asc' },
    }),
    prisma.procurementRequest.findMany({
      where: {
        status: 'OPEN',
        productName: { contains: twin.cropType.split(' ')[0] },
      },
      include: { company: true },
    }),
    prisma.futureDemand.findMany({
      where: {
        status: 'ACTIVE',
        productName: { contains: twin.cropType.split(' ')[0] },
      },
      include: { company: true },
    }),
  ]);

  const irrigationMultiplier = twin.irrigationType.toLowerCase().includes('drip') ? 1.08 : 0.96;
  const soilMultiplier = twin.soilType.toLowerCase().includes('loam') ? 1.05 : 0.98;
  const baselineKg = Math.round(
    twin.farmAreaAcres * twin.historicalYieldKgPerAcre * irrigationMultiplier * soilMultiplier
  );

  const highRiskAlert = alerts.find((a) => a.severity === 'HIGH');
  const weatherRiskPenalty = highRiskAlert ? 0.9 : 1.0;

  const scenarios = {
    conservativeKg: Math.round(baselineKg * 0.82 * weatherRiskPenalty),
    baselineKg: Math.round(baselineKg * weatherRiskPenalty),
    optimisticKg: Math.round(baselineKg * 1.12),
  };

  await prisma.farmDigitalTwin.update({
    where: { id: twin.id },
    data: { lastSimulatedOutputKg: scenarios.baselineKg },
  });

  const daysUntilHarvest = Math.max(
    0,
    Math.ceil((new Date(twin.expectedHarvestDate).getTime() - Date.now()) / (24 * 3600 * 1000))
  );

  const planningSuggestions: string[] = [
    `Estimated baseline yield: ${scenarios.baselineKg.toLocaleString('en-IN')} kg across ${twin.farmAreaAcres} acres (~${daysUntilHarvest} days until expected harvest).`,
  ];
  if (highRiskAlert) {
    planningSuggestions.push(`Weather risk (${highRiskAlert.district}): ${highRiskAlert.title}. ${highRiskAlert.harvestAdvice}`);
  }
  if (futureDemands.length > 0 || openRequests.length > 0) {
    planningSuggestions.push(
      `Demand alignment: ${futureDemands.length} future demand window(s) and ${openRequests.length} immediate buyer request(s) match ${twin.cropType}.`
    );
  } else {
    planningSuggestions.push(`Consider registering this planned harvest in Demand-to-Harvest so buyers can express advance interest.`);
  }

  return {
    twin,
    scenarios,
    daysUntilHarvest,
    weatherRisks: alerts,
    demandMatches: {
      openRequestsCount: openRequests.length,
      futureDemandsCount: futureDemands.length,
      totalOpenDemandKg:
        openRequests.reduce((s, r) => s + r.requiredQtyKg, 0) +
        futureDemands.reduce((s, f) => s + f.expectedQtyKg, 0),
    },
    planningSuggestions,
    assumptions: [
      `Historical baseline: ${twin.historicalYieldKgPerAcre} kg/acre × ${twin.farmAreaAcres} acres`,
      `Irrigation adjustment (${twin.irrigationType}): ×${irrigationMultiplier}`,
      `Soil profile adjustment (${twin.soilType}): ×${soilMultiplier}`,
      highRiskAlert ? `High-severity weather risk factor applied (×0.90)` : 'No high-severity weather penalty active',
    ],
    disclaimer:
      'Transparent Scenario Estimate: Digital Twin outputs are planning simulations based on farmer-entered data and demo weather advisories, NOT scientifically validated agronomic predictions.',
  };
}
