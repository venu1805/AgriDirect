import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Sparkles,
  CalendarClock,
  Calculator,
  TrendingUp,
  Map as MapIcon,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  ArrowRight,
  CloudRain,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DemoBanner, LoadingSpinner, StatusBadge } from '../components/UI';

export function OpportunityEnginePage() {
  const [opportunities, setOpportunities] = useState<Array<{
    id: string;
    type: string;
    title: string;
    targetName: string;
    targetDistrict: string;
    productName: string;
    quantityKg: number;
    pricePerKg: number;
    distanceKm: number;
    matchPercentage: number;
    explanation: string;
    missingRequirements?: string[];
    suggestedNextAction?: string;
    factors: Array<{ label: string; score: number; maxScore: number; detail: string }>;
  }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ opportunities: typeof opportunities }>('/intelligence/opportunities')
      .then((d) => setOpportunities(d.opportunities))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-forest" /> Smart Opportunity Engine
        </h1>
        <p className="text-sm text-slate-500">
          7-factor explainable scoring: Crop (25), Volume (20), Price (15), Proximity (10), Quality (10), Maturity (10), and Delivery Feasibility (10).
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {opportunities.map((opp) => (
          <div key={opp.id} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-leaf">{opp.type.replace(/_/g, ' ')}</span>
                <h3 className="text-lg font-bold text-slate-900">{opp.title}</h3>
                <p className="text-xs text-slate-500">{opp.targetName} • {opp.targetDistrict} ({opp.distanceKm} km away)</p>
              </div>
              <div className="rounded-2xl bg-forest text-white px-3.5 py-2 text-center shrink-0">
                <p className="text-lg font-extrabold leading-none">{opp.matchPercentage}%</p>
                <p className="text-[10px] text-emerald-200">Match</p>
              </div>
            </div>

            <p className="text-xs text-slate-700 bg-warmwhite rounded-xl p-3 border border-slate-100">{opp.explanation}</p>

            <div className="space-y-2">
              {opp.factors.map((f) => (
                <div key={f.label} className="text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-slate-700">{f.label}: <span className="font-normal text-slate-500">{f.detail}</span></span>
                    <span className="font-bold text-forest">{f.score}/{f.maxScore}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-leaf rounded-full" style={{ width: `${(f.score / f.maxScore) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {opp.missingRequirements && opp.missingRequirements.length > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                <p className="font-bold">Missing / Attention Items:</p>
                <ul className="list-disc pl-4 mt-1 space-y-0.5">
                  {opp.missingRequirements.map((mr) => <li key={mr}>{mr}</li>)}
                </ul>
              </div>
            )}

            {opp.suggestedNextAction && (
              <p className="text-xs font-bold text-forest flex items-center gap-1.5">
                <ArrowRight className="h-3.5 w-3.5" /> Next Action: {opp.suggestedNextAction}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DemandToHarvestPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [matches, setMatches] = useState<Array<{
    demand: { id: string; productName: string; expectedQtyKg: number; targetPricePerKg: number; qualityGrade: string; deliveryStartDate: string; district: string; company: { companyName: string } };
    matchingPlans: Array<{ id: string; cropName: string; expectedYieldKg: number; estimatedHarvestDate: string; expectedPricePerKg: number; status: string; interestedBuyersJson: string; farmer: { farmName: string } }>;
    totalPlannedSupplyKg: number;
    shortageKg: number;
    supplyStatus: string;
  }>>([]);
  const [plans, setPlans] = useState<Array<{ id: string; cropName: string; cultivationAreaAcres: number; expectedYieldKg: number; estimatedHarvestDate: string; expectedPricePerKg: number; status: string; interestedBuyersJson: string; farmer: { farmName: string } }>>([]);

  const [newPlan, setNewPlan] = useState({ cropName: 'Tomatoes', category: 'Vegetables', cultivationAreaAcres: '4', expectedYieldKg: '3500', estimatedHarvestDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10), expectedPricePerKg: '28' });
  const [newDemand, setNewDemand] = useState({ productName: 'Tomatoes', category: 'Vegetables', expectedQtyKg: '5000', targetPricePerKg: '28', deliveryStartDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10) });

  const load = async () => {
    const [m, p] = await Promise.all([
      apiFetch<{ matches: typeof matches }>('/intelligence/demand-harvest-matches'),
      apiFetch<{ harvestPlans: typeof plans }>('/intelligence/harvest-plans'),
    ]);
    setMatches(m.matches);
    setPlans(p.harvestPlans);
  };

  useEffect(() => {
    void load();
  }, []);

  const submitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/intelligence/harvest-plans', { method: 'POST', body: JSON.stringify(newPlan) });
    showToast('Planned cultivation registered & matched against buyer demand!');
    void load();
  };

  const submitDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/intelligence/future-demand', { method: 'POST', body: JSON.stringify(newDemand) });
    showToast('Future procurement demand published for farmers!');
    void load();
  };

  const expressInterest = async (planId: string) => {
    await apiFetch(`/intelligence/harvest-plans/${planId}/express-interest`, { method: 'POST', body: JSON.stringify({}) });
    showToast('Non-binding buyer interest recorded!');
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <CalendarClock className="h-6 w-6 text-forest" /> Demand-to-Harvest Intelligence
        </h1>
        <p className="text-sm text-slate-500">Connect future buyer demand with planned farmer cultivation to detect supply gaps early.</p>
      </div>

      <DemoBanner text="Data Source & Uncertainty: Future demand reflects buyer-submitted estimates; expressed interest is non-binding and distinct from confirmed contracts." />

      {user?.role === 'FARMER' && (
        <form onSubmit={submitPlan} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-6 gap-3 items-end">
          <div className="sm:col-span-6"><h3 className="font-bold text-sm text-forest">Register Planned Cultivation / Upcoming Harvest</h3></div>
          <input required placeholder="Crop Name" value={newPlan.cropName} onChange={(e) => setNewPlan({ ...newPlan, cropName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" step="0.5" placeholder="Acres" value={newPlan.cultivationAreaAcres} onChange={(e) => setNewPlan({ ...newPlan, cultivationAreaAcres: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Expected Yield kg" value={newPlan.expectedYieldKg} onChange={(e) => setNewPlan({ ...newPlan, expectedYieldKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="date" value={newPlan.estimatedHarvestDate} onChange={(e) => setNewPlan({ ...newPlan, estimatedHarvestDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Expected ₹/kg" value={newPlan.expectedPricePerKg} onChange={(e) => setNewPlan({ ...newPlan, expectedPricePerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-forest text-white py-2 text-xs font-bold">Register Harvest Plan</button>
        </form>
      )}

      {user?.role === 'BUYER' && (
        <form onSubmit={submitDemand} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-5 gap-3 items-end">
          <div className="sm:col-span-5"><h3 className="font-bold text-sm text-earth">Publish Future Procurement Demand</h3></div>
          <input required placeholder="Product Name" value={newDemand.productName} onChange={(e) => setNewDemand({ ...newDemand, productName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Expected Qty (kg)" value={newDemand.expectedQtyKg} onChange={(e) => setNewDemand({ ...newDemand, expectedQtyKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Target ₹/kg" value={newDemand.targetPricePerKg} onChange={(e) => setNewDemand({ ...newDemand, targetPricePerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="date" value={newDemand.deliveryStartDate} onChange={(e) => setNewDemand({ ...newDemand, deliveryStartDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-forest text-white py-2 text-xs font-bold">Publish Future Demand</button>
        </form>
      )}

      <div className="space-y-4">
        <h2 className="font-bold text-lg text-slate-900">Crop-Wise Demand vs Planned Supply Gaps</h2>
        {matches.map((m) => (
          <div key={m.demand.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-leaf uppercase">{m.demand.company.companyName} • {m.demand.district}</p>
                <h3 className="font-bold text-slate-900">Future Requirement: {m.demand.expectedQtyKg.toLocaleString('en-IN')} kg {m.demand.productName} @ ₹{m.demand.targetPricePerKg}/kg</h3>
                <p className="text-xs text-slate-500">Delivery Window: {new Date(m.demand.deliveryStartDate).toLocaleDateString()}</p>
              </div>
              <StatusBadge status={m.shortageKg > 0 ? 'SUPPLY_SHORTAGE_OPPORTUNITY' : 'ADEQUATE_SUPPLY'} />
            </div>
            <p className="text-xs text-slate-700">
              Matched Farmer Cultivation: <strong>{m.totalPlannedSupplyKg.toLocaleString('en-IN')} kg</strong> across {m.matchingPlans.length} farm plan(s).{' '}
              {m.shortageKg > 0 && <span className="text-amber-800 font-bold">Supply Gap: {m.shortageKg.toLocaleString('en-IN')} kg — recommended opportunity for farmers!</span>}
            </p>
            <div className="flex gap-3 text-xs pt-1">
              <Link to="/opportunities" className="font-bold text-forest hover:underline">View in Smart Opportunities →</Link>
              <Link to="/procurement-requests" className="font-bold text-leaf hover:underline">Open Procurement Requests →</Link>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <h2 className="font-bold text-lg text-slate-900">Registered Farmer Harvest Plans</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {plans.map((p) => {
            const interests = JSON.parse(p.interestedBuyersJson || '[]') as Array<{ companyName: string }>;
            return (
              <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">{p.cropName} — {p.farmer.farmName}</h3>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-xs text-slate-600">{p.cultivationAreaAcres} acres • Est. Yield: <strong>{p.expectedYieldKg} kg</strong> • Harvest: {new Date(p.estimatedHarvestDate).toLocaleDateString()}</p>
                <p className="text-xs font-semibold text-forest">Farmer Target: ₹{p.expectedPricePerKg}/kg • Buyer Interests (Non-binding): {interests.length}</p>
                {user?.role === 'BUYER' && (
                  <button onClick={() => void expressInterest(p.id)} className="mt-2 rounded-xl bg-forest-50 text-forest px-3 py-1.5 text-xs font-bold hover:bg-forest-100">
                    Express Non-Binding Interest
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ProfitabilitySimulatorPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    cropName: 'Tomatoes',
    landAreaAcres: 4,
    seedCost: 12000,
    fertilizerCost: 18000,
    labourCost: 35000,
    irrigationCost: 8000,
    transportCost: 14000,
    packagingCost: 6000,
    storageCost: 4000,
    otherCost: 3000,
    expectedYieldKg: 12000,
    expectedPricePerKg: 26,
  });
  const [result, setResult] = useState<{
    totalInvestment: number;
    estimatedRevenue: number;
    estimatedProfit: number;
    breakEvenPrice: number;
    profitMarginPct: number;
    bestCaseProfit: number;
    worstCaseProfit: number;
    scenarios: Array<{ name: string; pricePerKg: number; revenue: number; netProfit: number; assumption: string }>;
  } | null>(null);

  const runSim = async (save = false) => {
    const res = await apiFetch<{ result: NonNullable<typeof result> }>('/intelligence/profitability', {
      method: 'POST',
      body: JSON.stringify({ ...form, save }),
    });
    setResult(res.result);
    if (save) showToast('Profitability plan saved to your farm profile!');
  };

  useEffect(() => {
    void runSim(false);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Calculator className="h-6 w-6 text-forest" /> Crop Profitability Simulator
        </h1>
        <p className="text-sm text-slate-500">Compare Local Market vs Direct Bulk Buyer vs Group Procurement scenarios with transparent expense assumptions.</p>
      </div>

      <DemoBanner text="All profit projections use farmer-entered expenses and yield assumptions. Market prices are never guaranteed." />

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 grid sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Crop Selection</label>
            <select value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option>Tomatoes</option><option>Bottle Gourd</option><option>Red Onions</option><option>Potatoes</option><option>Yelakki Bananas</option><option>Mangoes</option>
            </select>
          </div>
          {[
            ['landAreaAcres', 'Land Area (Acres)'],
            ['expectedYieldKg', 'Expected Production (kg)'],
            ['expectedPricePerKg', 'Expected Selling Price (₹/kg)'],
            ['seedCost', 'Seed / Sapling Cost (₹)'],
            ['fertilizerCost', 'Fertilizer & Input Cost (₹)'],
            ['labourCost', 'Labour Expenses (₹)'],
            ['irrigationCost', 'Irrigation & Power (₹)'],
            ['transportCost', 'Transportation Expenses (₹)'],
            ['packagingCost', 'Packaging / Crates (₹)'],
            ['storageCost', 'Storage / Pre-Cooling (₹)'],
            ['otherCost', 'Other Expenses (₹)'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
              <input
                type="number"
                value={form[key as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          ))}
          <div className="sm:col-span-2 flex gap-2 pt-2">
            <button onClick={() => void runSim(false)} className="flex-1 rounded-xl bg-forest py-2.5 text-xs font-bold text-white">
              Calculate Scenarios
            </button>
            {user?.role === 'FARMER' && (
              <button onClick={() => void runSim(true)} className="rounded-xl border border-forest text-forest px-4 py-2.5 text-xs font-bold">
                Save Plan
              </button>
            )}
          </div>
        </div>

        {result && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 grid grid-cols-2 gap-4">
              <div><p className="text-xs text-slate-500">Total Production Expenses</p><p className="text-xl font-extrabold">{formatINR(result.totalInvestment)}</p></div>
              <div><p className="text-xs text-slate-500">Estimated Gross Revenue</p><p className="text-xl font-extrabold text-forest">{formatINR(result.estimatedRevenue)}</p></div>
              <div><p className="text-xs text-slate-500">Estimated Net Profit</p><p className={`text-xl font-extrabold ${result.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{formatINR(result.estimatedProfit)} ({result.profitMarginPct}%)</p></div>
              <div><p className="text-xs text-slate-500">Break-Even Price</p><p className="text-xl font-extrabold text-earth">₹{result.breakEvenPrice}/kg</p></div>
            </div>

            {/* Scenario A / B / C Comparison */}
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Selling Channel Scenario Comparison</h3>
              <div className="space-y-2.5">
                {result.scenarios.map((sc) => (
                  <div key={sc.name} className="rounded-xl bg-warmwhite border border-slate-200 p-3 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-slate-900">{sc.name}</span>
                      <span className="text-forest">Net Profit: {formatINR(sc.netProfit)}</span>
                    </div>
                    <p className="text-slate-600 mt-0.5">Realization: ₹{sc.pricePerKg}/kg • Gross: {formatINR(sc.revenue)}</p>
                    <p className="text-[11px] text-slate-500 italic mt-0.5">{sc.assumption}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function PriceIntelligencePage() {
  const [prices, setPrices] = useState<Array<{ id: string; productName: string; district: string; grade: string; minPricePerKg: number; maxPricePerKg: number; modalPricePerKg: number; demandLevel: string; supplyLevel: string }>>([]);
  const [selectedCrop, setSelectedCrop] = useState('Tomatoes');
  const [forecast, setForecast] = useState<{
    series: Array<{ period: string; modalPrice: number; lowerRange: number; upperRange: number; dataType: string }>;
    forecastSummary: { forecastPeriod: string; expectedRangeMin: number; expectedRangeMax: number; uncertaintyNote: string; factorsInfluencing: string[] };
    farmerAskingComparisons: Array<{ farmName: string; district: string; qualityGrade: string; askingPricePerKg: number; vsReferencePct: number }>;
  } | null>(null);
  const [calc, setCalc] = useState({ productName: 'Tomatoes', qualityGrade: 'Grade A', quantityKg: 1500, district: 'Kolar', farmerAskingPrice: 30, buyerOfferPrice: 23 });
  const [analysis, setAnalysis] = useState<{ explanation: string; suggestedRangeMin: number; suggestedRangeMax: number; factors: Array<{ factor: string; impact: string }> } | null>(null);

  useEffect(() => {
    apiFetch<{ prices: typeof prices }>('/intelligence/market-prices').then((d) => setPrices(d.prices));
  }, []);

  useEffect(() => {
    apiFetch<NonNullable<typeof forecast>>(`/intelligence/price-forecast?crop=${encodeURIComponent(selectedCrop)}`).then(setForecast);
  }, [selectedCrop]);

  const runFairness = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ analysis: NonNullable<typeof analysis> }>('/intelligence/price-fairness', {
      method: 'POST',
      body: JSON.stringify(calc),
    });
    setAnalysis(res.analysis);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-forest" /> AI Price Intelligence & Forecasting
          </h1>
          <p className="text-sm text-slate-500">Historical price curves, 90-day estimated ranges with uncertainty bands, and farmer asking comparisons.</p>
        </div>
        <select value={selectedCrop} onChange={(e) => setSelectedCrop(e.target.value)} className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-bold text-forest bg-white">
          <option value="Tomatoes">Tomatoes</option>
          <option value="Red Onions">Red Onions</option>
          <option value="Potatoes">Potatoes</option>
          <option value="Mangoes">Mangoes</option>
          <option value="Yelakki Bananas">Yelakki Bananas</option>
          <option value="Sona Masoori Rice">Sona Masoori Rice</option>
        </select>
      </div>

      <DemoBanner text="Distinguishes Historical Demo Data, Platform Order Averages, and Estimated Forecasts. Forecasts are statistical ranges — NEVER guaranteed future prices or live APMC feeds." />

      {forecast && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-slate-900">{selectedCrop} — Historical Trend & 90-Day Forecast Range (₹/kg)</h2>
              <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg">
                Est. Band: ₹{forecast.forecastSummary.expectedRangeMin}–₹{forecast.forecastSummary.expectedRangeMax}/kg
              </span>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecast.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="period" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Area type="monotone" dataKey="upperRange" name="Upper Bound (₹/kg)" fill="#D8F3DC" stroke="#74B89A" />
                  <Line type="monotone" dataKey="modalPrice" name="Modal / Expected (₹/kg)" stroke="#1B4332" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="lowerRange" name="Lower Bound (₹/kg)" stroke="#8B5E3C" strokeDasharray="4 4" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-slate-900">Forecast Factors & Uncertainty</h3>
            <p className="text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
              {forecast.forecastSummary.uncertaintyNote}
            </p>
            <ul className="space-y-1.5 list-disc pl-4 text-slate-700">
              {forecast.forecastSummary.factorsInfluencing.map((f) => <li key={f}>{f}</li>)}
            </ul>
            {forecast.farmerAskingComparisons.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <p className="font-bold text-slate-800">Active Farmer Asking Prices:</p>
                {forecast.farmerAskingComparisons.map((fc) => (
                  <div key={fc.farmName} className="flex justify-between">
                    <span>{fc.farmName} ({fc.district})</span>
                    <span className="font-bold text-forest">₹{fc.askingPricePerKg}/kg ({fc.vsReferencePct >= 0 ? '+' : ''}{fc.vsReferencePct}%)</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 font-bold text-slate-900">Seeded Reference Market Prices (INR/kg)</div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr><th className="p-3">Product</th><th className="p-3">District</th><th className="p-3">Range</th><th className="p-3">Modal</th><th className="p-3">Demand</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prices.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-bold">{p.productName}</td>
                  <td className="p-3">{p.district}</td>
                  <td className="p-3">₹{p.minPricePerKg}–₹{p.maxPricePerKg}</td>
                  <td className="p-3 font-bold text-forest">₹{p.modalPricePerKg}</td>
                  <td className="p-3"><StatusBadge status={p.demandLevel} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="font-bold text-slate-900">AI Price Fairness Explainer</h2>
          <form onSubmit={runFairness} className="grid grid-cols-2 gap-3 text-sm">
            <input value={calc.productName} onChange={(e) => setCalc({ ...calc, productName: e.target.value })} placeholder="Product" className="rounded-xl border border-slate-200 px-3 py-2" />
            <input value={calc.district} onChange={(e) => setCalc({ ...calc, district: e.target.value })} placeholder="District" className="rounded-xl border border-slate-200 px-3 py-2" />
            <div><label className="text-[11px] font-semibold">Farmer Asking ₹/kg</label><input type="number" value={calc.farmerAskingPrice} onChange={(e) => setCalc({ ...calc, farmerAskingPrice: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2" /></div>
            <div><label className="text-[11px] font-semibold">Buyer Offer ₹/kg</label><input type="number" value={calc.buyerOfferPrice} onChange={(e) => setCalc({ ...calc, buyerOfferPrice: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2" /></div>
            <button type="submit" className="col-span-2 rounded-xl bg-forest py-2.5 text-xs font-bold text-white">Explain Offer Fairness</button>
          </form>

          {analysis && (
            <div className="rounded-xl bg-warmwhite border border-slate-200 p-4 space-y-2 text-xs">
              <p className="font-bold text-forest">Suggested Negotiation Window: ₹{analysis.suggestedRangeMin}–₹{analysis.suggestedRangeMax}/kg</p>
              <p className="text-slate-700">{analysis.explanation}</p>
              <ul className="space-y-1 pt-2 border-t border-slate-200">
                {analysis.factors.map((f) => (
                  <li key={f.factor}><strong>{f.factor}:</strong> {f.impact}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function DemandHeatmapPage() {
  const [points, setPoints] = useState<{
    demandPoints: Array<{ id: string; type: string; label: string; product: string; qtyKg: number; pricePerKg: number; district: string; lat: number; lng: number }>;
    supplyPoints: Array<{ id: string; label: string; product: string; qtyKg: number; pricePerKg: number; district: string; lat: number; lng: number }>;
  }>({ demandPoints: [], supplyPoints: [] });
  const [productFilter, setProductFilter] = useState('');

  const load = async () => {
    const d = await apiFetch<typeof points>(`/intelligence/demand-heatmap?product=${encodeURIComponent(productFilter)}`);
    setPoints(d);
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <MapIcon className="h-6 w-6 text-forest" /> Agricultural Demand & Supply Heatmap
          </h1>
          <p className="text-sm text-slate-500">Visualize buyer demand clusters (amber) vs active farm supply (forest green) across Karnataka.</p>
        </div>
        <div className="flex gap-2">
          <input value={productFilter} onChange={(e) => setProductFilter(e.target.value)} placeholder="Filter by crop (Tomatoes, Onions...)" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button onClick={() => void load()} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">Filter Map</button>
        </div>
      </div>

      <DemoBanner text="Illustrative seeded demand & supply locations displayed on OpenStreetMap via Leaflet." />

      <div className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm">
        <div className="h-[460px] w-full rounded-xl overflow-hidden">
          <MapContainer center={[12.85, 77.3]} zoom={8} className="h-full w-full">
            <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {points.demandPoints.map((dp) => (
              <CircleMarker key={dp.id} center={[dp.lat, dp.lng]} radius={Math.min(22, Math.max(10, dp.qtyKg / 450))} pathOptions={{ color: '#D97706', fillColor: '#F59E0B', fillOpacity: 0.65 }}>
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold text-amber-800">{dp.type.replace(/_/g, ' ')}</p>
                    <p className="font-semibold">{dp.label}</p>
                    <p>{dp.product}: {dp.qtyKg.toLocaleString('en-IN')} kg @ ₹{dp.pricePerKg}/kg</p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
            {points.supplyPoints.map((sp) => (
              <CircleMarker key={sp.id} center={[sp.lat, sp.lng]} radius={11} pathOptions={{ color: '#1B4332', fillColor: '#40916C', fillOpacity: 0.75 }}>
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold text-forest">FARM SUPPLY</p>
                    <p className="font-semibold">{sp.label} ({sp.district})</p>
                    <p>{sp.product}: {sp.qtyKg.toLocaleString('en-IN')} kg @ ₹{sp.pricePerKg}/kg</p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}

export function QualityAssistantPage() {
  const { showToast } = useToast();
  const [configs, setConfigs] = useState<Array<{ cropType: string; idealAppearance: string; maturityCues: string; overgrowthRiskCue: string; preferredLengthCm?: [number, number]; preferredDiameterCm?: [number, number] }>>([]);
  const [assessments, setAssessments] = useState<Array<{
    id: string;
    imageUrl: string;
    cropType: string;
    colorAnalysis: string;
    sizeUniformity: string;
    defectObservations: string;
    preliminaryGrade: string;
    assessmentCategory: string;
    inspectionMethod: string;
    visualAppearance?: string;
    maturityIndicators?: string;
    overgrowthRisk?: string;
    marketAcceptanceJson?: string;
    confidenceNote: string;
    humanReviewStatus: string;
  }>>([]);
  const [cropType, setCropType] = useState('Bottle Gourd');
  const [lengthCm, setLengthCm] = useState('');
  const [diameterCm, setDiameterCm] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [maturityObservation, setMaturityObservation] = useState('SUITABLE');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const [a, c] = await Promise.all([
      apiFetch<{ assessments: typeof assessments }>('/intelligence/quality-assessments'),
      apiFetch<{ configs: typeof configs }>('/intelligence/crop-configs'),
    ]);
    setAssessments(a.assessments);
    setConfigs(c.configs);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleFileChange = (f: File | null) => {
    setFile(f);
    if (f) setPreviewUrl(URL.createObjectURL(f));
    else setPreviewUrl(null);
  };

  const activeCfg = configs.find((c) => c.cropType === cropType);

  const analyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('cropType', cropType);
      fd.append('maturityObservation', maturityObservation);
      if (lengthCm) fd.append('lengthCm', lengthCm);
      if (diameterCm) fd.append('diameterCm', diameterCm);
      if (weightGrams) fd.append('weightGrams', weightGrams);
      if (notes) fd.append('notes', notes);
      if (file) fd.append('image', file);
      await apiFetch('/intelligence/quality-analyze', { method: 'POST', body: fd });
      showToast('AgriGrade AI preliminary assessment & buyer compatibility saved!');
      setNotes('');
      handleFileChange(null);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const verifyManual = async (id: string) => {
    await apiFetch(`/intelligence/quality-assessments/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'VERIFIED' }) });
    showToast('Manual inspection confirmation recorded!');
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Camera className="h-6 w-6 text-forest" /> AgriGrade AI – Quality & Maturity Intelligence
        </h1>
        <p className="text-sm text-slate-500">Crop-specific visual checks, manual measurement entry, market acceptance prediction, and alternative buyer matching.</p>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
        <span>
          Transparency Notice: When no trained crop-specific CV model is attached, AgriGrade AI provides preliminary/experimental assessments combining crop rules and your manual measurements. Never treated as certified lab inspection or used for automatic rejection.
        </span>
      </div>

      <form onSubmit={analyze} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Crop Type (Crop-Specific Config)</label>
            <select value={cropType} onChange={(e) => setCropType(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold">
              <option>Bottle Gourd</option>
              <option>Tomatoes</option>
              <option>Red Onions</option>
              <option>Potatoes</option>
              <option>Mangoes</option>
              <option>Bananas</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Maturity Observation</label>
            <select value={maturityObservation} onChange={(e) => setMaturityObservation(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="SUITABLE">Suitable Maturity</option>
              <option value="UNDER_MATURE">Under-Mature</option>
              <option value="OVER_MATURE">Potentially Over-Mature / Woody</option>
              <option value="UNKNOWN">Not Sure (Inspect Manually)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Produce Photograph (Preview Supported)</label>
            <input type="file" accept="image/*" onChange={(e) => handleFileChange(e.target.files?.[0] || null)} className="w-full text-xs" />
          </div>
        </div>

        {activeCfg && (
          <div className="rounded-xl bg-forest-50 border border-forest-100 p-3 text-xs text-forest-800 space-y-1">
            <p><strong>{activeCfg.cropType} Inspection Guide:</strong> {activeCfg.idealAppearance}</p>
            <p><strong>Maturity Cues:</strong> {activeCfg.maturityCues} | <strong>Overgrowth Cue:</strong> {activeCfg.overgrowthRiskCue}</p>
          </div>
        )}

        <div className="grid sm:grid-cols-4 gap-3">
          <div><label className="block text-[11px] font-semibold mb-1">Manual Length (cm)</label><input type="number" step="0.5" placeholder="e.g. 32" value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
          <div><label className="block text-[11px] font-semibold mb-1">Manual Diameter (cm)</label><input type="number" step="0.5" placeholder="e.g. 7.5" value={diameterCm} onChange={(e) => setDiameterCm(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
          <div><label className="block text-[11px] font-semibold mb-1">Avg Weight (grams)</label><input type="number" placeholder="e.g. 750" value={weightGrams} onChange={(e) => setWeightGrams(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
          <div className="flex items-end"><button type="submit" disabled={submitting} className="w-full rounded-xl bg-forest py-2.5 text-xs font-bold text-white">{submitting ? 'Running AgriGrade...' : 'Run AgriGrade Assessment'}</button></div>
        </div>

        <input placeholder="Visual observations (e.g., straight tender green skin, minor surface scratches)..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />

        {previewUrl && (
          <div className="pt-2">
            <p className="text-xs font-semibold text-slate-600 mb-1">Image Preview:</p>
            <img src={previewUrl} alt="Upload preview" className="h-36 rounded-xl object-cover border border-slate-200" />
          </div>
        )}
      </form>

      <div className="space-y-4">
        {assessments.map((a) => {
          const market = a.marketAcceptanceJson
            ? (JSON.parse(a.marketAcceptanceJson) as {
                compatibilityPct: number;
                matchingRequirements: string[];
                failedRequirements: string[];
                possibleRejectionReasons: string[];
                alternativeBuyers: Array<{ channel: string; reason: string; route: string }>;
                recommendedNextAction: string;
              })
            : null;
          return (
            <div key={a.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden grid md:grid-cols-4">
              <img src={a.imageUrl} alt="Produce sample" className="w-full h-56 md:h-full object-cover bg-slate-100" />
              <div className="md:col-span-3 p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-extrabold text-base text-forest">{a.cropType} — {a.preliminaryGrade}</span>
                    <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">Method: {a.inspectionMethod}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <StatusBadge status={a.assessmentCategory} />
                    <StatusBadge status={a.humanReviewStatus} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 text-slate-700">
                  <p><strong>Visual & Color:</strong> {a.colorAnalysis}</p>
                  <p><strong>Size & Measurements:</strong> {a.sizeUniformity}</p>
                  <p><strong>Maturity & Overgrowth:</strong> {a.overgrowthRisk || a.maturityIndicators}</p>
                  <p><strong>Defects:</strong> {a.defectObservations}</p>
                </div>

                {market && (
                  <div className="rounded-xl bg-warmwhite border border-slate-200 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">Market Acceptance Prediction</span>
                      <span className="rounded-full bg-forest text-white px-2.5 py-0.5 font-bold">{market.compatibilityPct}% Buyer Fit</span>
                    </div>
                    {market.matchingRequirements.length > 0 && <p className="text-emerald-800"><strong>Matching Specs:</strong> {market.matchingRequirements.join(' ')}</p>}
                    {market.failedRequirements.length > 0 && <p className="text-red-700"><strong>Failed / Risk Specs:</strong> {market.failedRequirements.join(' ')}</p>}
                    <p><strong>Recommended Next Action:</strong> {market.recommendedNextAction}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {market.alternativeBuyers.map((ab) => (
                        <Link key={ab.channel} to={ab.route} className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-bold text-forest hover:bg-forest-50">
                          {ab.channel} →
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500 italic">{a.confidenceNote}</span>
                  {a.humanReviewStatus !== 'VERIFIED' && (
                    <button onClick={() => void verifyManual(a.id)} className="inline-flex items-center gap-1 rounded-lg bg-forest-50 text-forest px-3 py-1.5 font-bold">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Manual Inspection
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// NEW: AI Farm Digital Twin Page
export function FarmDigitalTwinPage() {
  const { showToast } = useToast();
  const [twins, setTwins] = useState<Array<{
    twin: { id: string; cropType: string; farmAreaAcres: number; sowingDate: string; expectedHarvestDate: string; soilType: string; irrigationType: string };
    scenarios: { conservativeKg: number; baselineKg: number; optimisticKg: number };
    daysUntilHarvest: number;
    weatherRisks: Array<{ district: string; title: string; severity: string; harvestAdvice: string }>;
    demandMatches: { openRequestsCount: number; futureDemandsCount: number; totalOpenDemandKg: number };
    planningSuggestions: string[];
    assumptions: string[];
    disclaimer: string;
  }>>([]);
  const [form, setForm] = useState({
    cropType: 'Tomatoes',
    farmAreaAcres: '4.5',
    sowingDate: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    expectedHarvestDate: new Date(Date.now() + 35 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    historicalYieldKgPerAcre: '3400',
    soilType: 'Red Sandy Loam',
    irrigationType: 'Drip Irrigation',
  });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ twins: typeof twins }>('/intelligence/digital-twin');
      setTwins(d.twins);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createTwin = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/intelligence/digital-twin', { method: 'POST', body: JSON.stringify(form) });
    showToast('Farm Digital Twin created & harvest scenarios simulated!');
    void load();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Cpu className="h-6 w-6 text-forest" /> AI Farm Digital Twin
        </h1>
        <p className="text-sm text-slate-500">Model your farm plot using acreage, sowing/harvest dates, soil, irrigation, historical yields, and weather risks.</p>
      </div>

      <DemoBanner text="Digital Twin simulations are transparent scenario estimates from farmer-supplied parameters and demo weather advisories, NOT scientifically validated agronomic guarantees." />

      <form onSubmit={createTwin} className="rounded-2xl bg-white border border-slate-200 p-6 grid sm:grid-cols-4 gap-3.5 items-end">
        <div><label className="block text-xs font-semibold mb-1">Crop Type</label><input required value={form.cropType} onChange={(e) => setForm({ ...form, cropType: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Farm Area (Acres)</label><input required type="number" step="0.5" value={form.farmAreaAcres} onChange={(e) => setForm({ ...form, farmAreaAcres: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Sowing Date</label><input required type="date" value={form.sowingDate} onChange={(e) => setForm({ ...form, sowingDate: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Expected Harvest</label><input required type="date" value={form.expectedHarvestDate} onChange={(e) => setForm({ ...form, expectedHarvestDate: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Historical Yield (kg/acre)</label><input required type="number" value={form.historicalYieldKgPerAcre} onChange={(e) => setForm({ ...form, historicalYieldKgPerAcre: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Soil Type</label><input required value={form.soilType} onChange={(e) => setForm({ ...form, soilType: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Irrigation</label><input required value={form.irrigationType} onChange={(e) => setForm({ ...form, irrigationType: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <button type="submit" className="rounded-xl bg-forest py-2.5 text-xs font-bold text-white">Simulate Digital Twin</button>
      </form>

      <div className="space-y-5">
        {twins.map((item) => (
          <div key={item.twin.id} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-forest">{item.twin.cropType} Digital Twin — {item.twin.farmAreaAcres} Acres</h3>
                <p className="text-xs text-slate-500">Soil: {item.twin.soilType} • Irrigation: {item.twin.irrigationType} • ~{item.daysUntilHarvest} days to harvest</p>
              </div>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
                Open Buyer Demand: {item.demandMatches.totalOpenDemandKg.toLocaleString('en-IN')} kg
              </span>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4"><p className="text-xs text-amber-800 font-semibold">Conservative Scenario</p><p className="text-xl font-extrabold text-amber-950 mt-1">{item.scenarios.conservativeKg.toLocaleString('en-IN')} kg</p></div>
              <div className="rounded-xl bg-forest-50 border border-forest-200 p-4"><p className="text-xs text-forest font-semibold">Baseline Expected Output</p><p className="text-xl font-extrabold text-forest mt-1">{item.scenarios.baselineKg.toLocaleString('en-IN')} kg</p></div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4"><p className="text-xs text-emerald-800 font-semibold">Optimistic Scenario</p><p className="text-xl font-extrabold text-emerald-950 mt-1">{item.scenarios.optimisticKg.toLocaleString('en-IN')} kg</p></div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-warmwhite p-4 border border-slate-100 space-y-1.5">
                <p className="font-bold text-slate-900">Planning Suggestions</p>
                {item.planningSuggestions.map((s) => <p key={s}>• {s}</p>)}
              </div>
              <div className="rounded-xl bg-warmwhite p-4 border border-slate-100 space-y-1.5">
                <p className="font-bold text-slate-900">Transparent Model Assumptions</p>
                {item.assumptions.map((a) => <p key={a}>• {a}</p>)}
              </div>
            </div>

            {item.weatherRisks.length > 0 && (
              <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-xs flex items-center gap-2 text-amber-950">
                <CloudRain className="h-4 w-4 text-amber-700 shrink-0" />
                <span><strong>Weather Risk ({item.weatherRisks[0].district}):</strong> {item.weatherRisks[0].title} — {item.weatherRisks[0].harvestAdvice}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
