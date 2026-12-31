import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sprout,
  LayoutDashboard,
  Store,
  Handshake,
  Gavel,
  TrendingUp,
  Map as MapIcon,
  Calculator,
  Sparkles,
  Recycle,
  ThermometerSnowflake,
  Truck,
  CloudRain,
  QrCode,
  ShieldCheck,
  Users,
  Wallet,
  BarChart3,
  MessageSquare,
  Bell,
  AlertOctagon,
  Leaf,
  Settings,
  LogOut,
  Menu,
  X,
  Bot,
  Camera,
  CalendarClock,
  FileBadge,
  ClipboardList,
  Cpu,
  Languages,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch } from '../lib/api';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ notifications: Array<{ isRead: boolean }> }>('/trust/notifications')
      .then((d) => setUnreadCount(d.notifications.filter((n) => !n.isRead).length))
      .catch(() => {});
  }, [user, location.pathname]);

  const navGroups: Array<{ heading: string; items: NavItem[] }> = [];

  if (user?.role === 'FARMER') {
    navGroups.push(
      {
        heading: lang === 'kn' ? 'ರೈತ ಕಾರ್ಯಕ್ಷೇತ್ರ' : 'Farmer Workspace',
        items: [
          { label: t('farmerDashboard'), to: '/farmer/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
          { label: t('productManagement'), to: '/farmer/products', icon: <Sprout className="h-4 w-4" /> },
          { label: t('marketplace'), to: '/marketplace', icon: <Store className="h-4 w-4" /> },
          { label: t('buyerOpportunities'), to: '/procurement-opportunities', icon: <ClipboardList className="h-4 w-4" /> },
          { label: t('farmPassport'), to: '/farmer/passport', icon: <FileBadge className="h-4 w-4" /> },
        ],
      },
      {
        heading: lang === 'kn' ? 'AI ಮತ್ತು ಕೃಷಿ ಯೋಜನೆ' : 'AI & Planning',
        items: [
          { label: t('farmDigitalTwin'), to: '/digital-twin', icon: <Cpu className="h-4 w-4" /> },
          { label: t('smartOpportunities'), to: '/opportunities', icon: <Sparkles className="h-4 w-4" /> },
          { label: t('demandToHarvest'), to: '/future-demand', icon: <CalendarClock className="h-4 w-4" /> },
          { label: t('profitabilitySimulator'), to: '/profitability', icon: <Calculator className="h-4 w-4" /> },
          { label: t('agriGradeAI'), to: '/quality-assistant', icon: <Camera className="h-4 w-4" /> },
          { label: t('priceIntelligence'), to: '/price-intelligence', icon: <TrendingUp className="h-4 w-4" /> },
          { label: t('demandHeatmap'), to: '/demand-heatmap', icon: <MapIcon className="h-4 w-4" /> },
        ],
      },
      {
        heading: lang === 'kn' ? 'ವ್ಯಾಪಾರ ಮತ್ತು ಪೂರೈಕೆ' : 'Trade & Supply Chain',
        items: [
          { label: t('negotiations'), to: '/negotiations', icon: <Handshake className="h-4 w-4" /> },
          { label: t('reverseAuctions'), to: '/auctions', icon: <Gavel className="h-4 w-4" /> },
          { label: t('groupProcurement'), to: '/group-procurement', icon: <Users className="h-4 w-4" /> },
          { label: t('wasteRescue'), to: '/waste-rescue', icon: <Recycle className="h-4 w-4" /> },
          { label: t('orders'), to: '/orders', icon: <ClipboardList className="h-4 w-4" /> },
          { label: t('truckTracking'), to: '/farmer/tracking', icon: <Truck className="h-4 w-4" /> },
          { label: t('logisticsPooling'), to: '/logistics', icon: <MapIcon className="h-4 w-4" /> },
          { label: t('payments'), to: '/payments', icon: <Wallet className="h-4 w-4" /> },
          { label: t('analytics'), to: '/analytics', icon: <BarChart3 className="h-4 w-4" /> },
        ],
      }
    );
  } else if (user?.role === 'BUYER') {
    navGroups.push(
      {
        heading: 'Procurement Hub',
        items: [
          { label: t('buyerDashboard'), to: '/buyer/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
          { label: t('marketplace'), to: '/marketplace', icon: <Store className="h-4 w-4" /> },
          { label: 'Procurement Requests', to: '/procurement-requests', icon: <ClipboardList className="h-4 w-4" /> },
          { label: 'Supplier Comparison', to: '/supplier-comparison', icon: <Users className="h-4 w-4" /> },
          { label: t('smartOpportunities'), to: '/opportunities', icon: <Sparkles className="h-4 w-4" /> },
          { label: t('demandToHarvest'), to: '/future-demand', icon: <CalendarClock className="h-4 w-4" /> },
          { label: t('agriGradeAI'), to: '/quality-assistant', icon: <Camera className="h-4 w-4" /> },
        ],
      },
      {
        heading: 'Trading & Execution',
        items: [
          { label: t('negotiations'), to: '/negotiations', icon: <Handshake className="h-4 w-4" /> },
          { label: t('reverseAuctions'), to: '/auctions', icon: <Gavel className="h-4 w-4" /> },
          { label: t('groupProcurement'), to: '/group-procurement', icon: <Users className="h-4 w-4" /> },
          { label: t('wasteRescue'), to: '/waste-rescue', icon: <Recycle className="h-4 w-4" /> },
          { label: t('orders'), to: '/orders', icon: <ClipboardList className="h-4 w-4" /> },
          { label: t('truckBooking'), to: '/buyer/truck-booking', icon: <Truck className="h-4 w-4" /> },
          { label: t('payments'), to: '/payments', icon: <Wallet className="h-4 w-4" /> },
          { label: t('analytics'), to: '/analytics', icon: <BarChart3 className="h-4 w-4" /> },
        ],
      },
      {
        heading: 'Market Intelligence',
        items: [
          { label: t('priceIntelligence'), to: '/price-intelligence', icon: <TrendingUp className="h-4 w-4" /> },
          { label: t('demandHeatmap'), to: '/demand-heatmap', icon: <MapIcon className="h-4 w-4" /> },
        ],
      }
    );
  } else if (user?.role === 'ADMIN') {
    navGroups.push({
      heading: 'Admin Control Center',
      items: [
        { label: t('adminDashboard'), to: '/admin/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: t('adminLogistics'), to: '/admin/logistics', icon: <Truck className="h-4 w-4" /> },
        { label: 'User Management', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
        { label: 'Verifications', to: '/admin/verifications', icon: <ShieldCheck className="h-4 w-4" /> },
        { label: 'Product Moderation', to: '/admin/products', icon: <Store className="h-4 w-4" /> },
        { label: 'Transactions', to: '/admin/transactions', icon: <Wallet className="h-4 w-4" /> },
        { label: t('disputes'), to: '/disputes', icon: <AlertOctagon className="h-4 w-4" /> },
        { label: 'Audit Logs', to: '/admin/audit-logs', icon: <ClipboardList className="h-4 w-4" /> },
      ],
    });
  } else if (user?.role === 'DRIVER') {
    navGroups.push({
      heading: lang === 'kn' ? 'ಚಾಲಕ ಕಾರ್ಯಾಚರಣೆ' : 'Driver Portal',
      items: [
        { label: t('driverDashboard'), to: '/driver/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'Booking Requests & Trips', to: '/driver/dashboard?tab=trips', icon: <Truck className="h-4 w-4" /> },
        { label: 'Vehicle & Documents', to: '/driver/dashboard?tab=vehicle', icon: <ShieldCheck className="h-4 w-4" /> },
        { label: 'Earnings & Payouts', to: '/driver/dashboard?tab=earnings', icon: <Wallet className="h-4 w-4" /> },
        { label: 'Safety & Support', to: '/driver/dashboard?tab=safety', icon: <AlertOctagon className="h-4 w-4" /> },
      ],
    });
  } else if (user?.role === 'LOGISTICS') {
    navGroups.push({
      heading: 'Logistics Operations',
      items: [
        { label: t('logisticsDashboard'), to: '/logistics/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'Shipment & Tracking', to: '/logistics', icon: <Truck className="h-4 w-4" /> },
        { label: 'Smart Pooling Routes', to: '/logistics-pooling', icon: <MapIcon className="h-4 w-4" /> },
        { label: 'Vehicle Management', to: '/logistics/vehicles', icon: <Truck className="h-4 w-4" /> },
        { label: t('coldChain'), to: '/cold-chain', icon: <ThermometerSnowflake className="h-4 w-4" /> },
      ],
    });
  }

  navGroups.push({
    heading: lang === 'kn' ? 'ಪರಿಸರ ಮತ್ತು ಬೆಂಬಲ' : 'Ecosystem & Shared',
    items: [
      { label: t('aiAssistant'), to: '/ai-assistant', icon: <Bot className="h-4 w-4" /> },
      { label: t('coldChain'), to: '/cold-chain', icon: <ThermometerSnowflake className="h-4 w-4" /> },
      { label: 'Logistics Pooling', to: '/logistics-pooling', icon: <Truck className="h-4 w-4" /> },
      { label: t('climateRisk'), to: '/climate-intelligence', icon: <CloudRain className="h-4 w-4" /> },
      { label: t('qrTraceability'), to: '/traceability', icon: <QrCode className="h-4 w-4" /> },
      { label: t('greenImpact'), to: '/sustainability', icon: <Leaf className="h-4 w-4" /> },
      { label: t('messages'), to: '/messages', icon: <MessageSquare className="h-4 w-4" /> },
      { label: t('notifications'), to: '/notifications', icon: <Bell className="h-4 w-4" /> },
      { label: t('disputes'), to: '/disputes', icon: <AlertOctagon className="h-4 w-4" /> },
      { label: t('settings'), to: '/settings', icon: <Settings className="h-4 w-4" /> },
    ],
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-warmwhite">
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-forest text-white flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-leaf-light/20 border border-emerald-400/30 flex items-center justify-center">
              <Sprout className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <p className="text-base font-extrabold tracking-tight">AgriDirect</p>
              <p className="text-[10px] text-emerald-200/80 uppercase tracking-wider">Agri-Intelligence B2B</p>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-emerald-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.heading}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-200/60">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to + item.label}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                        active ? 'bg-leaf text-white shadow-sm' : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-white/10">
          <div className="rounded-xl bg-white/10 p-3 mb-2">
            <p className="text-xs font-semibold truncate">{user?.name}</p>
            <p className="text-[11px] text-emerald-200">
              {user?.role} • {user?.isVerified ? 'Verified' : 'Pending KYC'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-red-500/80 px-3 py-2 text-xs font-semibold transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" /> {lang === 'kn' ? 'ಲಾಗ್ ಔಟ್' : 'Sign Out'}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden rounded-lg p-2 border border-slate-200 text-slate-700">
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-semibold text-amber-800">
              <span>Demo Mode</span>
              <span className="text-amber-500">•</span>
              <span>INR (₹) • Local SQLite</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setLang(lang === 'en' ? 'kn' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-forest-200 bg-forest-50 px-3 py-1.5 text-xs font-bold text-forest hover:bg-forest-100"
              title="Switch English / Kannada"
            >
              <Languages className="h-3.5 w-3.5" />
              {lang === 'en' ? 'ಕನ್ನಡ' : 'English'}
            </button>
            <Link
              to="/marketplace"
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Store className="h-3.5 w-3.5 text-forest" /> {t('marketplace')}
            </Link>
            <Link to="/notifications" className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
