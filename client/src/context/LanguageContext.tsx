import React, { createContext, useContext, useState } from 'react';

export type AppLang = 'en' | 'kn';

const DICT: Record<string, { en: string; kn: string }> = {
  tagline: {
    en: 'Grow Smarter. Trade Direct. Waste Less. Earn Better.',
    kn: 'ಬುದ್ಧಿವಂತಿಕೆಯಿಂದ ಬೆಳೆಯಿರಿ. ನೇರವಾಗಿ ಮಾರಾಟ ಮಾಡಿ. ವ್ಯರ್ಥ ಕಡಿಮೆ ಮಾಡಿ. ಉತ್ತಮ ಆದಾಯ ಗಳಿಸಿ.',
  },
  marketplace: { en: 'Marketplace', kn: 'ಮಾರುಕಟ್ಟೆ' },
  farmerDashboard: { en: 'Farmer Dashboard', kn: 'ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' },
  buyerDashboard: { en: 'Buyer Dashboard', kn: 'ಖರೀದಿದಾರರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' },
  adminDashboard: { en: 'Admin Control Center', kn: 'ನಿರ್ವಾಹಕ ಕೇಂದ್ರ' },
  logisticsDashboard: { en: 'Logistics Dashboard', kn: 'ಸಾಗಾಣಿಕೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' },
  driverDashboard: { en: 'Driver Dashboard', kn: 'ಚಾಲಕರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' },
  truckBooking: { en: 'Book Transport Truck', kn: 'ಟ್ರಕ್ ಬುಕಿಂಗ್' },
  truckTracking: { en: 'Truck Tracking', kn: 'ಟ್ರಕ್ ಟ್ರ್ಯಾಕಿಂಗ್' },
  adminLogistics: { en: 'Smart Logistics Control', kn: 'ಸ್ಮಾರ್ಟ್ ಸಾಗಾಣಿಕೆ ನಿಯಂತ್ರಣ' },
  productManagement: { en: 'My Produce & Stock', kn: 'ನನ್ನ ಬೆಳೆ ಮತ್ತು ದಾಸ್ತಾನು' },
  buyerOpportunities: { en: 'Buyer Opportunities', kn: 'ಖರೀದಿದಾರರ ಅವಕಾಶಗಳು' },
  farmPassport: { en: 'Farm Passport & QR', kn: 'ಕೃಷಿ ಪಾಸ್‌ಪೋರ್ಟ್ ಮತ್ತು QR' },
  farmDigitalTwin: { en: 'Farm Digital Twin', kn: 'ಕೃಷಿ ಡಿಜಿಟಲ್ ಅವಳಿ' },
  smartOpportunities: { en: 'Smart Opportunities', kn: 'ಸ್ಮಾರ್ಟ್ ಅವಕಾಶಗಳು' },
  demandToHarvest: { en: 'Demand-to-Harvest', kn: 'ಬೇಡಿಕೆ-ಕೊಯ್ಲು ಯೋಜನೆ' },
  profitabilitySimulator: { en: 'Profitability Simulator', kn: 'ಲಾಭದಾಯಕತೆ ಸಿಮ್ಯುಲೇಟರ್' },
  agriGradeAI: { en: 'AgriGrade AI Quality', kn: 'AgriGrade AI ಗುಣಮಟ್ಟ' },
  priceIntelligence: { en: 'Price Intelligence', kn: 'ಬೆಲೆ ಮಾಹಿತಿ' },
  demandHeatmap: { en: 'Demand Heatmap', kn: 'ಬೇಡಿಕೆ ನಕ್ಷೆ' },
  negotiations: { en: 'Negotiations', kn: 'ದರ ಮಾತುಕತೆ' },
  reverseAuctions: { en: 'Reverse Auctions', kn: 'ರಿವರ್ಸ್ ಹರಾಜು' },
  groupProcurement: { en: 'Group Procurement', kn: 'ಗುಂಪು ಖರೀದಿ' },
  wasteRescue: { en: 'Waste Rescue Network', kn: 'ಹೆಚ್ಚುವರಿ ಬೆಳೆ ರಕ್ಷಣೆ' },
  orders: { en: 'Orders', kn: 'ಆರ್ಡರ್‌ಗಳು' },
  logisticsPooling: { en: 'Logistics & Pooling', kn: 'ಸಾಗಾಣಿಕೆ ಮತ್ತು ಹಂಚಿಕೆ' },
  payments: { en: 'Payments & Finance', kn: 'ಪಾವತಿ ಮತ್ತು ಹಣಕಾಸು' },
  analytics: { en: 'Analytics', kn: 'ವಿಶ್ಲೇಷಣೆ' },
  greenImpact: { en: 'Green Impact Score', kn: 'ಹಸಿರು ಪರಿಣಾಮ ಸ್ಕೋರ್' },
  climateRisk: { en: 'Climate Risk Intel', kn: 'ಹವಾಮಾನ ಎಚ್ಚರಿಕೆ' },
  coldChain: { en: 'Cold-Chain Monitor', kn: 'ಶೀತಲ ಸರಪಳಿ' },
  qrTraceability: { en: 'QR Traceability', kn: 'QR ಟ್ರೇಸಿಂಗ್' },
  aiAssistant: { en: 'AI Assistant (EN/KN)', kn: 'AI ಸಹಾಯಕ (EN/KN)' },
  messages: { en: 'Messages', kn: 'ಸಂದೇಶಗಳು' },
  notifications: { en: 'Notifications', kn: 'ಸೂಚನೆಗಳು' },
  disputes: { en: 'Dispute Center', kn: 'ವಿವಾದ ಪರಿಹಾರ' },
  settings: { en: 'Profile & Settings', kn: 'ಪ್ರೊಫೈಲ್ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್' },
  whatShouldIDoToday: {
    en: 'What Should I Do Today?',
    kn: 'ಇಂದು ನಾನು ಏನು ಮಾಡಬೇಕು?',
  },
  whatShouldIDoSub: {
    en: 'Personalized daily guidance derived directly from your listings, buyer demand, quality checks, and weather advisories.',
    kn: 'ನಿಮ್ಮ ಬೆಳೆ ಪಟ್ಟಿ, ಖರೀದಿದಾರರ ಬೇಡಿಕೆ, ಗುಣಮಟ್ಟದ ವರದಿ ಮತ್ತು ಹವಾಮಾನ ಸಲಹೆಗಳ ಆಧಾರಿತ ದೈನಂದಿನ ಮಾರ್ಗದರ್ಶನ.',
  },
  productsListed: { en: 'Products Listed', kn: 'ಪಟ್ಟಿ ಮಾಡಿದ ಬೆಳೆಗಳು' },
  availableStock: { en: 'Available Inventory', kn: 'ಲಭ್ಯವಿರುವ ದಾಸ್ತಾನು' },
  activeOffers: { en: 'Active Offers', kn: 'ಸಕ್ರಿಯ ಆಫರ್‌ಗಳು' },
  activeOrders: { en: 'Active Orders', kn: 'ಸಕ್ರಿಯ ಆರ್ಡರ್‌ಗಳು' },
  estimatedRevenue: { en: 'Estimated Revenue', kn: 'ಅಂದಾಜು ಆದಾಯ' },
  pendingPayments: { en: 'Pending Payments', kn: 'ಬಾಕಿ ಪಾವತಿಗಳು' },
  upcomingHarvests: { en: 'Upcoming Harvests', kn: 'ಮುಂಬರುವ ಕೊಯ್ಲು' },
  buyerMatchCount: { en: 'Buyer Opportunities', kn: 'ಖರೀದಿದಾರರ ಅವಕಾಶಗಳು' },
  exploreMarketplace: { en: 'Explore Marketplace', kn: 'ಮಾರುಕಟ್ಟೆ ನೋಡಿ' },
  imFarmer: { en: "I'm a Farmer", kn: 'ನಾನು ರೈತ' },
  imBuyer: { en: "I'm a Buyer", kn: 'ನಾನು ಖರೀದಿದಾರ' },
  signIn: { en: 'Sign In', kn: 'ಲಾಗಿನ್' },
  getStarted: { en: 'Get Started', kn: 'ಪ್ರಾರಂಭಿಸಿ' },
  howItWorks: { en: 'How It Works', kn: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ' },
  about: { en: 'About', kn: 'ನಮ್ಮ ಬಗ್ಗೆ' },
};

interface LanguageContextValue {
  lang: AppLang;
  setLang: (l: AppLang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(() => {
    const saved = localStorage.getItem('agridirect_lang');
    return saved === 'kn' ? 'kn' : 'en';
  });

  const setLang = (l: AppLang) => {
    localStorage.setItem('agridirect_lang', l);
    setLangState(l);
  };

  const t = (key: string): string => {
    return DICT[key]?.[lang] || DICT[key]?.en || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
