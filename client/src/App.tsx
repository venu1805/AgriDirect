import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth, UserRole } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import { AppLayout } from './components/Layout';
import { FloatingAssistant } from './components/FloatingAssistant';
import { LoadingSpinner } from './components/UI';

import { LandingPage } from './pages/LandingPage';
import { AboutPage, HowItWorksPage } from './pages/AboutAndHowItWorksPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { AdminDashboard, BuyerDashboard, FarmerDashboard, LogisticsDashboard } from './pages/Dashboards';
import { FarmerProductsPage, MarketplacePage, ProductDetailPage, SupplierComparisonPage } from './pages/MarketplacePages';
import { GroupProcurementPage, NegotiationsPage, OrdersPage, ProcurementRequestsPage, ReverseAuctionsPage } from './pages/TradePages';
import {
  DemandHeatmapPage,
  DemandToHarvestPage,
  FarmDigitalTwinPage,
  OpportunityEnginePage,
  PriceIntelligencePage,
  ProfitabilitySimulatorPage,
  QualityAssistantPage,
} from './pages/IntelligencePages';
import { ClimateRiskPage, ColdChainPage, LogisticsPoolingPage, LogisticsTrackingPage, SustainabilityPage, VehicleManagementPage, WasteRescuePage } from './pages/SupplyChainPages';
import { AIAssistantPage, AnalyticsPage, DisputesPage, FarmerPassportPage, MessagesPage, NotificationsPage, PaymentsPage, PublicPassportPage, PublicTracePage, QRTraceabilityManagerPage, SettingsPage } from './pages/TrustPages';
import { AdminAuditLogsPage, AdminProductsPage, AdminTransactionsPage, AdminUsersPage, AdminVerificationsPage } from './pages/AdminPages';
import { AdminLogisticsPage, BuyerTruckBookingPage, DriverDashboardPage, FarmerTruckTrackingPage } from './pages/DriverLogisticsPages';

function ProtectedShell({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: UserRole[] }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home =
      user.role === 'FARMER'
        ? '/farmer/dashboard'
        : user.role === 'BUYER'
        ? '/buyer/dashboard'
        : user.role === 'ADMIN'
        ? '/admin/dashboard'
        : user.role === 'DRIVER'
        ? '/driver/dashboard'
        : '/logistics/dashboard';
    return <Navigate to={home} replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

function HybridShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (user) return <AppLayout>{children}</AppLayout>;
  return (
    <div className="min-h-screen bg-warmwhite p-4 lg:p-8 max-w-7xl mx-auto">
      {children}
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              {/* Public Pages */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register/farmer" element={<RegisterPage role="FARMER" />} />
              <Route path="/register/buyer" element={<RegisterPage role="BUYER" />} />
              <Route path="/register/driver" element={<RegisterPage role="DRIVER" />} />
              <Route path="/register/logistics" element={<RegisterPage role="LOGISTICS" />} />
              <Route path="/passport/:code" element={<PublicPassportPage />} />
              <Route path="/trace/:token" element={<PublicTracePage />} />

              {/* Hybrid Public/Authenticated Pages */}
              <Route path="/marketplace" element={<HybridShell><MarketplacePage /></HybridShell>} />
              <Route path="/marketplace/:id" element={<HybridShell><ProductDetailPage /></HybridShell>} />
              <Route path="/demand-heatmap" element={<HybridShell><DemandHeatmapPage /></HybridShell>} />

              {/* Farmer Routes */}
              <Route path="/farmer/dashboard" element={<ProtectedShell allowedRoles={['FARMER']}><FarmerDashboard /></ProtectedShell>} />
              <Route path="/farmer/products" element={<ProtectedShell allowedRoles={['FARMER']}><FarmerProductsPage /></ProtectedShell>} />
              <Route path="/farmer/passport" element={<ProtectedShell allowedRoles={['FARMER']}><FarmerPassportPage /></ProtectedShell>} />
              <Route path="/farmer/tracking" element={<ProtectedShell allowedRoles={['FARMER']}><FarmerTruckTrackingPage /></ProtectedShell>} />
              <Route path="/digital-twin" element={<ProtectedShell allowedRoles={['FARMER']}><FarmDigitalTwinPage /></ProtectedShell>} />
              <Route path="/procurement-opportunities" element={<ProtectedShell allowedRoles={['FARMER']}><ProcurementRequestsPage /></ProtectedShell>} />
              <Route path="/profitability" element={<ProtectedShell><ProfitabilitySimulatorPage /></ProtectedShell>} />
              <Route path="/quality-assistant" element={<ProtectedShell><QualityAssistantPage /></ProtectedShell>} />

              {/* Buyer Routes */}
              <Route path="/buyer/dashboard" element={<ProtectedShell allowedRoles={['BUYER']}><BuyerDashboard /></ProtectedShell>} />
              <Route path="/buyer/truck-booking" element={<ProtectedShell allowedRoles={['BUYER']}><BuyerTruckBookingPage /></ProtectedShell>} />
              <Route path="/procurement-requests" element={<ProtectedShell><ProcurementRequestsPage /></ProtectedShell>} />
              <Route path="/supplier-comparison" element={<ProtectedShell><SupplierComparisonPage /></ProtectedShell>} />

              {/* Shared Trade & Intelligence Routes */}
              <Route path="/opportunities" element={<ProtectedShell><OpportunityEnginePage /></ProtectedShell>} />
              <Route path="/future-demand" element={<ProtectedShell><DemandToHarvestPage /></ProtectedShell>} />
              <Route path="/price-intelligence" element={<ProtectedShell><PriceIntelligencePage /></ProtectedShell>} />
              <Route path="/negotiations" element={<ProtectedShell><NegotiationsPage /></ProtectedShell>} />
              <Route path="/auctions" element={<ProtectedShell><ReverseAuctionsPage /></ProtectedShell>} />
              <Route path="/group-procurement" element={<ProtectedShell><GroupProcurementPage /></ProtectedShell>} />
              <Route path="/waste-rescue" element={<ProtectedShell><WasteRescuePage /></ProtectedShell>} />
              <Route path="/orders" element={<ProtectedShell><OrdersPage /></ProtectedShell>} />
              <Route path="/logistics" element={<ProtectedShell><LogisticsTrackingPage /></ProtectedShell>} />
              <Route path="/logistics-pooling" element={<ProtectedShell><LogisticsPoolingPage /></ProtectedShell>} />
              <Route path="/cold-chain" element={<ProtectedShell><ColdChainPage /></ProtectedShell>} />
              <Route path="/climate-intelligence" element={<ProtectedShell><ClimateRiskPage /></ProtectedShell>} />
              <Route path="/traceability" element={<ProtectedShell><QRTraceabilityManagerPage /></ProtectedShell>} />
              <Route path="/sustainability" element={<ProtectedShell><SustainabilityPage /></ProtectedShell>} />
              <Route path="/payments" element={<ProtectedShell><PaymentsPage /></ProtectedShell>} />
              <Route path="/disputes" element={<ProtectedShell><DisputesPage /></ProtectedShell>} />
              <Route path="/messages" element={<ProtectedShell><MessagesPage /></ProtectedShell>} />
              <Route path="/notifications" element={<ProtectedShell><NotificationsPage /></ProtectedShell>} />
              <Route path="/ai-assistant" element={<ProtectedShell><AIAssistantPage /></ProtectedShell>} />
              <Route path="/analytics" element={<ProtectedShell><AnalyticsPage /></ProtectedShell>} />
              <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />

              {/* Driver Portal Route */}
              <Route path="/driver/dashboard" element={<ProtectedShell allowedRoles={['DRIVER']}><DriverDashboardPage /></ProtectedShell>} />

              {/* Logistics Provider Routes */}
              <Route path="/logistics/dashboard" element={<ProtectedShell allowedRoles={['LOGISTICS']}><LogisticsDashboard /></ProtectedShell>} />
              <Route path="/logistics/vehicles" element={<ProtectedShell allowedRoles={['LOGISTICS', 'ADMIN']}><VehicleManagementPage /></ProtectedShell>} />

              {/* Admin Control Center Routes */}
              <Route path="/admin/dashboard" element={<ProtectedShell allowedRoles={['ADMIN']}><AdminDashboard /></ProtectedShell>} />
              <Route path="/admin/logistics" element={<ProtectedShell allowedRoles={['ADMIN']}><AdminLogisticsPage /></ProtectedShell>} />
              <Route path="/admin/users" element={<ProtectedShell allowedRoles={['ADMIN']}><AdminUsersPage /></ProtectedShell>} />
              <Route path="/admin/verifications" element={<ProtectedShell allowedRoles={['ADMIN']}><AdminVerificationsPage /></ProtectedShell>} />
              <Route path="/admin/products" element={<ProtectedShell allowedRoles={['ADMIN']}><AdminProductsPage /></ProtectedShell>} />
              <Route path="/admin/transactions" element={<ProtectedShell allowedRoles={['ADMIN']}><AdminTransactionsPage /></ProtectedShell>} />
              <Route path="/admin/audit-logs" element={<ProtectedShell allowedRoles={['ADMIN']}><AdminAuditLogsPage /></ProtectedShell>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <FloatingAssistant />
          </ToastProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
