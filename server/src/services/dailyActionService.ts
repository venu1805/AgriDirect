import { prisma } from '../lib/prisma.js';

export interface DailyActionItem {
  id: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'OPPORTUNITY' | 'HARVEST' | 'PRICING' | 'QUALITY' | 'PAYMENT' | 'POOLING' | 'WEATHER';
  title: string;
  titleKn: string;
  description: string;
  descriptionKn: string;
  link: string;
  ctaLabel: string;
}

export async function getFarmerDailyActions(userId: string): Promise<DailyActionItem[]> {
  const farmer = await prisma.farmer.findUnique({
    where: { userId },
    include: {
      products: { where: { isActive: true }, include: { qualityAssessments: true } },
      harvestPlans: true,
      orders: { include: { payments: true } },
    },
  });
  if (!farmer) return [];

  const [openRequests, marketPrices, weatherAlerts, openGroups] = await Promise.all([
    prisma.procurementRequest.findMany({ where: { status: 'OPEN' }, include: { company: true } }),
    prisma.marketPrice.findMany(),
    prisma.weatherAlert.findMany({ where: { district: { contains: farmer.district }, severity: { in: ['HIGH', 'MODERATE'] } } }),
    prisma.groupProcurement.findMany({ where: { status: 'OPEN' }, include: { company: true } }),
  ]);

  const actions: DailyActionItem[] = [];

  // 1. Buyer looking for farmer's crop
  for (const prod of farmer.products) {
    const req = openRequests.find((r) => r.productName.toLowerCase().includes(prod.name.split(' ')[0].toLowerCase()));
    if (req) {
      actions.push({
        id: `opp-${req.id}`,
        priority: 'HIGH',
        category: 'OPPORTUNITY',
        title: `${req.company.companyName} needs ${req.requiredQtyKg.toLocaleString('en-IN')} kg of ${req.productName}`,
        titleKn: `${req.company.companyName} ಗೆ ${req.requiredQtyKg.toLocaleString('en-IN')} ಕೆಜಿ ${req.productName} ಬೇಕಾಗಿದೆ`,
        description: `Target price ₹${req.targetPricePerKg}/kg in ${req.district}. Your active listing matches this requirement.`,
        descriptionKn: `ಉದ್ದೇಶಿತ ದರ ₹${req.targetPricePerKg}/ಕೆಜಿ (${req.district}). ನಿಮ್ಮ ಉತ್ಪನ್ನ ಪಟ್ಟಿಯು ಈ ಬೇಡಿಕೆಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ.`,
        link: '/procurement-opportunities',
        ctaLabel: 'Send Quote',
      });
      break;
    }
  }

  // 2. Product price below market reference modal price
  for (const prod of farmer.products) {
    const ref = marketPrices.find((m) => m.productName.toLowerCase().includes(prod.name.split(' ')[0].toLowerCase()));
    if (ref && prod.askingPricePerKg < ref.minPricePerKg) {
      actions.push({
        id: `price-${prod.id}`,
        priority: 'MEDIUM',
        category: 'PRICING',
        title: `Your ${prod.name} price (₹${prod.askingPricePerKg}/kg) is below reference range`,
        titleKn: `ನಿಮ್ಮ ${prod.name} ದರ (₹${prod.askingPricePerKg}/ಕೆಜಿ) ಮಾರುಕಟ್ಟೆ ಸೂಚಕ ದರಕ್ಕಿಂತ ಕಡಿಮೆಯಿದೆ`,
        description: `Seeded ${ref.district} reference range is ₹${ref.minPricePerKg}–₹${ref.maxPricePerKg}/kg (Modal ₹${ref.modalPricePerKg}/kg). Review pricing before confirming deals.`,
        descriptionKn: `ಸೂಚಕ ದರ ವ್ಯಾಪ್ತಿ ₹${ref.minPricePerKg}–₹${ref.maxPricePerKg}/ಕೆಜಿ ಇದೆ. ದಯವಿಟ್ಟು ಬೆಲೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.`,
        link: '/price-intelligence',
        ctaLabel: 'Check Price Trends',
      });
      break;
    }
  }

  // 3. Produce without quality inspection
  const uninspected = farmer.products.find((p) => p.qualityAssessments.length === 0);
  if (uninspected) {
    actions.push({
      id: `qual-${uninspected.id}`,
      priority: 'MEDIUM',
      category: 'QUALITY',
      title: `${uninspected.name} needs an AgriGrade AI quality check`,
      titleKn: `${uninspected.name} ಗೆ AgriGrade AI ಗುಣಮಟ್ಟದ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ`,
      description: 'Upload a photo and sample measurements to see buyer compatibility and boost buyer confidence.',
      descriptionKn: 'ಖರೀದಿದಾರರ ವಿಶ್ವಾಸ ಹೆಚ್ಚಿಸಲು ಚಿತ್ರ ಮತ್ತು ಮಾದರಿ ಅಳತೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
      link: '/quality-assistant',
      ctaLabel: 'Run Quality Check',
    });
  }

  // 4. Upcoming harvest approaching within 45 days
  const approaching = farmer.harvestPlans.find((h) => {
    const days = (new Date(h.estimatedHarvestDate).getTime() - Date.now()) / (24 * 3600 * 1000);
    return days >= 0 && days <= 45;
  });
  if (approaching) {
    const daysLeft = Math.ceil((new Date(approaching.estimatedHarvestDate).getTime() - Date.now()) / (24 * 3600 * 1000));
    actions.push({
      id: `harv-${approaching.id}`,
      priority: 'HIGH',
      category: 'HARVEST',
      title: `${approaching.cropName} harvest approaching in ~${daysLeft} days (${approaching.expectedYieldKg} kg)`,
      titleKn: `${approaching.cropName} ಕೊಯ್ಲು ಸುಮಾರು ${daysLeft} ದಿನಗಳಲ್ಲಿ ಬರುತ್ತಿದೆ (${approaching.expectedYieldKg} ಕೆಜಿ)`,
      description: 'Review Demand-to-Harvest buyer interest and schedule pooled transport early.',
      descriptionKn: 'ಖರೀದಿದಾರರ ಆಸಕ್ತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸಾಗಾಣಿಕೆಯನ್ನು ಮುಂಚಿತವಾಗಿ ಯೋಜಿಸಿ.',
      link: '/future-demand',
      ctaLabel: 'View Harvest Plan',
    });
  }

  // 5. Outstanding payment on non-cancelled orders
  const unpaidOrder = farmer.orders.find(
    (o) => o.status !== 'CANCELLED' && !o.payments.some((p) => p.status === 'COMPLETED')
  );
  if (unpaidOrder) {
    actions.push({
      id: `pay-${unpaidOrder.id}`,
      priority: 'HIGH',
      category: 'PAYMENT',
      title: `Outstanding payment on Order ${unpaidOrder.orderNumber} (₹${unpaidOrder.totalValue.toLocaleString('en-IN')})`,
      titleKn: `ಆರ್ಡರ್ ${unpaidOrder.orderNumber} ಗಾಗಿ ₹${unpaidOrder.totalValue.toLocaleString('en-IN')} ಪಾವತಿ ಬಾಕಿ ಇದೆ`,
      description: 'Follow up with the buyer or check delivery confirmation to settle the invoice.',
      descriptionKn: 'ಇನ್‌ವಾಯ್ಸ್ ಇತ್ಯರ್ಥಕ್ಕಾಗಿ ಖರೀದಿದಾರರೊಂದಿಗೆ ಅಥವಾ ವಿತರಣಾ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
      link: '/orders',
      ctaLabel: 'View Order',
    });
  }

  // 6. Group procurement opportunity
  if (openGroups.length > 0) {
    const g = openGroups[0];
    const remaining = Math.max(0, g.targetQtyKg - g.allocatedQtyKg);
    if (remaining > 0) {
      actions.push({
        id: `grp-${g.id}`,
        priority: 'LOW',
        category: 'POOLING',
        title: `Join Group Procurement: ${g.company.companyName} needs ${remaining.toLocaleString('en-IN')} kg more ${g.productName}`,
        titleKn: `ಗುಂಪು ಖರೀದಿಗೆ ಸೇರಿ: ${g.company.companyName} ಗೆ ಇನ್ನೂ ${remaining.toLocaleString('en-IN')} ಕೆಜಿ ${g.productName} ಬೇಕಾಗಿದೆ`,
        description: `Combine your stock with nearby farmers at ₹${g.targetPricePerKg}/kg.`,
        descriptionKn: `ಹತ್ತಿರದ ರೈತರೊಂದಿಗೆ ಸೇರಿ ₹${g.targetPricePerKg}/ಕೆಜಿ ದರದಲ್ಲಿ ಪೂರೈಸಿ.`,
        link: '/group-procurement',
        ctaLabel: 'Join Group',
      });
    }
  }

  // 7. Weather alert
  if (weatherAlerts.length > 0) {
    const w = weatherAlerts[0];
    actions.push({
      id: `wx-${w.id}`,
      priority: w.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
      category: 'WEATHER',
      title: `Weather Advisory (${w.district}): ${w.title}`,
      titleKn: `ಹವಾಮಾನ ಸಲಹೆ (${w.district}): ${w.title}`,
      description: w.harvestAdvice,
      descriptionKn: w.harvestAdvice,
      link: '/climate-intelligence',
      ctaLabel: 'View Precautions',
    });
  }

  return actions;
}
