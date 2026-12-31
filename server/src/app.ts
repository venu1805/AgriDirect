import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import authRoutes from './routes/auth.js';
import marketplaceRoutes from './routes/marketplace.js';
import tradeRoutes from './routes/trade.js';
import intelligenceRoutes from './routes/intelligence.js';
import supplyChainRoutes from './routes/supplyChain.js';
import trustRoutes from './routes/trust.js';
import adminRoutes from './routes/admin.js';
import driverLogisticsRoutes from './routes/driverLogistics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5000'],
      credentials: true,
    })
  );

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(UPLOAD_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'AgriDirect API',
      demoMode: env.demoMode,
      aiProvider: env.aiProvider,
      weatherProvider: env.weatherProvider,
      paymentProvider: env.paymentProvider,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/marketplace', marketplaceRoutes);
  app.use('/api/trade', tradeRoutes);
  app.use('/api/intelligence', intelligenceRoutes);
  app.use('/api/supply-chain', supplyChainRoutes);
  app.use('/api/trust', trustRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/driver-logistics', driverLogisticsRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Serve built React app on port 5000 as well, preventing "Cannot GET /" if user opens localhost:5000 directly
  if (fs.existsSync(path.join(CLIENT_DIST_DIR, 'index.html'))) {
    app.use(express.static(CLIENT_DIST_DIR));
    app.get(/^(?!\/api|\/uploads|\/socket\.io).*/, (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        message: 'AgriDirect API is running. Open the frontend at http://localhost:5173',
        health: '/api/health',
      });
    });
  }

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled API Error:', err.message);
    res.status(400).json({ error: err.message || 'Request failed' });
  });

  return app;
}
