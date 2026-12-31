import { Router } from 'express';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthPayload, AuthRequest, signToken } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { recordAuditLog } from '../lib/audit.js';

const router = Router();

const baseRegisterSchema = z.object({
  role: z.enum(['FARMER', 'BUYER', 'LOGISTICS', 'DRIVER']),
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(8),
  password: z.string().min(6),
  // Farmer fields
  farmName: z.string().optional(),
  farmLocation: z.string().optional(),
  district: z.string().optional(),
  state: z.string().optional(),
  farmSizeAcres: z.coerce.number().optional(),
  mainCrops: z.string().optional(),
  yearsExperience: z.coerce.number().optional(),
  // Buyer fields
  companyName: z.string().optional(),
  contactPerson: z.string().optional(),
  industry: z.string().optional(),
  businessLocation: z.string().optional(),
  procurementCategories: z.string().optional(),
  expectedMonthlyQtyKg: z.coerce.number().optional(),
  // Logistics fields
  serviceAreas: z.string().optional(),
  vehicleTypes: z.string().optional(),
  capacityKg: z.coerce.number().optional(),
  // Driver fields
  licenceNumber: z.string().optional(),
  licenceExpiry: z.string().optional(),
  profilePhotoUrl: z.string().optional(),
  vehicleNumber: z.string().optional(),
  vehicleType: z.string().optional(),
  vehicleCategory: z.string().optional(),
  insuranceNumber: z.string().optional(),
  fitnessCertNumber: z.string().optional(),
  hasColdStorage: z.union([z.boolean(), z.string()]).optional(),
  isAvailable: z.union([z.boolean(), z.string()]).optional(),
});

router.post('/register', upload.single('profilePhoto'), async (req, res) => {
  try {
    const parsed = baseRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const uploadedPhotoUrl = req.file ? `/uploads/${req.file.filename}` : data.profilePhotoUrl || null;

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: data.email.toLowerCase(),
          phone: data.phone,
          passwordHash,
          role: data.role,
          name: data.name,
          avatarUrl: uploadedPhotoUrl,
          isVerified: false,
        },
      });

      await tx.reputationRecord.create({
        data: { userId: createdUser.id, overallScore: 4.5 },
      });

      await tx.verification.create({
        data: {
          targetUserId: createdUser.id,
          userRole: data.role,
          documentType:
            data.role === 'FARMER'
              ? 'Land & Aadhaar KYC'
              : data.role === 'DRIVER'
              ? 'Driving Licence, Insurance & Fitness Certificate'
              : 'Business GST & Trade License',
          status: 'PENDING',
        },
      });

      if (data.role === 'FARMER') {
        const farmer = await tx.farmer.create({
          data: {
            userId: createdUser.id,
            farmName: data.farmName || `${data.name}'s Farm`,
            farmLocation: data.farmLocation || 'Rural Agri Zone',
            district: data.district || 'Bengaluru Rural',
            state: data.state || 'Karnataka',
            farmSizeAcres: data.farmSizeAcres || 5,
            mainCrops: data.mainCrops || 'Tomatoes, Onions',
            yearsExperience: data.yearsExperience || 3,
          },
        });

        const farm = await tx.farm.create({
          data: {
            farmerId: farmer.id,
            name: farmer.farmName,
            location: farmer.farmLocation,
            district: farmer.district,
            state: farmer.state,
            sizeAcres: farmer.farmSizeAcres,
          },
        });

        const passportCode = `AGRI-FP-${Date.now().toString().slice(-6)}`;
        const qrDataUrl = await QRCode.toDataURL(`http://localhost:5173/passport/${passportCode}`);
        await tx.farmPassport.create({
          data: {
            farmerId: farmer.id,
            farmId: farm.id,
            passportCode,
            qrCodeDataUrl: qrDataUrl,
            publicSummary: `${farmer.farmName} in ${farmer.district}, ${farmer.state} cultivating ${farmer.mainCrops}.`,
          },
        });
      } else if (data.role === 'BUYER') {
        await tx.company.create({
          data: {
            userId: createdUser.id,
            companyName: data.companyName || `${data.name} Enterprises`,
            contactPerson: data.contactPerson || data.name,
            industry: data.industry || 'Supermarket',
            businessLocation: data.businessLocation || 'Bengaluru Urban',
            district: data.district || 'Bengaluru',
            state: data.state || 'Karnataka',
            procurementCategories: data.procurementCategories || 'Vegetables, Fruits',
            expectedMonthlyQtyKg: data.expectedMonthlyQtyKg || 5000,
          },
        });
      } else if (data.role === 'LOGISTICS') {
        await tx.logisticsProvider.create({
          data: {
            userId: createdUser.id,
            companyName: data.companyName || `${data.name} Agri Logistics`,
            contactPerson: data.contactPerson || data.name,
            serviceAreas: data.serviceAreas || 'Bengaluru, Kolar, Mysuru, Tumakuru',
            vehicleTypes: data.vehicleTypes || 'Refrigerated Truck, Mini Tempo',
            capacityKg: data.capacityKg || 10000,
          },
        });
      } else if (data.role === 'DRIVER') {
        const hasCold = data.hasColdStorage === true || data.hasColdStorage === 'true';
        const avail = data.isAvailable !== false && data.isAvailable !== 'false';
        const licenceNumber = data.licenceNumber || `KA-DL-${Date.now().toString().slice(-8)}`;
        const driver = await tx.driver.create({
          data: {
            userId: createdUser.id,
            fullName: data.name,
            mobileNumber: data.phone,
            licenceNumber,
            licenceExpiry: data.licenceExpiry ? new Date(data.licenceExpiry) : new Date(Date.now() + 3 * 365 * 24 * 3600 * 1000),
            profilePhotoUrl: uploadedPhotoUrl,
            verificationStatus: 'PENDING',
            isAvailable: avail,
          },
        });

        await tx.driverVerification.create({
          data: {
            driverId: driver.id,
            licenceNumber,
            status: 'PENDING',
          },
        });

        const vehicleNumber = (data.vehicleNumber || `KA-01-DR-${Date.now().toString().slice(-4)}`).toUpperCase();
        const vehicle = await tx.vehicle.create({
          data: {
            driverId: driver.id,
            vehicleNumber,
            vehicleType: data.vehicleType || (hasCold ? 'Refrigerated Truck' : 'Mini Truck'),
            vehicleCategory: data.vehicleCategory || (hasCold ? 'REFRIGERATED' : 'MINI_TRUCK'),
            capacityKg: data.capacityKg || 2000,
            hasColdStorage: hasCold,
            driverName: data.name,
            driverPhone: data.phone,
            insuranceNumber: data.insuranceNumber || 'INS-PENDING',
            fitnessCertNumber: data.fitnessCertNumber || 'FIT-PENDING',
            status: avail ? 'AVAILABLE' : 'MAINTENANCE',
          },
        });

        await tx.vehicleDocument.createMany({
          data: [
            {
              vehicleId: vehicle.id,
              docType: 'INSURANCE',
              documentNumber: data.insuranceNumber || 'INS-PENDING',
              validUntil: new Date(Date.now() + 365 * 24 * 3600 * 1000),
              verificationStatus: 'PENDING',
            },
            {
              vehicleId: vehicle.id,
              docType: 'FITNESS',
              documentNumber: data.fitnessCertNumber || 'FIT-PENDING',
              validUntil: new Date(Date.now() + 365 * 24 * 3600 * 1000),
              verificationStatus: 'PENDING',
            },
          ],
        });
      }

      return createdUser;
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      details: { role: user.role, email: user.email },
      ipAddress: req.ip,
    });

    const token = signToken({
      userId: user.id,
      role: user.role as AuthPayload['role'],
      email: user.email,
    });

    res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, isVerified: user.isVerified },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      include: {
        farmerProfile: true,
        companyProfile: true,
        logisticsProfile: true,
        driverProfile: { include: { vehicles: true } },
        reputationRecord: true,
      },
    });

    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'Account is currently deactivated. Contact Admin.' });
      return;
    }

    const token = signToken({
      userId: user.id,
      role: user.role as AuthPayload['role'],
      email: user.email,
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    const { passwordHash: _, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authenticate, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    include: {
      farmerProfile: { include: { farms: true, farmPassport: true, certifications: true } },
      companyProfile: true,
      logisticsProfile: { include: { vehicles: true } },
      driverProfile: { include: { vehicles: { include: { documents: true } }, verifications: true } },
      reputationRecord: true,
    },
  });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const { passwordHash: _, ...safeUser } = user;
  res.json({ user: safeUser });
});

router.put('/profile', authenticate, async (req: AuthRequest, res) => {
  try {
    const { name, phone, language, farmerData, companyData, logisticsData, driverData } = req.body;
    const userId = req.user!.userId;

    await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name ? { name } : {}),
        ...(phone ? { phone } : {}),
        ...(language ? { language } : {}),
      },
    });

    if (req.user!.role === 'FARMER' && farmerData) {
      await prisma.farmer.update({
        where: { userId },
        data: {
          farmName: farmerData.farmName,
          farmLocation: farmerData.farmLocation,
          district: farmerData.district,
          state: farmerData.state,
          farmSizeAcres: farmerData.farmSizeAcres ? Number(farmerData.farmSizeAcres) : undefined,
          mainCrops: farmerData.mainCrops,
          yearsExperience: farmerData.yearsExperience ? Number(farmerData.yearsExperience) : undefined,
          bio: farmerData.bio,
        },
      });
    } else if (req.user!.role === 'BUYER' && companyData) {
      await prisma.company.update({
        where: { userId },
        data: {
          companyName: companyData.companyName,
          contactPerson: companyData.contactPerson,
          industry: companyData.industry,
          businessLocation: companyData.businessLocation,
          district: companyData.district,
          state: companyData.state,
          procurementCategories: companyData.procurementCategories,
          expectedMonthlyQtyKg: companyData.expectedMonthlyQtyKg
            ? Number(companyData.expectedMonthlyQtyKg)
            : undefined,
          gstNumber: companyData.gstNumber,
        },
      });
    } else if (req.user!.role === 'LOGISTICS' && logisticsData) {
      await prisma.logisticsProvider.update({
        where: { userId },
        data: {
          companyName: logisticsData.companyName,
          contactPerson: logisticsData.contactPerson,
          serviceAreas: logisticsData.serviceAreas,
          vehicleTypes: logisticsData.vehicleTypes,
          capacityKg: logisticsData.capacityKg ? Number(logisticsData.capacityKg) : undefined,
        },
      });
    } else if (req.user!.role === 'DRIVER' && driverData) {
      await prisma.driver.update({
        where: { userId },
        data: {
          fullName: driverData.fullName ?? name,
          mobileNumber: driverData.mobileNumber ?? phone,
          licenceNumber: driverData.licenceNumber,
          isAvailable: driverData.isAvailable !== undefined ? Boolean(driverData.isAvailable) : undefined,
        },
      });
    }

    const updated = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        farmerProfile: true,
        companyProfile: true,
        logisticsProfile: true,
        driverProfile: { include: { vehicles: { include: { documents: true } }, verifications: true } },
        reputationRecord: true,
      },
    });
    const { passwordHash: _, ...safeUser } = updated!;
    res.json({ user: safeUser });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

router.post('/forgot-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }
  res.json({
    message:
      'Demo Mode: If an account matches this email, a password reset link would be dispatched via configured SMTP in production. Use demo credentials on the login page for local testing.',
    isDemoMode: true,
  });
});

export default router;
