import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, AuthRequest } from '../middleware/auth.js';
import { createNotification, recordAuditLog } from '../lib/audit.js';
import { analyzePriceFairness } from '../services/priceIntelligence.js';

const router = Router();

// --- Procurement Requests ---
router.get('/procurement-requests', async (req, res) => {
  const { category, status = 'OPEN' } = req.query;
  const requests = await prisma.procurementRequest.findMany({
    where: {
      ...(status !== 'ALL' ? { status: String(status) } : {}),
      ...(category && category !== 'ALL' ? { category: String(category) } : {}),
    },
    include: {
      company: {
        include: { user: { select: { id: true, name: true, isVerified: true, reputationRecord: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ requests });
});

router.post('/procurement-requests', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  if (!company) {
    res.status(404).json({ error: 'Buyer company profile not found' });
    return;
  }
  const schema = z.object({
    title: z.string().min(3),
    productName: z.string().min(2),
    category: z.string().min(2),
    requiredQtyKg: z.coerce.number().positive(),
    targetPricePerKg: z.coerce.number().positive(),
    qualityGrade: z.string().default('Grade A'),
    deliveryLocation: z.string().min(2),
    district: z.string().default(company.district),
    state: z.string().default(company.state),
    deliveryByDate: z.string(),
    paymentTerms: z.string().default('Net 7 Days'),
    description: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid procurement request', details: parsed.error.flatten() });
    return;
  }

  const created = await prisma.procurementRequest.create({
    data: {
      companyId: company.id,
      ...parsed.data,
      deliveryByDate: new Date(parsed.data.deliveryByDate),
      latitude: company.latitude,
      longitude: company.longitude,
      isDemoData: false,
    },
  });

  // Notify matching farmers
  const matchingFarmers = await prisma.farmer.findMany({
    where: { mainCrops: { contains: parsed.data.productName.split(' ')[0] } },
    take: 5,
  });
  for (const f of matchingFarmers) {
    await createNotification({
      userId: f.userId,
      type: 'OPPORTUNITY',
      title: `New Buyer Request: ${parsed.data.productName}`,
      message: `${company.companyName} needs ${parsed.data.requiredQtyKg} kg @ ₹${parsed.data.targetPricePerKg}/kg in ${parsed.data.district}.`,
      link: '/procurement-opportunities',
    });
  }

  res.status(201).json({ request: created });
});

// --- Offers & Direct Negotiations ---
router.post('/offers', authenticate, authorize('BUYER', 'FARMER'), async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      productId: z.string().optional(),
      procurementRequestId: z.string().optional(),
      quantityKg: z.coerce.number().positive(),
      pricePerKg: z.coerce.number().positive(),
      paymentTerms: z.string().default('50% Advance, 50% on Delivery'),
      deliveryTerms: z.string().default('Farm Gate Pickup / Shared Logistics'),
      message: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid offer fields', details: parsed.error.flatten() });
      return;
    }

    const d = parsed.data;
    let buyerId: string;
    let farmerId: string;
    let initialAskingPrice = d.pricePerKg;
    let productName = 'Agricultural Produce';
    let qualityGrade = 'Grade A';
    let district = 'Bengaluru';

    if (req.user!.role === 'BUYER') {
      const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
      if (!company) {
        res.status(404).json({ error: 'Company not found' });
        return;
      }
      if (!d.productId) {
        res.status(400).json({ error: 'productId is required when buyer initiates an offer' });
        return;
      }
      const product = await prisma.product.findUnique({
        where: { id: d.productId },
        include: { farmer: true },
      });
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      buyerId = company.id;
      farmerId = product.farmerId;
      initialAskingPrice = product.askingPricePerKg;
      productName = product.name;
      qualityGrade = product.qualityGrade;
      district = product.district;
    } else {
      const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
      if (!farmer || !d.procurementRequestId) {
        res.status(400).json({ error: 'procurementRequestId is required when farmer responds' });
        return;
      }
      const reqRecord = await prisma.procurementRequest.findUnique({
        where: { id: d.procurementRequestId },
      });
      if (!reqRecord) {
        res.status(404).json({ error: 'Procurement request not found' });
        return;
      }
      buyerId = reqRecord.companyId;
      farmerId = farmer.id;
      initialAskingPrice = d.pricePerKg;
      productName = reqRecord.productName;
      qualityGrade = reqRecord.qualityGrade;
      district = reqRecord.district;
    }

    const fairness = await analyzePriceFairness({
      productName,
      qualityGrade,
      quantityKg: d.quantityKg,
      district,
      farmerAskingPrice: initialAskingPrice,
      buyerOfferPrice: d.pricePerKg,
    });

    const offer = await prisma.offer.create({
      data: {
        productId: d.productId ?? null,
        procurementRequestId: d.procurementRequestId ?? null,
        buyerId,
        farmerId,
        quantityKg: d.quantityKg,
        pricePerKg: d.pricePerKg,
        paymentTerms: d.paymentTerms,
        deliveryTerms: d.deliveryTerms,
        status: 'NEGOTIATING',
        message: d.message ?? null,
        expiresAt: new Date(Date.now() + 72 * 3600 * 1000),
      },
    });

    const negotiation = await prisma.negotiation.create({
      data: {
        offerId: offer.id,
        productId: d.productId ?? null,
        buyerId,
        farmerId,
        initialAskingPrice,
        currentPricePerKg: d.pricePerKg,
        currentQtyKg: d.quantityKg,
        deliveryTerms: d.deliveryTerms,
        paymentTerms: d.paymentTerms,
        status: 'ACTIVE',
        rounds: {
          create: {
            senderId: req.user!.userId,
            senderRole: req.user!.role,
            roundNumber: 1,
            pricePerKg: d.pricePerKg,
            quantityKg: d.quantityKg,
            message: d.message || `Initial offer of ₹${d.pricePerKg}/kg for ${d.quantityKg} kg`,
            deliveryTerms: d.deliveryTerms,
            paymentTerms: d.paymentTerms,
            fairnessAnalysisJson: JSON.stringify(fairness),
          },
        },
      },
      include: { rounds: true, buyer: true, farmer: true, product: true },
    });

    const targetUserId = req.user!.role === 'BUYER' ? negotiation.farmer.userId : negotiation.buyer.userId;
    await createNotification({
      userId: targetUserId,
      type: 'OFFER',
      title: 'New Direct Trade Offer',
      message: `Offer of ₹${d.pricePerKg}/kg for ${d.quantityKg} kg (${productName}).`,
      link: '/negotiations',
    });

    const io = req.app.get('io');
    io?.to(`user:${targetUserId}`).emit('negotiation:update', negotiation);

    res.status(201).json({ offer, negotiation, fairness });
  } catch (err) {
    console.error('Create offer error:', err);
    res.status(500).json({ error: 'Failed to create offer' });
  }
});

router.get('/negotiations', authenticate, async (req: AuthRequest, res) => {
  const role = req.user!.role;
  let where: Record<string, unknown> = {};

  if (role === 'FARMER') {
    const f = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
    where = { farmerId: f?.id || 'none' };
  } else if (role === 'BUYER') {
    const c = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
    where = { buyerId: c?.id || 'none' };
  }

  const negotiations = await prisma.negotiation.findMany({
    where,
    include: {
      product: { include: { images: true } },
      buyer: { include: { user: { select: { id: true, name: true, reputationRecord: true } } } },
      farmer: { include: { user: { select: { id: true, name: true, reputationRecord: true } } } },
      rounds: { orderBy: { roundNumber: 'asc' } },
      order: true,
    },
    orderBy: { updatedAt: 'desc' },
  });

  res.json({ negotiations });
});

router.post('/negotiations/:id/counter', authenticate, authorize('FARMER', 'BUYER'), async (req: AuthRequest, res) => {
  const negotiation = await prisma.negotiation.findUnique({
    where: { id: String(req.params.id) },
    include: {
      rounds: true,
      farmer: true,
      buyer: true,
      product: true,
    },
  });
  if (!negotiation) {
    res.status(404).json({ error: 'Negotiation not found' });
    return;
  }

  const isFarmerOwner = req.user!.role === 'FARMER' && negotiation.farmer.userId === req.user!.userId;
  const isBuyerOwner = req.user!.role === 'BUYER' && negotiation.buyer.userId === req.user!.userId;
  if (!isFarmerOwner && !isBuyerOwner) {
    res.status(403).json({ error: 'Unauthorized to counter this negotiation' });
    return;
  }
  if (negotiation.status !== 'ACTIVE') {
    res.status(400).json({ error: `Negotiation is already ${negotiation.status}` });
    return;
  }

  const pricePerKg = Number(req.body.pricePerKg);
  const quantityKg = Number(req.body.quantityKg || negotiation.currentQtyKg);
  if (!pricePerKg || pricePerKg <= 0 || !quantityKg || quantityKg <= 0) {
    res.status(400).json({ error: 'Valid positive pricePerKg and quantityKg are required' });
    return;
  }

  const fairness = await analyzePriceFairness({
    productName: negotiation.product?.name || 'Tomatoes',
    qualityGrade: negotiation.product?.qualityGrade || 'Grade A',
    quantityKg,
    district: negotiation.product?.district || negotiation.farmer.district,
    farmerAskingPrice: negotiation.initialAskingPrice,
    buyerOfferPrice: pricePerKg,
  });

  const round = await prisma.negotiationRound.create({
    data: {
      negotiationId: negotiation.id,
      senderId: req.user!.userId,
      senderRole: req.user!.role,
      roundNumber: negotiation.rounds.length + 1,
      pricePerKg,
      quantityKg,
      message: req.body.message || null,
      deliveryTerms: req.body.deliveryTerms || negotiation.deliveryTerms,
      paymentTerms: req.body.paymentTerms || negotiation.paymentTerms,
      fairnessAnalysisJson: JSON.stringify(fairness),
    },
  });

  const updated = await prisma.negotiation.update({
    where: { id: negotiation.id },
    data: {
      currentPricePerKg: pricePerKg,
      currentQtyKg: quantityKg,
      deliveryTerms: req.body.deliveryTerms || negotiation.deliveryTerms,
      paymentTerms: req.body.paymentTerms || negotiation.paymentTerms,
    },
    include: { rounds: { orderBy: { roundNumber: 'asc' } }, buyer: true, farmer: true, product: true },
  });

  const targetUserId = isFarmerOwner ? negotiation.buyer.userId : negotiation.farmer.userId;
  await createNotification({
    userId: targetUserId,
    type: 'COUNTER_OFFER',
    title: 'New Counter-Offer Received',
    message: `Counter-offer: ₹${pricePerKg}/kg for ${quantityKg} kg on ${negotiation.product?.name || 'produce'}.`,
    link: '/negotiations',
  });

  const io = req.app.get('io');
  io?.to(`user:${targetUserId}`).emit('negotiation:update', updated);

  res.json({ negotiation: updated, round, fairness });
});

router.post('/negotiations/:id/accept', authenticate, authorize('FARMER', 'BUYER'), async (req: AuthRequest, res) => {
  try {
    const negotiation = await prisma.negotiation.findUnique({
      where: { id: String(req.params.id) },
      include: { farmer: true, buyer: true, product: true, rounds: { orderBy: { roundNumber: 'desc' } } },
    });
    if (!negotiation) {
      res.status(404).json({ error: 'Negotiation not found' });
      return;
    }

    const isFarmerOwner = req.user!.role === 'FARMER' && negotiation.farmer.userId === req.user!.userId;
    const isBuyerOwner = req.user!.role === 'BUYER' && negotiation.buyer.userId === req.user!.userId;
    if (!isFarmerOwner && !isBuyerOwner) {
      res.status(403).json({ error: 'Unauthorized' });
      return;
    }
    if (negotiation.status !== 'ACTIVE') {
      res.status(400).json({ error: `Negotiation is already ${negotiation.status}` });
      return;
    }

    const totalValue = Number((negotiation.currentPricePerKg * negotiation.currentQtyKg).toFixed(2));
    const orderNumber = `ORD-AG-${Date.now().toString().slice(-6)}`;

    const result = await prisma.$transaction(async (tx) => {
      await tx.negotiation.update({ where: { id: negotiation.id }, data: { status: 'ACCEPTED' } });
      await tx.offer.update({ where: { id: negotiation.offerId }, data: { status: 'ACCEPTED' } });

      if (negotiation.productId) {
        const prod = await tx.product.findUnique({ where: { id: negotiation.productId } });
        if (prod) {
          const newQty = Math.max(0, prod.availableQtyKg - negotiation.currentQtyKg);
          await tx.product.update({ where: { id: prod.id }, data: { availableQtyKg: newQty } });
        }
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId: negotiation.buyerId,
          farmerId: negotiation.farmerId,
          productId: negotiation.productId,
          negotiationId: negotiation.id,
          quantityKg: negotiation.currentQtyKg,
          agreedPricePerKg: negotiation.currentPricePerKg,
          totalValue,
          deliveryTerms: negotiation.deliveryTerms,
          paymentTerms: negotiation.paymentTerms,
          deliveryAddress: `${negotiation.buyer.businessLocation}, ${negotiation.buyer.district}`,
          status: 'CONFIRMED',
          items: {
            create: {
              productId: negotiation.productId,
              productName: negotiation.product?.name || 'Direct Farm Produce',
              quantityKg: negotiation.currentQtyKg,
              unitPricePerKg: negotiation.currentPricePerKg,
              totalPrice: totalValue,
            },
          },
          delivery: {
            create: {
              pickupLocation: `${negotiation.farmer.farmLocation}, ${negotiation.farmer.district}`,
              destination: `${negotiation.buyer.businessLocation}, ${negotiation.buyer.district}`,
              currentLat: negotiation.farmer.latitude,
              currentLng: negotiation.farmer.longitude,
              status: 'CONFIRMED',
              estimatedArrival: new Date(Date.now() + 24 * 3600 * 1000),
              isSimulatedGps: true,
            },
          },
          sustainabilityRecord: {
            create: {
              wasteRescuedKg: 0,
              sharedTransportKmSaved: 18,
              directTradeBonusInr: Number((totalValue * 0.12).toFixed(2)),
              formulaNote: 'Estimated 12% intermediary margin retained directly by farmer (demo estimate).',
              isEstimated: true,
            },
          },
        },
        include: { delivery: true, items: true },
      });

      return order;
    });

    await createNotification({
      userId: negotiation.farmer.userId,
      type: 'ORDER',
      title: 'Deal Accepted — Order Confirmed',
      message: `Order ${result.orderNumber} created for ${result.quantityKg} kg @ ₹${result.agreedPricePerKg}/kg (₹${result.totalValue.toLocaleString('en-IN')}).`,
      link: '/orders',
    });
    await createNotification({
      userId: negotiation.buyer.userId,
      type: 'ORDER',
      title: 'Deal Accepted — Order Confirmed',
      message: `Order ${result.orderNumber} confirmed with ${negotiation.farmer.farmName}.`,
      link: '/orders',
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'NEGOTIATION_ACCEPTED_ORDER_CREATED',
      entityType: 'Order',
      entityId: result.id,
      details: { orderNumber: result.orderNumber, totalValue },
    });

    res.json({ message: 'Deal Accepted and Purchase Order created', order: result });
  } catch (err) {
    console.error('Accept negotiation error:', err);
    res.status(500).json({ error: 'Failed to accept deal' });
  }
});

router.post('/negotiations/:id/reject', authenticate, authorize('FARMER', 'BUYER'), async (req: AuthRequest, res) => {
  const negotiation = await prisma.negotiation.findUnique({ where: { id: String(req.params.id) } });
  if (!negotiation) {
    res.status(404).json({ error: 'Negotiation not found' });
    return;
  }
  await prisma.negotiation.update({ where: { id: negotiation.id }, data: { status: 'REJECTED' } });
  await prisma.offer.update({ where: { id: negotiation.offerId }, data: { status: 'REJECTED' } });
  res.json({ message: 'Negotiation rejected' });
});

// --- Multi-Buyer Reverse Auctions ---
router.get('/auctions', async (_req, res) => {
  const auctions = await prisma.auction.findMany({
    include: {
      product: { include: { images: true } },
      farmer: { include: { user: { select: { id: true, name: true, reputationRecord: true } } } },
      bids: {
        include: {
          company: { include: { user: { select: { id: true, name: true, reputationRecord: true } } } },
        },
        orderBy: { pricePerKg: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ auctions });
});

router.post('/auctions', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer profile not found' });
    return;
  }

  const schema = z.object({
    productId: z.string(),
    title: z.string().min(3),
    totalQtyKg: z.coerce.number().positive(),
    reservePricePerKg: z.coerce.number().positive(),
    minBidQtyKg: z.coerce.number().positive().default(100),
    endsAt: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid auction payload', details: parsed.error.flatten() });
    return;
  }

  const prod = await prisma.product.findUnique({ where: { id: parsed.data.productId } });
  if (!prod || prod.farmerId !== farmer.id) {
    res.status(403).json({ error: 'You can only auction your own product stock' });
    return;
  }
  if (parsed.data.totalQtyKg > prod.availableQtyKg) {
    res.status(400).json({ error: `Cannot auction more than available stock (${prod.availableQtyKg} kg)` });
    return;
  }

  const auction = await prisma.auction.create({
    data: {
      productId: prod.id,
      farmerId: farmer.id,
      title: parsed.data.title,
      totalQtyKg: parsed.data.totalQtyKg,
      remainingQtyKg: parsed.data.totalQtyKg,
      reservePricePerKg: parsed.data.reservePricePerKg,
      minBidQtyKg: parsed.data.minBidQtyKg,
      endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : new Date(Date.now() + 5 * 24 * 3600 * 1000),
    },
    include: { product: true, bids: true },
  });

  res.status(201).json({ auction });
});

router.post('/auctions/:id/bids', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  if (!company) {
    res.status(404).json({ error: 'Company profile not found' });
    return;
  }
  const auction = await prisma.auction.findUnique({
    where: { id: String(req.params.id) },
    include: { farmer: true, product: true },
  });
  if (!auction || auction.status === 'COMPLETED' || auction.status === 'CLOSED') {
    res.status(400).json({ error: 'Auction is not open for bidding' });
    return;
  }

  const pricePerKg = Number(req.body.pricePerKg);
  const requestedQtyKg = Number(req.body.requestedQtyKg);
  if (!pricePerKg || pricePerKg <= 0 || !requestedQtyKg || requestedQtyKg < auction.minBidQtyKg) {
    res.status(400).json({
      error: `Minimum bid quantity is ${auction.minBidQtyKg} kg and price must be positive`,
    });
    return;
  }

  const bid = await prisma.auctionBid.create({
    data: {
      auctionId: auction.id,
      companyId: company.id,
      pricePerKg,
      requestedQtyKg,
      paymentTerms: req.body.paymentTerms || 'On Delivery',
      deliveryTerms: req.body.deliveryTerms || 'Buyer Pickup',
      message: req.body.message || null,
      expiresAt: new Date(Date.now() + 48 * 3600 * 1000),
    },
    include: { company: true },
  });

  await createNotification({
    userId: auction.farmer.userId,
    type: 'OFFER',
    title: 'New Reverse Auction Bid',
    message: `${company.companyName} bid ₹${pricePerKg}/kg for ${requestedQtyKg} kg on ${auction.product.name}.`,
    link: '/auctions',
  });

  res.status(201).json({ bid });
});

router.post('/auctions/:id/bids/:bidId/respond', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  try {
    const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
    const auction = await prisma.auction.findUnique({
      where: { id: String(req.params.id) },
      include: { product: true, farmer: true },
    });
    const bid = await prisma.auctionBid.findUnique({
      where: { id: String(req.params.bidId) },
      include: { company: true },
    });

    if (!farmer || !auction || !bid || auction.farmerId !== farmer.id || bid.auctionId !== auction.id) {
      res.status(403).json({ error: 'Unauthorized auction action' });
      return;
    }

    const action = req.body.action as 'ACCEPT' | 'REJECT' | 'COUNTER';
    if (action === 'REJECT') {
      const updated = await prisma.auctionBid.update({ where: { id: bid.id }, data: { status: 'REJECTED' } });
      res.json({ bid: updated });
      return;
    }
    if (action === 'COUNTER') {
      const updated = await prisma.auctionBid.update({
        where: { id: bid.id },
        data: { status: 'COUNTER_REQUESTED', message: req.body.message || 'Farmer requested higher price' },
      });
      await createNotification({
        userId: bid.company.userId,
        type: 'COUNTER_OFFER',
        title: 'Auction Counter Requested',
        message: `${farmer.farmName} requested a counter-bid on ${auction.product.name}.`,
        link: '/auctions',
      });
      res.json({ bid: updated });
      return;
    }

    // ACCEPT full or partial quantity while preventing duplicate allocation
    const allocateQty = Math.min(
      Number(req.body.allocateQtyKg || bid.requestedQtyKg),
      auction.remainingQtyKg
    );
    if (allocateQty <= 0) {
      res.status(400).json({ error: 'No remaining auction inventory available to allocate' });
      return;
    }
    if (bid.status === 'ACCEPTED' || bid.status === 'PARTIAL_ACCEPTED') {
      res.status(400).json({ error: 'This bid has already been allocated' });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const newRemaining = Number((auction.remainingQtyKg - allocateQty).toFixed(2));
      const newAuctionStatus = newRemaining <= 0 ? 'COMPLETED' : 'PARTIAL';
      const newBidStatus = allocateQty < bid.requestedQtyKg ? 'PARTIAL_ACCEPTED' : 'ACCEPTED';

      await tx.auction.update({
        where: { id: auction.id },
        data: { remainingQtyKg: newRemaining, status: newAuctionStatus },
      });
      await tx.auctionBid.update({
        where: { id: bid.id },
        data: { allocatedQtyKg: allocateQty, status: newBidStatus },
      });
      await tx.product.update({
        where: { id: auction.productId },
        data: { availableQtyKg: Math.max(0, auction.product.availableQtyKg - allocateQty) },
      });

      const totalValue = Number((allocateQty * bid.pricePerKg).toFixed(2));
      const order = await tx.order.create({
        data: {
          orderNumber: `ORD-AUC-${Date.now().toString().slice(-6)}`,
          buyerId: bid.companyId,
          farmerId: farmer.id,
          productId: auction.productId,
          auctionId: auction.id,
          quantityKg: allocateQty,
          agreedPricePerKg: bid.pricePerKg,
          totalValue,
          deliveryTerms: bid.deliveryTerms,
          paymentTerms: bid.paymentTerms,
          deliveryAddress: `${bid.company.businessLocation}, ${bid.company.district}`,
          status: 'CONFIRMED',
          items: {
            create: {
              productId: auction.productId,
              productName: auction.product.name,
              quantityKg: allocateQty,
              unitPricePerKg: bid.pricePerKg,
              totalPrice: totalValue,
            },
          },
          delivery: {
            create: {
              pickupLocation: `${farmer.farmLocation}, ${farmer.district}`,
              destination: `${bid.company.businessLocation}, ${bid.company.district}`,
              currentLat: farmer.latitude,
              currentLng: farmer.longitude,
              status: 'CONFIRMED',
              estimatedArrival: new Date(Date.now() + 24 * 3600 * 1000),
            },
          },
        },
      });

      return { order, newRemaining };
    });

    await createNotification({
      userId: bid.company.userId,
      type: 'ORDER',
      title: 'Reverse Auction Bid Accepted',
      message: `${farmer.farmName} allocated ${allocateQty} kg of ${auction.product.name} at ₹${bid.pricePerKg}/kg.`,
      link: '/orders',
    });

    res.json({ message: 'Auction offer accepted and order generated', ...result });
  } catch (err) {
    console.error('Auction respond error:', err);
    res.status(500).json({ error: 'Failed to process auction bid response' });
  }
});

// --- Smart Group Procurement ---
router.get('/group-procurements', async (_req, res) => {
  const groups = await prisma.groupProcurement.findMany({
    include: {
      company: true,
      contributions: { include: { farmer: true, product: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ groupProcurements: groups });
});

router.post('/group-procurements', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  if (!company) {
    res.status(404).json({ error: 'Company not found' });
    return;
  }
  const gp = await prisma.groupProcurement.create({
    data: {
      companyId: company.id,
      title: req.body.title,
      productName: req.body.productName,
      category: req.body.category || 'Vegetables',
      targetQtyKg: Number(req.body.targetQtyKg),
      targetPricePerKg: Number(req.body.targetPricePerKg),
      qualityGrade: req.body.qualityGrade || 'Grade A',
      deliveryDate: new Date(req.body.deliveryDate || Date.now() + 7 * 24 * 3600 * 1000),
    },
  });
  res.status(201).json({ groupProcurement: gp });
});

router.post('/group-procurements/:id/contribute', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  const gp = await prisma.groupProcurement.findUnique({ where: { id: String(req.params.id) } });
  if (!farmer || !gp) {
    res.status(404).json({ error: 'Group procurement or farmer not found' });
    return;
  }
  const qty = Number(req.body.contributedQtyKg);
  const pricePerKg = Number(req.body.pricePerKg || gp.targetPricePerKg);
  const remainingTarget = Math.max(0, gp.targetQtyKg - gp.allocatedQtyKg);
  if (!qty || qty <= 0) {
    res.status(400).json({ error: 'Positive contributedQtyKg required' });
    return;
  }
  if (qty > remainingTarget) {
    res.status(400).json({ error: `Cannot overcommit: only ${remainingTarget} kg remaining in this group pool.` });
    return;
  }

  const contribution = await prisma.$transaction(async (tx) => {
    const c = await tx.groupContribution.create({
      data: {
        groupProcurementId: gp.id,
        farmerId: farmer.id,
        productId: req.body.productId || null,
        contributedQtyKg: qty,
        pricePerKg,
        notes: req.body.notes || null,
      },
    });
    const newAllocated = gp.allocatedQtyKg + qty;
    await tx.groupProcurement.update({
      where: { id: gp.id },
      data: {
        allocatedQtyKg: newAllocated,
        status: newAllocated >= gp.targetQtyKg ? 'TARGET_MET' : 'OPEN',
      },
    });
    return c;
  });

  res.status(201).json({ contribution });
});

// --- Buyer-Led Procurement Reverse Auctions (Fair composite scoring) ---
router.get('/buyer-auctions', async (_req, res) => {
  const auctions = await prisma.buyerReverseAuction.findMany({
    include: {
      company: { include: { user: { select: { name: true, reputationRecord: true } } } },
      bids: {
        include: {
          farmer: { include: { user: { select: { id: true, name: true, reputationRecord: true } } } },
        },
        orderBy: { compositeScore: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ auctions });
});

router.post('/buyer-auctions', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  if (!company) {
    res.status(404).json({ error: 'Buyer company not found' });
    return;
  }
  const requiredQtyKg = Number(req.body.requiredQtyKg || 1000);
  const maxBudgetPerKg = Number(req.body.maxBudgetPerKg || 32);
  const auction = await prisma.buyerReverseAuction.create({
    data: {
      companyId: company.id,
      title: String(req.body.title || `${requiredQtyKg} kg ${req.body.cropName || 'Produce'} Reverse Auction`),
      cropName: String(req.body.cropName || 'Tomatoes'),
      category: String(req.body.category || 'Vegetables'),
      requiredQtyKg,
      unit: String(req.body.unit || 'kg'),
      maxBudgetPerKg,
      totalMaxBudget: Number((requiredQtyKg * maxBudgetPerKg).toFixed(2)),
      deliveryLocation: String(req.body.deliveryLocation || company.businessLocation),
      district: String(req.body.district || company.district),
      deliveryDeadline: new Date(req.body.deliveryDeadline || Date.now() + 7 * 24 * 3600 * 1000),
      qualityRequirements: String(req.body.qualityRequirements || 'Grade A, suitable maturity, zero visible rot'),
      selectionCriteria: String(req.body.selectionCriteria || 'BALANCED'),
      closingTime: new Date(req.body.closingTime || Date.now() + 5 * 24 * 3600 * 1000),
    },
  });
  res.status(201).json({ auction });
});

router.post('/buyer-auctions/:id/bids', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({
    where: { userId: req.user!.userId },
    include: { user: { include: { reputationRecord: true } } },
  });
  const auction = await prisma.buyerReverseAuction.findUnique({ where: { id: String(req.params.id) } });
  if (!farmer || !auction) {
    res.status(404).json({ error: 'Auction or farmer not found' });
    return;
  }
  if (auction.status !== 'OPEN' || new Date(auction.closingTime) < new Date()) {
    res.status(400).json({ error: 'Auction is closed or expired' });
    return;
  }

  const offeredPricePerKg = Number(req.body.offeredPricePerKg);
  const offeredQtyKg = Number(req.body.offeredQtyKg);
  if (!offeredPricePerKg || offeredPricePerKg <= 0 || offeredPricePerKg > auction.maxBudgetPerKg) {
    res.status(400).json({ error: `Bid price must be between ₹1 and buyer ceiling ₹${auction.maxBudgetPerKg}/kg` });
    return;
  }

  // Fair composite winner-selection score (not price alone)
  const priceCompetitiveness = Math.min(100, Math.round(((auction.maxBudgetPerKg - offeredPricePerKg) / auction.maxBudgetPerKg) * 100 + 50));
  const qualityPoints = req.body.qualityGrade === 'Export Grade' ? 95 : req.body.qualityGrade === 'Grade A' ? 88 : 72;
  const reliabilityPoints = Math.round((farmer.user.reputationRecord?.overallScore || 4.5) * 20);
  const compositeScore =
    auction.selectionCriteria === 'LOWEST_PRICE'
      ? Number((priceCompetitiveness * 0.65 + qualityPoints * 0.2 + reliabilityPoints * 0.15).toFixed(1))
      : auction.selectionCriteria === 'HIGHEST_QUALITY'
      ? Number((priceCompetitiveness * 0.25 + qualityPoints * 0.5 + reliabilityPoints * 0.25).toFixed(1))
      : Number((priceCompetitiveness * 0.4 + qualityPoints * 0.35 + reliabilityPoints * 0.25).toFixed(1));

  const bid = await prisma.buyerReverseAuctionBid.create({
    data: {
      auctionId: auction.id,
      farmerId: farmer.id,
      offeredPricePerKg,
      offeredQtyKg,
      qualityGrade: String(req.body.qualityGrade || 'Grade A'),
      compositeScore,
      notes: req.body.notes ? String(req.body.notes) : null,
    },
    include: { farmer: true },
  });

  res.status(201).json({ bid });
});

router.post('/buyer-auctions/:id/bids/:bidId/award', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const auction = await prisma.buyerReverseAuction.findUnique({ where: { id: String(req.params.id) } });
  const bid = await prisma.buyerReverseAuctionBid.findUnique({
    where: { id: String(req.params.bidId) },
    include: { farmer: true },
  });
  if (!company || !auction || !bid || auction.companyId !== company.id) {
    res.status(403).json({ error: 'Unauthorized award action' });
    return;
  }
  if (auction.status === 'AWARDED') {
    res.status(400).json({ error: 'Auction already awarded' });
    return;
  }

  const totalValue = Number((bid.offeredQtyKg * bid.offeredPricePerKg).toFixed(2));
  const order = await prisma.$transaction(async (tx) => {
    await tx.buyerReverseAuction.update({ where: { id: auction.id }, data: { status: 'AWARDED' } });
    await tx.buyerReverseAuctionBid.update({ where: { id: bid.id }, data: { status: 'ACCEPTED' } });
    return tx.order.create({
      data: {
        orderNumber: `ORD-BRA-${Date.now().toString().slice(-6)}`,
        buyerId: company.id,
        farmerId: bid.farmerId,
        quantityKg: bid.offeredQtyKg,
        agreedPricePerKg: bid.offeredPricePerKg,
        totalValue,
        deliveryTerms: `Deliver by ${new Date(auction.deliveryDeadline).toLocaleDateString()}`,
        paymentTerms: 'Net 7 Days',
        deliveryAddress: auction.deliveryLocation,
        status: 'CONFIRMED',
        delivery: {
          create: {
            pickupLocation: `${bid.farmer.farmLocation}, ${bid.farmer.district}`,
            destination: auction.deliveryLocation,
            currentLat: bid.farmer.latitude,
            currentLng: bid.farmer.longitude,
            status: 'CONFIRMED',
            estimatedArrival: auction.deliveryDeadline,
          },
        },
      },
    });
  });

  res.json({ message: 'Buyer Reverse Auction awarded and Order created', order });
});

router.post('/group-procurements/:id/convert-orders', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  const gp = await prisma.groupProcurement.findUnique({
    where: { id: String(req.params.id) },
    include: { contributions: { include: { farmer: true } } },
  });
  if (!company || !gp || gp.companyId !== company.id) {
    res.status(403).json({ error: 'Unauthorized' });
    return;
  }
  if (gp.status === 'CONVERTED_TO_ORDERS') {
    res.status(400).json({ error: 'Orders already generated for this group procurement' });
    return;
  }

  const createdOrders = [];
  for (const contrib of gp.contributions) {
    const totalValue = Number((contrib.contributedQtyKg * contrib.pricePerKg).toFixed(2));
    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD-GRP-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`,
        buyerId: company.id,
        farmerId: contrib.farmerId,
        productId: contrib.productId,
        groupProcurementId: gp.id,
        quantityKg: contrib.contributedQtyKg,
        agreedPricePerKg: contrib.pricePerKg,
        totalValue,
        deliveryTerms: 'Group Pooled Dispatch',
        paymentTerms: 'Net 7 Days',
        deliveryAddress: `${company.businessLocation}, ${company.district}`,
        status: 'CONFIRMED',
        delivery: {
          create: {
            pickupLocation: `${contrib.farmer.farmLocation}, ${contrib.farmer.district}`,
            destination: `${company.businessLocation}, ${company.district}`,
            currentLat: contrib.farmer.latitude,
            currentLng: contrib.farmer.longitude,
            status: 'CONFIRMED',
            estimatedArrival: gp.deliveryDate,
          },
        },
      },
    });
    await prisma.groupContribution.update({ where: { id: contrib.id }, data: { status: 'CONFIRMED' } });
    createdOrders.push(order);
  }

  await prisma.groupProcurement.update({ where: { id: gp.id }, data: { status: 'CONVERTED_TO_ORDERS' } });
  res.json({ orders: createdOrders });
});

// --- Orders ---
router.get('/orders', authenticate, async (req: AuthRequest, res) => {
  const role = req.user!.role;
  let where: Record<string, unknown> = {};

  if (role === 'FARMER') {
    const f = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
    where = { farmerId: f?.id || 'none' };
  } else if (role === 'BUYER') {
    const c = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
    where = { buyerId: c?.id || 'none' };
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      product: { include: { images: true } },
      farmer: { include: { user: { select: { id: true, name: true, phone: true } } } },
      buyer: { include: { user: { select: { id: true, name: true, phone: true } } } },
      delivery: true,
      payments: true,
      invoices: true,
      reviews: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ orders });
});

router.patch('/orders/:id/status', authenticate, async (req: AuthRequest, res) => {
  const order = await prisma.order.findUnique({
    where: { id: String(req.params.id) },
    include: { farmer: true, buyer: true },
  });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const allowed = ['CONFIRMED', 'PREPARING', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'];
  const nextStatus = String(req.body.status || '').toUpperCase();
  if (!allowed.includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid order status' });
    return;
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: nextStatus },
  });

  if (nextStatus !== 'CANCELLED') {
    await prisma.delivery.updateMany({
      where: { orderId: order.id },
      data: { status: nextStatus },
    });
  }

  await createNotification({
    userId: order.buyer.userId,
    type: 'ORDER',
    title: `Order ${order.orderNumber} Updated`,
    message: `Status changed to ${nextStatus}.`,
    link: '/orders',
  });

  res.json({ order: updated });
});

export default router;
