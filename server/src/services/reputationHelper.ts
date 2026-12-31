import { prisma } from '../lib/prisma.js';

export async function recalculateReputation(userId: string) {
  const [reviews, completedOrders, cancelledOrders, disputes] = await Promise.all([
    prisma.review.findMany({ where: { targetUserId: userId } }),
    prisma.order.count({
      where: {
        OR: [{ farmer: { userId } }, { buyer: { userId } }],
        status: 'DELIVERED',
      },
    }),
    prisma.order.count({
      where: {
        OR: [{ farmer: { userId } }, { buyer: { userId } }],
        status: 'CANCELLED',
      },
    }),
    prisma.dispute.count({ where: { againstUserId: userId } }),
  ]);

  const totalOrders = Math.max(1, completedOrders + cancelledOrders);
  const fulfilmentRate = Number(((completedOrders / totalOrders) * 100).toFixed(1));
  const cancellationRate = Number(((cancelledOrders / totalOrders) * 100).toFixed(1));

  const avg = (arr: number[], fallback: number) =>
    arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : fallback;

  const overallScore = avg(reviews.map((r) => r.rating), 4.5);
  const qualityConsistency = Number((avg(reviews.map((r) => r.qualityScore), 4.6) * 20).toFixed(1));
  const quantityAccuracy = Number((avg(reviews.map((r) => r.quantityAccuracyScore), 4.7) * 20).toFixed(1));
  const deliveryPerformance = Number((avg(reviews.map((r) => r.deliveryScore), 4.6) * 20).toFixed(1));
  const paymentReliability = Number((avg(reviews.map((r) => r.paymentScore), 4.8) * 20).toFixed(1));

  return prisma.reputationRecord.upsert({
    where: { userId },
    update: {
      overallScore,
      fulfilmentRate: completedOrders > 0 ? fulfilmentRate : 95,
      qualityConsistency,
      quantityAccuracy,
      deliveryPerformance,
      paymentReliability,
      cancellationRate,
      disputeCount: disputes,
      completedOrders,
    },
    create: {
      userId,
      overallScore,
      fulfilmentRate: completedOrders > 0 ? fulfilmentRate : 95,
      qualityConsistency,
      quantityAccuracy,
      deliveryPerformance,
      paymentReliability,
      cancellationRate,
      disputeCount: disputes,
      completedOrders,
    },
  });
}

export async function createWeatherAlertIfNeeded() {
  // Helper stub kept for future sensor hooks
  return true;
}
