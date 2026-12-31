import dotenv from 'dotenv';
dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'agridirect_local_dev_jwt_secret_change_in_production_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  demoMode: process.env.DEMO_MODE !== 'false',
  aiProvider: process.env.AI_PROVIDER || 'fallback',
  aiApiKey: process.env.AI_API_KEY || '',
  aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
  visionProvider: process.env.VISION_PROVIDER || 'fallback',
  visionApiKey: process.env.VISION_API_KEY || '',
  weatherProvider: process.env.WEATHER_PROVIDER || 'demo',
  weatherApiKey: process.env.WEATHER_API_KEY || '',
  paymentProvider: process.env.PAYMENT_PROVIDER || 'mock',
};
