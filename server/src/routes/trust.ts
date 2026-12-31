import { Router } from 'express';
import QRCode from 'qrcode';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, AuthRequest } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { createWeatherAlertIfNeeded, recalculateReputation } from '../services/reputationHelper.js';
import { createMockPaymentAndInvoice } from '../services/weatherAndPayment.js';
import { createNotification, recordAuditLog } from '../lib/audit.js';

const router = Router();

// --- Public Digital Farm Passport (Authorized Fields Only) ---
router.get('/passport/:code', async (req, res) => {
  const passport = await prisma.farmPassport.findUnique({
    where: { passportCode: String(req.params.code) },
    include: {
      farm: true,
      farmer: {
        include: {
          user: { select: { name: true, isVerified: true, reputationRecord: true } },
          certifications: true,
          products: { where: { isActive: true }, select: { id: true, name: true, variety: true, qualityGrade: true, isOrganic: true } },
          productBatches: { take: 6, orderBy: { createdAt: 'desc' }, select: { id: true, batchCode: true, harvestDate: true, qualityStatus: true } },
          orders: { where: { status: 'DELIVERED' }, select: { id: true } },
        },
      },
    },
  });

  if (!passport || !passport.isPublic) {
    res.status(404).json({ error: 'Public Farm Passport not found or private' });
    return;
  }

  const authorized = JSON.parse(passport.authorizedFields || '[]') as string[];

  res.json({
    passport: {
      passportCode: passport.passportCode,
      qrCodeDataUrl: passport.qrCodeDataUrl,
      publicSummary: passport.publicSummary,
      issuedAt: passport.issuedAt,
      farmName: passport.farmer.farmName,
      farmerName: passport.farmer.user.name,
      verificationStatus: passport.farmer.verificationStatus,
      ...(authorized.includes('district') ? { district: passport.farmer.district, state: passport.farmer.state } : {}),
      ...(authorized.includes('sizeAcres') ? { farmSizeAcres: passport.farmer.farmSizeAcres } : {}),
      ...(authorized.includes('crops') ? { mainCrops: passport.farmer.mainCrops, products: passport.farmer.products } : {}),
      ...(authorized.includes('certifications') ? { certifications: passport.farmer.certifications } : {}),
      ...(authorized.includes('completedOrders') ? { completedTransactionsCount: passport.farmer.orders.length } : {}),
      ...(authorized.includes('reputation') ? { reputation: passport.farmer.user.reputationRecord } : {}),
      batches: passport.farmer.productBatches,
    },
  });
});

router.get('/my-passport', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({
    where: { userId: req.user!.userId },
    include: { farmPassport: true, farms: true, certifications: true },
  });
  res.json({ farmer });
});

router.put('/my-passport', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found' });
    return;
  }
  const updated = await prisma.farmPassport.update({
    where: { farmerId: farmer.id },
    data: {
      publicSummary: req.body.publicSummary,
      isPublic: req.body.isPublic !== undefined ? Boolean(req.body.isPublic) : undefined,
      authorizedFields: req.body.authorizedFields ? JSON.stringify(req.body.authorizedFields) : undefined,
    },
  });
  res.json({ passport: updated });
});

// --- Public QR Product Traceability (Hides private user PII) ---
router.get('/trace/:token', async (req, res) => {
  const trace = await prisma.qRTraceability.findUnique({
    where: { qrToken: String(req.params.token) },
    include: {
      batch: {
        include: {
          product: {
            include: {
              images: true,
              qualityAssessments: { take: 3, orderBy: { createdAt: 'desc' } },
              orders: {
                take: 1,
                orderBy: { createdAt: 'desc' },
                include: { delivery: true },
              },
            },
          },
          farmer: { include: { certifications: true } },
          qualityAssessments: true,
        },
      },
    },
  });

  if (!trace || !trace.batch.isPublicTraceable) {
    res.status(404).json({ error: 'Traceability record not found or disabled' });
    return;
  }

  const updated = await prisma.qRTraceability.update({
    where: { id: trace.id },
    data: { scanCount: { increment: 1 }, lastScannedAt: new Date() },
  });

  const latestOrder = trace.batch.product.orders[0];
  const combinedQuality = [
    ...trace.batch.qualityAssessments,
    ...trace.batch.product.qualityAssessments,
  ];

  res.json({
    traceability: {
      qrToken: updated.qrToken,
      scanCount: updated.scanCount,
      batchCode: trace.batch.batchCode,
      quantityKg: trace.batch.quantityKg,
      harvestDate: trace.batch.harvestDate,
      storageLocation: trace.batch.storageLocation,
      storageTempC: trace.batch.storageTempC,
      qualityStatus: trace.batch.qualityStatus,
      productName: trace.batch.product.name,
      variety: trace.batch.product.variety,
      qualityGrade: trace.batch.product.qualityGrade,
      isOrganic: trace.batch.product.isOrganic,
      imageUrl: trace.batch.product.images[0]?.url || null,
      farmName: trace.batch.farmer.farmName,
      district: trace.batch.farmer.district,
      state: trace.batch.farmer.state,
      verificationStatus: trace.batch.farmer.verificationStatus,
      certifications: trace.batch.farmer.certifications.map((c) => ({
        name: c.name,
        issuer: c.issuer,
        validUntil: c.validUntil,
        status: c.status,
      })),
      preliminaryQualityReports: combinedQuality.slice(0, 3).map((q) => ({
        preliminaryGrade: q.preliminaryGrade,
        assessmentCategory: q.assessmentCategory,
        inspectionMethod: q.inspectionMethod,
        colorAnalysis: q.colorAnalysis,
        humanReviewStatus: q.humanReviewStatus,
      })),
      transportationJourney: latestOrder?.delivery
        ? {
            orderNumber: latestOrder.orderNumber,
            pickupLocation: latestOrder.delivery.pickupLocation,
            destination: latestOrder.delivery.destination,
            deliveryStatus: latestOrder.delivery.status,
            vehicleNumber: latestOrder.delivery.vehicleNumber,
            estimatedArrival: latestOrder.delivery.estimatedArrival,
            isSimulatedGps: latestOrder.delivery.isSimulatedGps,
          }
        : null,
    },
  });
});

router.get('/batches', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  const batches = await prisma.productBatch.findMany({
    where: { farmerId: farmer?.id || 'none' },
    include: { product: true, qrTraceability: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ batches });
});

router.post('/batches', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  const product = await prisma.product.findUnique({ where: { id: req.body.productId } });
  if (!farmer || !product || product.farmerId !== farmer.id) {
    res.status(403).json({ error: 'Unauthorized batch creation' });
    return;
  }

  const batchCode = `BATCH-${Date.now().toString().slice(-6)}`;
  const qrToken = `qr-${product.id.slice(-5)}-${Date.now().toString(36)}`;
  const qrCodeDataUrl = await QRCode.toDataURL(`http://localhost:5173/trace/${qrToken}`);

  const batch = await prisma.productBatch.create({
    data: {
      productId: product.id,
      farmerId: farmer.id,
      batchCode,
      quantityKg: Number(req.body.quantityKg || product.availableQtyKg),
      harvestDate: new Date(req.body.harvestDate || product.harvestDate),
      storageLocation: req.body.storageLocation || farmer.farmLocation,
      storageTempC: Number(req.body.storageTempC || 14),
      qrCodeDataUrl,
      qrTraceability: {
        create: {
          qrToken,
          publicPayloadJson: JSON.stringify({
            batchCode,
            productName: product.name,
            farmName: farmer.farmName,
            district: farmer.district,
          }),
        },
      },
    },
    include: { qrTraceability: true, product: true },
  });

  res.status(201).json({ batch });
});

// --- Reviews & Two-Way Business Reputation ---
router.post('/reviews', authenticate, authorize('FARMER', 'BUYER'), async (req: AuthRequest, res) => {
  const order = await prisma.order.findUnique({
    where: { id: req.body.orderId },
    include: { farmer: true, buyer: true },
  });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const isFarmer = req.user!.role === 'FARMER' && order.farmer.userId === req.user!.userId;
  const isBuyer = req.user!.role === 'BUYER' && order.buyer.userId === req.user!.userId;
  if (!isFarmer && !isBuyer) {
    res.status(403).json({ error: 'Only participants of this order can review it' });
    return;
  }

  const targetUserId = isFarmer ? order.buyer.userId : order.farmer.userId;

  const existing = await prisma.review.findUnique({
    where: { orderId_reviewerId: { orderId: order.id, reviewerId: req.user!.userId } },
  });
  if (existing) {
    res.status(409).json({ error: 'You have already reviewed this order' });
    return;
  }

  const review = await prisma.review.create({
    data: {
      orderId: order.id,
      reviewerId: req.user!.userId,
      targetUserId,
      reviewerRole: req.user!.role,
      rating: Number(req.body.rating || 5),
      fulfilmentScore: Number(req.body.fulfilmentScore || req.body.rating || 5),
      qualityScore: Number(req.body.qualityScore || req.body.rating || 5),
      quantityAccuracyScore: Number(req.body.quantityAccuracyScore || req.body.rating || 5),
      deliveryScore: Number(req.body.deliveryScore || req.body.rating || 5),
      paymentScore: Number(req.body.paymentScore || req.body.rating || 5),
      communicationScore: Number(req.body.communicationScore || req.body.rating || 5),
      comment: req.body.comment || null,
    },
  });

  const reputation = await recalculateReputation(targetUserId);
  res.status(201).json({ review, reputation });
});

router.get('/reputation/:userId', async (req, res) => {
  const userId = String(req.params.userId);
  const reputation = await recalculateReputation(userId);
  const reviews = await prisma.review.findMany({
    where: { targetUserId: userId },
    include: { reviewer: { select: { name: true, role: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ reputation, reviews });
});

// --- Payments & Invoices + Financial Intelligence (Demo Mode Mock Adapter) ---
router.get('/payments', authenticate, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const role = req.user!.role;
  const where = role === 'ADMIN' ? {} : { OR: [{ payerId: userId }, { payeeId: userId }] };

  const [payments, orders, profPlans] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: {
        order: { include: { product: true, farmer: true, buyer: true } },
        invoices: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    role === 'FARMER'
      ? prisma.order.findMany({ where: { farmer: { userId }, status: { not: 'CANCELLED' } } })
      : role === 'BUYER'
      ? prisma.order.findMany({ where: { buyer: { userId }, status: { not: 'CANCELLED' } } })
      : prisma.order.findMany({ where: { status: { not: 'CANCELLED' } } }),
    role === 'FARMER'
      ? prisma.cropProfitability.findMany({ where: { farmer: { userId } } })
      : Promise.resolve([]),
  ]);

  const completedTotal = payments
    .filter((p) => p.status === 'COMPLETED')
    .reduce((s, p) => s + p.amount, 0);
  const totalContractValue = orders.reduce((s, o) => s + o.totalValue, 0);
  const pendingTotal = Math.max(0, totalContractValue - completedTotal);
  const recordedExpenses = profPlans.reduce(
    (s, p) =>
      s +
      p.seedCost +
      p.fertilizerCost +
      p.labourCost +
      p.irrigationCost +
      p.transportCost +
      p.packagingCost +
      p.storageCost +
      p.otherCost,
    0
  );

  res.json({
    payments,
    financialSummary: {
      totalContractValue,
      completedAmount: completedTotal,
      pendingAmount: pendingTotal,
      recordedProductionExpenses: recordedExpenses,
      estimatedNetCashFlow: completedTotal - recordedExpenses,
      projectedCashFlowWithPending: totalContractValue - recordedExpenses,
    },
    disclaimer:
      'Demo Mode Payment Ledger: All payments are simulated mock transactions. No real money is transferred.',
  });
});

router.post('/orders/:orderId/pay', authenticate, authorize('BUYER', 'ADMIN'), async (req: AuthRequest, res) => {
  const order = await prisma.order.findUnique({
    where: { id: String(req.params.orderId) },
    include: { buyer: true, farmer: true },
  });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  if (req.user!.role === 'BUYER' && order.buyer.userId !== req.user!.userId) {
    res.status(403).json({ error: 'Unauthorized payment attempt' });
    return;
  }

  const { payment, invoice } = await createMockPaymentAndInvoice({
    orderId: order.id,
    payerId: order.buyer.userId,
    payeeId: order.farmer.userId,
    amount: order.totalValue,
    method: req.body.method || 'DEMO_UPI_ESCROW',
  });

  await createNotification({
    userId: order.farmer.userId,
    type: 'PAYMENT',
    title: 'Demo Payment Completed',
    message: `Demo payment of ₹${order.totalValue.toLocaleString('en-IN')} recorded for ${order.orderNumber} (Ref: ${payment.transactionRef}).`,
    link: '/payments',
  });

  res.status(201).json({
    payment,
    invoice,
    disclaimer: 'Demo Mode: Simulated payment completed. No real money transferred.',
  });
});

// --- Dispute Center ---
router.get('/disputes', authenticate, async (req: AuthRequest, res) => {
  const where =
    req.user!.role === 'ADMIN'
      ? {}
      : { OR: [{ raisedById: req.user!.userId }, { againstUserId: req.user!.userId }] };

  const disputes = await prisma.dispute.findMany({
    where,
    include: {
      order: { include: { product: true } },
      raisedBy: { select: { id: true, name: true, role: true } },
      againstUser: { select: { id: true, name: true, role: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ disputes });
});

router.post('/disputes', authenticate, upload.array('evidence', 3), async (req: AuthRequest, res) => {
  const order = await prisma.order.findUnique({
    where: { id: req.body.orderId },
    include: { farmer: true, buyer: true },
  });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  const againstUserId =
    order.farmer.userId === req.user!.userId ? order.buyer.userId : order.farmer.userId;

  const files = (req.files as Express.Multer.File[]) || [];
  const evidenceUrls = files.map((f) => `/uploads/${f.filename}`);

  const dispute = await prisma.dispute.create({
    data: {
      orderId: order.id,
      raisedById: req.user!.userId,
      againstUserId,
      type: req.body.type || 'QUALITY_MISMATCH',
      description: req.body.description,
      evidenceUrlsJson: JSON.stringify(evidenceUrls),
    },
  });

  await recordAuditLog({
    actorId: req.user!.userId,
    action: 'DISPUTE_OPENED',
    entityType: 'Dispute',
    entityId: dispute.id,
  });

  res.status(201).json({ dispute });
});

router.patch('/disputes/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res) => {
  const updated = await prisma.dispute.update({
    where: { id: String(req.params.id) },
    data: {
      status: req.body.status || 'RESOLVED',
      adminNotes: req.body.adminNotes,
      resolution: req.body.resolution,
      resolvedById: req.user!.userId,
    },
  });
  await createNotification({
    userId: updated.raisedById,
    type: 'DISPUTE',
    title: 'Dispute Status Updated',
    message: `Dispute is now ${updated.status}: ${updated.resolution || updated.adminNotes || ''}`,
    link: '/disputes',
  });
  res.json({ dispute: updated });
});

// --- Messaging & Notifications ---
router.get('/messages', authenticate, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const messages = await prisma.message.findMany({
    where: { OR: [{ senderId: userId }, { receiverId: userId }] },
    include: {
      sender: { select: { id: true, name: true, role: true } },
      receiver: { select: { id: true, name: true, role: true } },
      order: { select: { id: true, orderNumber: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  const contacts = await prisma.user.findMany({
    where: { id: { not: userId }, isActive: true },
    select: {
      id: true,
      name: true,
      role: true,
      farmerProfile: { select: { farmName: true, district: true } },
      companyProfile: { select: { companyName: true, industry: true } },
    },
    take: 25,
  });

  res.json({ messages, contacts });
});

router.post('/messages', authenticate, async (req: AuthRequest, res) => {
  const receiverId = String(req.body.receiverId || '');
  const content = String(req.body.content || '').trim();
  if (!receiverId || !content) {
    res.status(400).json({ error: 'receiverId and content are required' });
    return;
  }

  const msg = await prisma.message.create({
    data: {
      senderId: req.user!.userId,
      receiverId,
      orderId: req.body.orderId || null,
      content,
    },
    include: {
      sender: { select: { id: true, name: true, role: true } },
      receiver: { select: { id: true, name: true, role: true } },
    },
  });

  const io = req.app.get('io');
  io?.to(`user:${receiverId}`).emit('message:new', msg);

  res.status(201).json({ message: msg });
});

router.get('/notifications', authenticate, async (req: AuthRequest, res) => {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user!.userId },
    orderBy: { createdAt: 'desc' },
    take: 40,
  });
  res.json({ notifications });
});

router.patch('/notifications/:id/read', authenticate, async (req: AuthRequest, res) => {
  await prisma.notification.updateMany({
    where: { id: String(req.params.id), userId: req.user!.userId },
    data: { isRead: true },
  });
  res.json({ ok: true });
});

router.patch('/notifications/read-all', authenticate, async (req: AuthRequest, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user!.userId },
    data: { isRead: true },
  });
  res.json({ ok: true });
});

export default router;
