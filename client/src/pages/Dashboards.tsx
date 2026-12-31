import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Sprout,
  Package,
  Handshake,
  ShoppingCart,
  IndianRupee,
  Clock,
  Calendar,
  Sparkles,
  Users,
  Truck,
  ShieldAlert,
  TrendingUp,
  ArrowRight,
  Compass,
  CloudRain,
  Camera,
  Plus,
  Trash2,
  Activity,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { DemoBanner, LoadingSpinner, StatCard, StatusBadge } from '../components/UI';

export function FarmerDashboard() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [analytics, setAnalytics] = useState<{
    kpis: Record<string, number>;
    monthlySeries: Array<{ month: string; revenue: number }>;
  } | null>(null);
  const [dailyActions, setDailyActions] = useState<Array<{
    id: string;
    priority: string;
    category: string;
    title: string;
    titleKn: string;
    description: string;
    descriptionKn: string;
    link: string;
    ctaLabel: string;
  }>>([]);
  const [opportunities, setOpportunities] = useState<Array<{
    id: string;
    title: string;
    targetName: string;
    matchPercentage: number;
    pricePerKg: number;
    quantityKg: number;
  }>>([]);
  const [orders, setOrders] = useState<Array<{ id: string; orderNumber: string; totalValue: number; status: string; buyer: { companyName: string }; product?: { name: string } }>>([]);
  const [weather, setWeather] = useState<Array<{ id: string; district: string; severity: string; title: string; harvestAdvice: string }>>([]);
  const [qualities, setQualities] = useState<Array<{ id: string; cropType: string; preliminaryGrade: string; assessmentCategory: string; humanReviewStatus: string }>>([]);
  const [prices, setPrices] = useState<Array<{ id: string; productName: string; district: string; modalPricePerKg: number; demandLevel: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<NonNullable<typeof analytics>>('/admin/role-analytics'),
      apiFetch<{ actions: typeof dailyActions }>('/intelligence/farmer-daily-actions'),
      apiFetch<{ opportunities: typeof opportunities }>('/intelligence/opportunities'),
      apiFetch<{ orders: typeof orders }>('/trade/orders'),
      apiFetch<{ alerts: typeof weather }>('/supply-chain/climate'),
      apiFetch<{ assessments: typeof qualities }>('/intelligence/quality-assessments'),
      apiFetch<{ prices: typeof prices }>('/intelligence/market-prices'),
    ])
      .then(([a, act, o, ord, wx, q, mp]) => {
        setAnalytics(a);
        setDailyActions(act.actions);
        setOpportunities(o.opportunities.slice(0, 4));
        setOrders(ord.orders.slice(0, 5));
        setWeather(wx.alerts.slice(0, 2));
        setQualities(q.assessments.slice(0, 3));
        setPrices(mp.prices.slice(0, 4));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;
  const k = analytics?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {lang === 'kn' ? `ಸ್ವಾಗತ, ${user?.farmerProfile?.farmName || user?.name}` : `Welcome, ${user?.farmerProfile?.farmName || user?.name}`}
          </h1>
          <p className="text-sm text-slate-500">
            {user?.farmerProfile?.district}, {user?.farmerProfile?.state} • Reliability Score:{' '}
            <span className="font-bold text-forest">{user?.reputationRecord?.overallScore?.toFixed(1) || '4.8'}/5.0</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/farmer/products" className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white hover:bg-forest-700">
            + {lang === 'kn' ? 'ಹೊಸ ಬೆಳೆ ಸೇರಿಸಿ' : 'List New Produce'}
          </Link>
          <Link to="/digital-twin" className="rounded-xl border border-forest-200 bg-forest-50 px-4 py-2 text-xs font-bold text-forest">
            {t('farmDigitalTwin')}
          </Link>
          <Link to="/quality-assistant" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700">
            {t('agriGradeAI')}
          </Link>
          <Link to="/farmer/tracking" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800">
            {t('truckTracking')}
          </Link>
        </div>
      </div>

      <DemoBanner text="Demo Mode: Market prices and weather alerts are seeded/simulated indicators; revenue and orders reflect actual database records." />

      {/* NEW: What Should I Do Today? */}
      <div className="rounded-2xl bg-gradient-to-br from-forest to-forest-700 text-white p-6 shadow-md">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Compass className="h-5 w-5 text-emerald-300" /> {t('whatShouldIDoToday')}
            </h2>
            <p className="text-xs text-emerald-100/90 mt-0.5">{t('whatShouldIDoSub')}</p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold shrink-0">
            {dailyActions.length} {lang === 'kn' ? 'ಕ್ರಿಯೆಗಳು' : 'Actionable Items'}
          </span>
        </div>

        {dailyActions.length === 0 ? (
          <p className="text-xs text-emerald-100">All listings, quality checks, and payments are up to date today.</p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {dailyActions.map((act) => (
              <div key={act.id} className="rounded-xl bg-white/10 border border-white/15 p-3.5 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">{act.category}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${act.priority === 'HIGH' ? 'bg-amber-400 text-slate-900' : 'bg-white/20 text-white'}`}>
                      {act.priority}
                    </span>
                  </div>
                  <p className="text-xs font-bold leading-snug">{lang === 'kn' ? act.titleKn : act.title}</p>
                  <p className="text-[11px] text-emerald-100/85 mt-1">{lang === 'kn' ? act.descriptionKn : act.description}</p>
                </div>
                <Link to={act.link} className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 hover:text-white">
                  {act.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('productsListed')} value={k.totalProductsListed ?? 0} icon={<Sprout className="h-5 w-5" />} />
        <StatCard title={t('availableStock')} value={`${(k.availableStockKg ?? 0).toLocaleString('en-IN')} kg`} icon={<Package className="h-5 w-5" />} accent="leaf" />
        <StatCard title={t('activeOffers')} value={k.activeOffers ?? 0} icon={<Handshake className="h-5 w-5" />} accent="amber" />
        <StatCard title={t('activeOrders')} value={k.activeOrders ?? 0} icon={<ShoppingCart className="h-5 w-5" />} />
        <StatCard title={t('estimatedRevenue')} value={formatINR(k.monthlyRevenue ?? 0)} icon={<IndianRupee className="h-5 w-5" />} accent="leaf" />
        <StatCard title={t('pendingPayments')} value={formatINR(k.pendingPayments ?? 0)} icon={<Clock className="h-5 w-5" />} accent="earth" />
        <StatCard title={t('upcomingHarvests')} value={k.upcomingHarvests ?? 0} icon={<Calendar className="h-5 w-5" />} />
        <StatCard title={t('buyerMatchCount')} value={opportunities.length} icon={<Sparkles className="h-5 w-5" />} accent="leaf" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900">Revenue Trend (Demo Historical + Live Orders)</h2>
            <Link to="/analytics" className="text-xs font-semibold text-forest hover:underline">Full Analytics →</Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.monthlySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="revenue" fill="#1B4332" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-leaf" /> Recommended Buyers
            </h2>
            <Link to="/opportunities" className="text-xs font-semibold text-forest hover:underline">Details</Link>
          </div>
          <div className="space-y-3">
            {opportunities.map((opp) => (
              <div key={opp.id} className="rounded-xl bg-warmwhite border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 truncate">{opp.targetName}</p>
                  <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[11px] font-bold">
                    {opp.matchPercentage}%
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{opp.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{opp.quantityKg} kg • ₹{opp.pricePerKg}/kg</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Market Trends, Quality Inspections, Weather Alerts */}
      <div className="grid md:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-forest" /> Market Reference Trends</h3>
            <Link to="/price-intelligence" className="text-xs font-semibold text-forest hover:underline">Forecasts →</Link>
          </div>
          {prices.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
              <span><strong>{p.productName}</strong> ({p.district})</span>
              <span className="font-bold text-forest">₹{p.modalPricePerKg}/kg • {p.demandLevel}</span>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Camera className="h-4 w-4 text-forest" /> AgriGrade Quality Checks</h3>
            <Link to="/quality-assistant" className="text-xs font-semibold text-forest hover:underline">New Check →</Link>
          </div>
          {qualities.length === 0 ? (
            <p className="text-xs text-slate-500">No quality inspections logged yet.</p>
          ) : (
            qualities.map((q) => (
              <div key={q.id} className="rounded-xl bg-warmwhite p-2.5 text-xs flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{q.cropType}</p>
                  <p className="text-[11px] text-slate-500">{q.preliminaryGrade}</p>
                </div>
                <StatusBadge status={q.humanReviewStatus} />
              </div>
            ))
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><CloudRain className="h-4 w-4 text-forest" /> Weather Advisories</h3>
            <Link to="/climate-intelligence" className="text-xs font-semibold text-forest hover:underline">All Alerts →</Link>
          </div>
          {weather.map((w) => (
            <div key={w.id} className="rounded-xl bg-amber-50/70 border border-amber-200 p-2.5 text-xs">
              <div className="flex justify-between font-bold text-amber-900">
                <span>{w.district}</span>
                <span>{w.severity}</span>
              </div>
              <p className="mt-1 text-amber-950">{w.harvestAdvice}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Orders & Delivery Updates */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900">Recent Orders & Delivery Status</h2>
          <Link to="/orders" className="text-xs font-semibold text-forest hover:underline">Manage Orders →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5">Order #</th>
                <th className="py-2.5">Buyer</th>
                <th className="py-2.5">Product</th>
                <th className="py-2.5">Value</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 font-semibold text-forest">{o.orderNumber}</td>
                  <td className="py-3">{o.buyer.companyName}</td>
                  <td className="py-3">{o.product?.name || 'Produce'}</td>
                  <td className="py-3 font-semibold">{formatINR(o.totalValue)}</td>
                  <td className="py-3"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function BuyerDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState<{
    kpis: Record<string, number>;
    spendByCategory: Array<{ name: string; spend: number; qtyKg: number }>;
  } | null>(null);
  const [opportunities, setOpportunities] = useState<Array<{ id: string; title: string; targetName: string; matchPercentage: number; pricePerKg: number; quantityKg: number }>>([]);
  const [specs, setSpecs] = useState<Array<{
    id: string;
    cropType: string;
    preferredSizeRange: string;
    acceptableMaturity: string;
    qualityGrade: string;
    requiredQtyKg: number;
    minPricePerKg: number;
    maxPricePerKg: number;
    deliveryLocation: string;
    requiresOrganic: boolean;
  }>>([]);
  const [orders, setOrders] = useState<Array<{ id: string; orderNumber: string; totalValue: number; status: string; farmer: { farmName: string }; product?: { name: string } }>>([]);
  const [showSpecForm, setShowSpecForm] = useState(false);
  const [specForm, setSpecForm] = useState({
    cropType: 'Bottle Gourd',
    preferredSizeRange: '25–36 cm length, 6–9 cm dia',
    acceptableMaturity: 'SUITABLE_MATURITY',
    qualityGrade: 'Grade A',
    requiredQtyKg: '1500',
    minPricePerKg: '18',
    maxPricePerKg: '26',
    deliveryLocation: user?.companyProfile?.businessLocation || 'Bengaluru DC',
    requiresOrganic: false,
  });
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    const [a, o, sp, ord] = await Promise.all([
      apiFetch<NonNullable<typeof analytics>>('/admin/role-analytics'),
      apiFetch<{ opportunities: typeof opportunities }>('/intelligence/opportunities'),
      apiFetch<{ specs: typeof specs }>('/intelligence/buyer-specs'),
      apiFetch<{ orders: typeof orders }>('/trade/orders'),
    ]);
    setAnalytics(a);
    setOpportunities(o.opportunities.slice(0, 4));
    setSpecs(sp.specs);
    setOrders(ord.orders.slice(0, 5));
  };

  useEffect(() => {
    void loadAll().finally(() => setLoading(false));
  }, []);

  const addSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/intelligence/buyer-specs', { method: 'POST', body: JSON.stringify(specForm) });
    showToast('Quality specification saved & linked to AgriGrade AI + Smart Opportunities!');
    setShowSpecForm(false);
    void loadAll();
  };

  const deleteSpec = async (id: string) => {
    await apiFetch(`/intelligence/buyer-specs/${id}`, { method: 'DELETE' });
    showToast('Specification removed');
    void loadAll();
  };

  if (loading) return <LoadingSpinner />;
  const k = analytics?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {user?.companyProfile?.companyName || user?.name}
          </h1>
          <p className="text-sm text-slate-500">
            {user?.companyProfile?.industry} Procurement • {user?.companyProfile?.district}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/procurement-requests" className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white hover:bg-forest-700">
            + Publish Procurement Request
          </Link>
          <Link to="/auctions" className="rounded-xl border border-forest-200 bg-forest-50 px-4 py-2 text-xs font-bold text-forest">
            Buyer Reverse Auctions
          </Link>
          <Link to="/marketplace" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700">
            Explore Verified Farms
          </Link>
          <Link to="/buyer/truck-booking" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800">
            Book Transport Truck
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Requests" value={k.activeRequests ?? 0} icon={<Package className="h-5 w-5" />} />
        <StatCard title="Pending Offers" value={k.pendingOffers ?? 0} icon={<Handshake className="h-5 w-5" />} accent="amber" />
        <StatCard title="Active Orders" value={k.activeOrders ?? 0} icon={<ShoppingCart className="h-5 w-5" />} />
        <StatCard title="Total Procurement" value={`${(k.totalProcurementKg ?? 0).toLocaleString('en-IN')} kg`} icon={<TrendingUp className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Total Spending" value={formatINR(k.totalSpending ?? 0)} icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard title="Verified Suppliers" value={k.totalSuppliers ?? 0} icon={<Users className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Est. Direct Savings" value={formatINR(k.estimatedSavings ?? 0)} subtitle="Est. 14% vs mandi chain" icon={<Sparkles className="h-5 w-5" />} accent="earth" />
        <StatCard title="Quality Specs Active" value={specs.length} icon={<Camera className="h-5 w-5" />} />
      </div>

      {/* Buyer-Specific Quality & Maturity Requirements */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">Buyer-Specific Quality & Maturity Requirements</h2>
            <p className="text-xs text-slate-500">Used automatically by AgriGrade AI and the Smart Opportunity Engine to evaluate supplier compatibility.</p>
          </div>
          <button onClick={() => setShowSpecForm(!showSpecForm)} className="inline-flex items-center gap-1 rounded-xl bg-forest px-3.5 py-2 text-xs font-bold text-white">
            <Plus className="h-3.5 w-3.5" /> Add Quality Spec
          </button>
        </div>

        {showSpecForm && (
          <form onSubmit={addSpec} className="rounded-xl bg-warmwhite border border-slate-200 p-4 grid sm:grid-cols-4 gap-3 text-xs">
            <input required placeholder="Crop Type" value={specForm.cropType} onChange={(e) => setSpecForm({ ...specForm, cropType: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input required placeholder="Preferred Size Range" value={specForm.preferredSizeRange} onChange={(e) => setSpecForm({ ...specForm, preferredSizeRange: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <select value={specForm.acceptableMaturity} onChange={(e) => setSpecForm({ ...specForm, acceptableMaturity: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="SUITABLE_MATURITY">Suitable Maturity</option>
              <option value="UNDER_MATURE">Under-Mature (Ripening Transit)</option>
              <option value="POTENTIALLY_OVER_MATURE">Any / Processing Grade</option>
            </select>
            <select value={specForm.qualityGrade} onChange={(e) => setSpecForm({ ...specForm, qualityGrade: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option>Grade A</option><option>Export Grade</option><option>Grade B</option>
            </select>
            <input required type="number" placeholder="Qty (kg)" value={specForm.requiredQtyKg} onChange={(e) => setSpecForm({ ...specForm, requiredQtyKg: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input required type="number" placeholder="Min ₹/kg" value={specForm.minPricePerKg} onChange={(e) => setSpecForm({ ...specForm, minPricePerKg: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input required type="number" placeholder="Max ₹/kg" value={specForm.maxPricePerKg} onChange={(e) => setSpecForm({ ...specForm, maxPricePerKg: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input required placeholder="Delivery Location" value={specForm.deliveryLocation} onChange={(e) => setSpecForm({ ...specForm, deliveryLocation: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <label className="flex items-center gap-1.5 font-semibold sm:col-span-2">
              <input type="checkbox" checked={specForm.requiresOrganic} onChange={(e) => setSpecForm({ ...specForm, requiresOrganic: e.target.checked })} /> Organic Certification Required
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="rounded-lg bg-forest text-white px-4 py-2 font-bold">Save Quality Specification</button>
            </div>
          </form>
        )}

        <div className="grid md:grid-cols-2 gap-3">
          {specs.map((s) => (
            <div key={s.id} className="rounded-xl bg-warmwhite border border-slate-200 p-4 flex items-start justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-sm text-forest">{s.cropType} — {s.qualityGrade} {s.requiresOrganic ? '(Organic)' : ''}</p>
                <p className="text-slate-600 mt-0.5">Size: {s.preferredSizeRange} • Maturity: {s.acceptableMaturity.replace(/_/g, ' ')}</p>
                <p className="text-slate-500 mt-0.5">{s.requiredQtyKg.toLocaleString('en-IN')} kg • ₹{s.minPricePerKg}–₹{s.maxPricePerKg}/kg • {s.deliveryLocation}</p>
              </div>
              <button onClick={() => void deleteSpec(s.id)} className="text-red-500 hover:text-red-700 p-1" title="Remove">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h2 className="font-bold text-slate-900 mb-4">Procurement Spend by Produce</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.spendByCategory || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="spend" fill="#40916C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900">Smart Supplier Matches</h2>
            <Link to="/opportunities" className="text-xs font-semibold text-forest hover:underline">7-Factor Scoring →</Link>
          </div>
          <div className="space-y-3">
            {opportunities.map((opp) => (
              <div key={opp.id} className="rounded-xl bg-warmwhite border border-slate-200 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-900">{opp.targetName}</p>
                  <p className="text-xs text-slate-600">{opp.title}</p>
                  <p className="text-[11px] text-slate-500">{opp.quantityKg} kg • ₹{opp.pricePerKg}/kg</p>
                </div>
                <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1 text-xs font-bold shrink-0">
                  {opp.matchPercentage}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900">Purchase History & Order Tracking</h2>
          <Link to="/orders" className="text-xs font-semibold text-forest hover:underline">All Orders →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr><th className="py-2">Order #</th><th className="py-2">Farm</th><th className="py-2">Produce</th><th className="py-2">Total</th><th className="py-2">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 font-bold text-forest">{o.orderNumber}</td>
                  <td className="py-2.5">{o.farmer.farmName}</td>
                  <td className="py-2.5">{o.product?.name || 'Produce'}</td>
                  <td className="py-2.5 font-semibold">{formatINR(o.totalValue)}</td>
                  <td className="py-2.5"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const [data, setData] = useState<{
    metrics: Record<string, number>;
    systemHealth?: { apiStatus: string; database: string; uptimeSeconds: number; memoryMb: number };
    recentLogs: Array<{ id: string; action: string; entityType: string; createdAt: string; actor?: { name: string } }>;
  } | null>(null);
  const [monitoring, setMonitoring] = useState<{
    qualityAssessments: Array<{ id: string; cropType: string; preliminaryGrade: string; humanReviewStatus: string }>;
    procurementRequests: Array<{ id: string; title: string; status: string; company: { companyName: string } }>;
    wasteListings: Array<{ id: string; productName: string; remainingQtyKg: number; status: string; farmer: { farmName: string } }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<NonNullable<typeof data>>('/admin/overview'),
      apiFetch<NonNullable<typeof monitoring>>('/admin/monitoring'),
    ])
      .then(([ov, mon]) => {
        setData(ov);
        setMonitoring(mon);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;
  const m = data?.metrics || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Control Center</h1>
          <p className="text-sm text-slate-500">Governance, KYC verification, quality/procurement/auction/waste monitoring & system health.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/logistics" className="rounded-xl border border-forest-200 bg-forest-50 px-4 py-2 text-xs font-bold text-forest">
            Smart Logistics Control
          </Link>
          <Link to="/admin/verifications" className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
            Review Pending Verifications ({m.pendingVerifications ?? 0})
          </Link>
        </div>
      </div>

      {/* System Health Banner */}
      {data?.systemHealth && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-900">
            <Activity className="h-4 w-4 text-emerald-700" /> System Health: {data.systemHealth.apiStatus} • {data.systemHealth.database}
          </div>
          <div className="text-emerald-800">
            Uptime: {data.systemHealth.uptimeSeconds}s • Memory RSS: {data.systemHealth.memoryMb} MB
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={m.totalUsers ?? 0} icon={<Users className="h-5 w-5" />} />
        <StatCard title="Farmers / Buyers" value={`${m.farmersCount ?? 0} / ${m.companiesCount ?? 0}`} icon={<Sprout className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Active Products" value={m.activeProducts ?? 0} icon={<Package className="h-5 w-5" />} />
        <StatCard title="Transaction Volume" value={formatINR(m.transactionValue ?? 0)} icon={<IndianRupee className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Pending Quality Reviews" value={m.qualityPendingCount ?? 0} icon={<Camera className="h-5 w-5" />} accent="amber" />
        <StatCard title="Open Procurements" value={m.openProcurementCount ?? 0} icon={<ShoppingCart className="h-5 w-5" />} />
        <StatCard title="Active Auctions" value={m.activeAuctionsCount ?? 0} icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard title="Open Disputes / Waste" value={`${m.openDisputes ?? 0} / ${m.wasteRescueCount ?? 0}`} icon={<ShieldAlert className="h-5 w-5" />} accent="earth" />
      </div>

      {monitoring && (
        <div className="grid md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5">
            <h3 className="font-bold text-sm text-slate-900">Quality Inspection Monitoring</h3>
            {monitoring.qualityAssessments.slice(0, 4).map((q) => (
              <div key={q.id} className="text-xs flex justify-between py-1.5 border-b border-slate-100">
                <span><strong>{q.cropType}</strong> — {q.preliminaryGrade}</span>
                <StatusBadge status={q.humanReviewStatus} />
              </div>
            ))}
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5">
            <h3 className="font-bold text-sm text-slate-900">Procurement Monitoring</h3>
            {monitoring.procurementRequests.slice(0, 4).map((r) => (
              <div key={r.id} className="text-xs flex justify-between py-1.5 border-b border-slate-100">
                <span className="truncate pr-2"><strong>{r.company.companyName}:</strong> {r.title}</span>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5">
            <h3 className="font-bold text-sm text-slate-900">Waste Rescue Monitoring</h3>
            {monitoring.wasteListings.slice(0, 4).map((w) => (
              <div key={w.id} className="text-xs flex justify-between py-1.5 border-b border-slate-100">
                <span><strong>{w.productName}</strong> ({w.remainingQtyKg} kg)</span>
                <StatusBadge status={w.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900">Recent Platform Audit Logs</h2>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-forest hover:underline flex items-center gap-1">
            Full Audit Log <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="divide-y divide-slate-100 text-sm">
          {(data?.recentLogs || []).map((log) => (
            <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
              <div>
                <span className="font-semibold text-slate-900">{log.action}</span>
                <span className="text-xs text-slate-500 ml-2">({log.entityType})</span>
              </div>
              <span className="text-xs text-slate-500">
                {log.actor?.name || 'System'} • {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LogisticsDashboard() {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<Array<{ id: string; status: string; pickupLocation: string; destination: string; vehicleNumber: string; order: { orderNumber: string; quantityKg: number } }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ deliveries: typeof deliveries }>('/supply-chain/deliveries')
      .then((d) => setDeliveries(d.deliveries))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{user?.logisticsProfile?.companyName || 'Logistics Operations'}</h1>
          <p className="text-sm text-slate-500">Service Areas: {user?.logisticsProfile?.serviceAreas}</p>
        </div>
        <Link to="/logistics-pooling" className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
          View Pooled Route Optimizer
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Assigned Shipments" value={deliveries.length} icon={<Truck className="h-5 w-5" />} />
        <StatCard title="In Transit" value={deliveries.filter((d) => d.status === 'IN_TRANSIT').length} icon={<TrendingUp className="h-5 w-5" />} accent="amber" />
        <StatCard title="Delivered" value={deliveries.filter((d) => d.status === 'DELIVERED').length} icon={<Package className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Fleet Capacity" value={`${(user?.logisticsProfile?.capacityKg ?? 10000).toLocaleString('en-IN')} kg`} icon={<Truck className="h-5 w-5" />} />
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900">Active Shipments</h2>
          <Link to="/logistics" className="text-xs font-semibold text-forest hover:underline">Manage All Shipments →</Link>
        </div>
        <div className="space-y-3">
          {deliveries.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm text-slate-900">{d.order.orderNumber} • {d.order.quantityKg} kg</p>
                <p className="text-xs text-slate-500">{d.pickupLocation} → {d.destination} ({d.vehicleNumber})</p>
              </div>
              <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
