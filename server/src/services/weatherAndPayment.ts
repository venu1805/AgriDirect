import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export async function getWeatherIntelligence(district?: string) {
  if (env.weatherProvider === 'openweather' && env.weatherApiKey && district) {
    try {
      const res = await fetch(
        `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(district)},IN&units=metric&appid=${env.weatherApiKey}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          list?: Array<{ dt_txt: string; main: { temp: number; humidity: number }; weather: Array<{ main: string; description: string }> }>;
        };
        if (data.list && data.list.length > 0) {
          return {
            provider: 'openweather',
            isForecast: true,
            note: 'Live forecast from OpenWeather API (forecasts are probabilistic predictions, not confirmed observations).',
            forecastSlots: data.list.slice(0, 6).map((slot) => ({
              time: slot.dt_txt,
              tempC: slot.main.temp,
              humidityPct: slot.main.humidity,
              condition: slot.weather[0]?.main || 'Clear',
              description: slot.weather[0]?.description || '',
            })),
            alerts: await prisma.weatherAlert.findMany({
              where: district ? { district: { contains: district } } : undefined,
              orderBy: { forecastDate: 'asc' },
            }),
          };
        }
      }
    } catch {
      // fallback to demo
    }
  }

  const alerts = await prisma.weatherAlert.findMany({
    where: district ? { district: { contains: district } } : undefined,
    orderBy: { forecastDate: 'asc' },
  });

  return {
    provider: 'demo',
    isForecast: true,
    note: 'Demo Mode Weather Intelligence: Displays illustrative forecast scenarios alongside harvest & cold-chain precautions. Forecasts are not live meteorological observations.',
    alerts,
  };
}

export async function createMockPaymentAndInvoice(params: {
  orderId: string;
  payerId: string;
  payeeId: string;
  amount: number;
  method?: string;
}) {
  const txRef = `DEMO-TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const invNum = `INV-AGRI-${Date.now().toString().slice(-6)}`;

  const payment = await prisma.payment.create({
    data: {
      orderId: params.orderId,
      payerId: params.payerId,
      payeeId: params.payeeId,
      amount: params.amount,
      method: params.method || 'DEMO_UPI_ESCROW',
      providerAdapter: env.paymentProvider,
      transactionRef: txRef,
      status: 'COMPLETED',
      isDemoMode: true,
      paidAt: new Date(),
    },
  });

  const invoice = await prisma.invoice.create({
    data: {
      orderId: params.orderId,
      paymentId: payment.id,
      invoiceNumber: invNum,
      subtotal: params.amount,
      platformFee: 0,
      transportFee: 0,
      totalAmount: params.amount,
      dueDate: new Date(),
      status: 'PAID',
    },
  });

  return { payment, invoice };
}
