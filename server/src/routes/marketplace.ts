import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorize, AuthRequest } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { createNotification, recordAuditLog } from '../lib/audit.js';
import { fromKg, haversineKm, pricePerUnitFromKg, toKg, WeightUnit } from '../utils/units.js';

const router = Router();

router.get('/products', async (req, res) => {
  try {
    const {
      search,
      category,
      district,
      qualityGrade,
      minPrice,
      maxPrice,
      isOrganic,
      verifiedOnly,
      deliveryAvailable,
      unit = 'kg',
      farmerId,
    } = req.query;

    const where: Record<string, unknown> = {
      isActive: true,
      moderationStatus: 'APPROVED',
    };

    if (category && category !== 'ALL') where.category = String(category);
    if (district && district !== 'ALL') where.district = { contains: String(district) };
    if (qualityGrade && qualityGrade !== 'ALL') where.qualityGrade = String(qualityGrade);
    if (isOrganic === 'true') where.isOrganic = true;
    if (deliveryAvailable === 'true') where.deliveryAvailable = true;
    if (farmerId) where.farmerId = String(farmerId);

    if (minPrice || maxPrice) {
      where.askingPricePerKg = {
        ...(minPrice ? { gte: Number(minPrice) } : {}),
        ...(maxPrice ? { lte: Number(maxPrice) } : {}),
      };
    }

    if (search) {
      const q = String(search);
      where.OR = [
        { name: { contains: q } },
        { variety: { contains: q } },
        { district: { contains: q } },
        { description: { contains: q } },
      ];
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        images: true,
        farmer: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                isVerified: true,
                reputationRecord: true,
              },
            },
            certifications: true,
          },
        },
        batches: { take: 2, orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const filtered =
      verifiedOnly === 'true'
        ? products.filter((p) => p.farmer.verificationStatus === 'VERIFIED' || p.farmer.user.isVerified)
        : products;

    const targetUnit = (['kg', 'quintal', 'tonne'].includes(String(unit)) ? String(unit) : 'kg') as WeightUnit;

    const formatted = filtered.map((p) => ({
      ...p,
      displayUnit: targetUnit,
      displayQuantity: fromKg(p.availableQtyKg, targetUnit),
      displayAskingPrice: pricePerUnitFromKg(p.askingPricePerKg, targetUnit),
      displayReferencePrice: pricePerUnitFromKg(p.referencePricePerKg, targetUnit),
    }));

    res.json({ products: formatted });
  } catch (err) {
    console.error('List products error:', err);
    res.status(500).json({ error: 'Failed to load products' });
  }
});

router.get('/my-products', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  if (!farmer) {
    res.status(404).json({ error: 'Farmer profile not found' });
    return;
  }
  const products = await prisma.product.findMany({
    where: { farmerId: farmer.id },
    include: { images: true, batches: true, qualityAssessments: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ products });
});

router.get('/products/:id', async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: {
      images: true,
      batches: { include: { qrTraceability: true } },
      qualityAssessments: true,
      farmer: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              isVerified: true,
              reputationRecord: true,
              reviewsReceived: { take: 5, orderBy: { createdAt: 'desc' }, include: { reviewer: { select: { name: true, role: true } } } },
            },
          },
          certifications: true,
          farmPassport: true,
        },
      },
    },
  });

  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  res.json({ product });
});

const productCreateSchema = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
  variety: z.string().min(1),
  description: z.string().min(5),
  quantity: z.coerce.number().positive(),
  unit: z.enum(['kg', 'quintal', 'tonne']).default('kg'),
  askingPricePerKg: z.coerce.number().positive(),
  minOrderQtyKg: z.coerce.number().positive().default(50),
  qualityGrade: z.string().default('Grade A'),
  harvestDate: z.string(),
  isOrganic: z.boolean().default(false),
  deliveryAvailable: z.boolean().default(true),
  imageUrl: z.string().optional(),
});

router.post('/products', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  try {
    const parsed = productCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product details', details: parsed.error.flatten() });
      return;
    }

    const farmer = await prisma.farmer.findUnique({
      where: { userId: req.user!.userId },
      include: { farms: true },
    });
    if (!farmer) {
      res.status(404).json({ error: 'Farmer profile not found' });
      return;
    }

    const d = parsed.data;
    const qtyKg = toKg(d.quantity, d.unit);

    const marketRef = await prisma.marketPrice.findFirst({
      where: { productName: { contains: d.name.split(' ')[0] } },
    });

    const defaultImg =
      d.imageUrl ||
      'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=900&q=80';

    const product = await prisma.product.create({
      data: {
        farmerId: farmer.id,
        farmId: farmer.farms[0]?.id ?? null,
        name: d.name,
        category: d.category,
        variety: d.variety,
        description: d.description,
        availableQtyKg: qtyKg,
        unit: d.unit,
        askingPricePerKg: d.askingPricePerKg,
        referencePricePerKg: marketRef?.modalPricePerKg || d.askingPricePerKg * 0.95,
        minOrderQtyKg: d.minOrderQtyKg,
        qualityGrade: d.qualityGrade,
        harvestDate: new Date(d.harvestDate),
        isOrganic: d.isOrganic,
        deliveryAvailable: d.deliveryAvailable,
        pickupLocation: farmer.farmLocation,
        district: farmer.district,
        state: farmer.state,
        latitude: farmer.latitude,
        longitude: farmer.longitude,
        isDemoData: false,
        images: {
          create: {
            url: defaultImg,
            caption: `${d.name} (${d.variety})`,
            isPrimary: true,
          },
        },
      },
      include: { images: true },
    });

    // Auto-create initial ProductBatch + QR traceability token
    const batchCode = `BATCH-${Date.now().toString().slice(-6)}`;
    const qrToken = `qr-${product.id.slice(-6)}-${Date.now().toString(36)}`;
    const qrDataUrl = await QRCode.toDataURL(`http://localhost:5173/trace/${qrToken}`);

    const batch = await prisma.productBatch.create({
      data: {
        productId: product.id,
        farmerId: farmer.id,
        batchCode,
        quantityKg: qtyKg,
        harvestDate: new Date(d.harvestDate),
        storageLocation: farmer.farmLocation,
        qrCodeDataUrl: qrDataUrl,
        qrTraceability: {
          create: {
            qrToken,
            publicPayloadJson: JSON.stringify({
              batchCode,
              productName: product.name,
              variety: product.variety,
              farmName: farmer.farmName,
              district: farmer.district,
              state: farmer.state,
              harvestDate: product.harvestDate,
              qualityGrade: product.qualityGrade,
              isOrganic: product.isOrganic,
              verificationStatus: farmer.verificationStatus,
            }),
          },
        },
      },
    });

    await recordAuditLog({
      actorId: req.user!.userId,
      action: 'PRODUCT_CREATED',
      entityType: 'Product',
      entityId: product.id,
    });

    res.status(201).json({ product, batch });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

router.put('/products/:id', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  if (!farmer || existing.farmerId !== farmer.id) {
    res.status(403).json({ error: 'Ownership check failed: cannot edit another farmer product' });
    return;
  }

  const { name, variety, description, availableQtyKg, askingPricePerKg, qualityGrade, isActive, deliveryAvailable } =
    req.body;

  const updated = await prisma.product.update({
    where: { id: existing.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(variety !== undefined ? { variety } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(availableQtyKg !== undefined ? { availableQtyKg: Number(availableQtyKg) } : {}),
      ...(askingPricePerKg !== undefined ? { askingPricePerKg: Number(askingPricePerKg) } : {}),
      ...(qualityGrade !== undefined ? { qualityGrade } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      ...(deliveryAvailable !== undefined ? { deliveryAvailable: Boolean(deliveryAvailable) } : {}),
    },
    include: { images: true },
  });

  res.json({ product: updated });
});

router.delete('/products/:id', authenticate, authorize('FARMER'), async (req: AuthRequest, res) => {
  const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
  const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  if (!farmer || existing.farmerId !== farmer.id) {
    res.status(403).json({ error: 'Ownership check failed: cannot delete another farmer product' });
    return;
  }
  await prisma.product.update({ where: { id: existing.id }, data: { isActive: false } });
  res.json({ message: 'Product listing archived' });
});

router.post(
  '/products/:id/upload-image',
  authenticate,
  authorize('FARMER'),
  upload.single('image'),
  async (req: AuthRequest, res) => {
    const farmer = await prisma.farmer.findUnique({ where: { userId: req.user!.userId } });
    const product = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
    if (!product || !farmer || product.farmerId !== farmer.id) {
      res.status(403).json({ error: 'Unauthorized product image upload' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Image file is required' });
      return;
    }

    const url = `/uploads/${req.file.filename}`;
    const image = await prisma.productImage.create({
      data: { productId: product.id, url, isPrimary: false, caption: req.body.caption || product.name },
    });
    res.status(201).json({ image });
  }
);

router.post('/products/:id/sample-request', authenticate, authorize('BUYER'), async (req: AuthRequest, res) => {
  const product = await prisma.product.findUnique({
    where: { id: String(req.params.id) },
    include: { farmer: true },
  });
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  const company = await prisma.company.findUnique({ where: { userId: req.user!.userId } });
  if (!company) {
    res.status(404).json({ error: 'Buyer company profile not found' });
    return;
  }

  await prisma.message.create({
    data: {
      senderId: req.user!.userId,
      receiverId: product.farmer.userId,
      content: `Sample Request from ${company.companyName}: Requesting a ${req.body.sampleQtyKg || 5} kg quality sample of ${product.name} (${product.variety}). Notes: ${req.body.notes || 'Standard B2B evaluation.'}`,
    },
  });

  await createNotification({
    userId: product.farmer.userId,
    type: 'INQUIRY',
    title: 'New Sample Request',
    message: `${company.companyName} requested a quality sample of ${product.name}.`,
    link: '/messages',
  });

  res.status(201).json({ message: 'Sample request sent to farmer' });
});

router.get('/suppliers/compare', async (req, res) => {
  const productFilter = String(req.query.product || '');
  const buyerLat = Number(req.query.lat || 12.9716);
  const buyerLng = Number(req.query.lng || 77.5946);

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      moderationStatus: 'APPROVED',
      ...(productFilter ? { name: { contains: productFilter } } : {}),
    },
    include: {
      farmer: {
        include: {
          user: { select: { id: true, name: true, isVerified: true, reputationRecord: true } },
          certifications: true,
        },
      },
    },
    take: 20,
  });

  const comparison = products.map((p) => ({
    productId: p.id,
    productName: p.name,
    variety: p.variety,
    qualityGrade: p.qualityGrade,
    askingPricePerKg: p.askingPricePerKg,
    availableQtyKg: p.availableQtyKg,
    isOrganic: p.isOrganic,
    deliveryAvailable: p.deliveryAvailable,
    distanceKm: haversineKm(buyerLat, buyerLng, p.latitude, p.longitude),
    farmer: {
      id: p.farmer.id,
      userId: p.farmer.userId,
      farmName: p.farmer.farmName,
      district: p.farmer.district,
      state: p.farmer.state,
      verificationStatus: p.farmer.verificationStatus,
      certifications: p.farmer.certifications.map((c) => c.name),
      reputation: p.farmer.user.reputationRecord,
    },
  }));

  res.json({ comparison });
});

router.get('/stats', async (_req, res) => {
  const [verifiedFarmers, activeBuyers, activeProducts, completedOrders, rescuedAgg] = await Promise.all([
    prisma.farmer.count({ where: { verificationStatus: 'VERIFIED' } }),
    prisma.company.count(),
    prisma.product.count({ where: { isActive: true, moderationStatus: 'APPROVED' } }),
    prisma.order.count({ where: { status: { not: 'CANCELLED' } } }),
    prisma.sustainabilityRecord.aggregate({ _sum: { wasteRescuedKg: true } }),
  ]);

  res.json({
    stats: {
      verifiedFarmers,
      activeBuyers,
      activeProducts,
      completedOrders,
      rescuedProduceKg: rescuedAgg._sum.wasteRescuedKg || 0,
    },
    source: 'Live SQLite database records',
  });
});

export default router;
