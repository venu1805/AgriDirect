import React, { useEffect, useState } from 'react';
import {
  Handshake,
  Gavel,
  Users,
  ShoppingCart,
  CheckCircle2,
  XCircle,
  Plus,
  Sparkles,
  Star,
  CreditCard,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DemoBanner, EmptyState, LoadingSpinner, StatusBadge } from '../components/UI';

export function ProcurementRequestsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<Array<{
    id: string;
    title: string;
    productName: string;
    category: string;
    requiredQtyKg: number;
    targetPricePerKg: number;
    qualityGrade: string;
    deliveryLocation: string;
    district: string;
    deliveryByDate: string;
    paymentTerms: string;
    status: string;
    company: { companyName: string; industry: string };
  }>>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    productName: 'Tomatoes',
    category: 'Vegetables',
    requiredQtyKg: '2500',
    targetPricePerKg: '29',
    qualityGrade: 'Grade A',
    deliveryLocation: 'Bengaluru DC',
    deliveryByDate: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    paymentTerms: 'Net 7 Days',
  });

  const load = async () => {
    const d = await apiFetch<{ requests: typeof requests }>('/trade/procurement-requests');
    setRequests(d.requests);
  };

  useEffect(() => {
    void load();
  }, []);

  const createReq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/trade/procurement-requests', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      showToast('Procurement request published & matching farmers notified!');
      setShowForm(false);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const farmerRespond = async (reqItem: (typeof requests)[0]) => {
    try {
      await apiFetch('/trade/offers', {
        method: 'POST',
        body: JSON.stringify({
          procurementRequestId: reqItem.id,
          quantityKg: reqItem.requiredQtyKg,
          pricePerKg: reqItem.targetPricePerKg,
          message: `Farmer proposal to supply ${reqItem.requiredQtyKg} kg of ${reqItem.productName} at ₹${reqItem.targetPricePerKg}/kg.`,
        }),
      });
      showToast('Proposal submitted! Track it under Negotiations.');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {user?.role === 'FARMER' ? 'Buyer Procurement Opportunities' : 'Enterprise Procurement Requests'}
          </h1>
          <p className="text-sm text-slate-500">Live B2B bulk demand requirements open for direct farmer quotes.</p>
        </div>
        {user?.role === 'BUYER' && (
          <button onClick={() => setShowForm(!showForm)} className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
            <Plus className="h-4 w-4" /> Publish Request
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={createReq} className="rounded-2xl bg-white border border-slate-200 p-6 grid sm:grid-cols-3 gap-4">
          <input required placeholder="Title (e.g., 3 Tonnes Grade A Onions)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required placeholder="Product Name" value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Required Qty (kg)" value={form.requiredQtyKg} onChange={(e) => setForm({ ...form, requiredQtyKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Target Price (₹/kg)" value={form.targetPricePerKg} onChange={(e) => setForm({ ...form, targetPricePerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required placeholder="Delivery Location" value={form.deliveryLocation} onChange={(e) => setForm({ ...form, deliveryLocation: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input type="date" value={form.deliveryByDate} onChange={(e) => setForm({ ...form, deliveryByDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input placeholder="Payment Terms" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <div className="flex justify-end items-center">
            <button type="submit" className="rounded-xl bg-forest px-5 py-2 text-xs font-bold text-white">Submit Request</button>
          </div>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {requests.map((r) => (
          <div key={r.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-leaf uppercase">{r.company.companyName} • {r.company.industry}</p>
                <h3 className="font-bold text-slate-900 mt-0.5">{r.title}</h3>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-warmwhite p-3 text-xs">
              <div><p className="text-slate-500">Quantity</p><p className="font-bold">{r.requiredQtyKg.toLocaleString('en-IN')} kg</p></div>
              <div><p className="text-slate-500">Target Price</p><p className="font-bold text-forest">₹{r.targetPricePerKg}/kg</p></div>
              <div><p className="text-slate-500">Delivery By</p><p className="font-bold">{new Date(r.deliveryByDate).toLocaleDateString()}</p></div>
            </div>
            <p className="text-xs text-slate-500">Destination: {r.deliveryLocation} • Terms: {r.paymentTerms}</p>
            {user?.role === 'FARMER' && (
              <button onClick={() => void farmerRespond(r)} className="w-full rounded-xl bg-forest py-2 text-xs font-bold text-white hover:bg-forest-700">
                Submit Farmer Quote & Start Negotiation
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function NegotiationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [negotiations, setNegotiations] = useState<Array<{
    id: string;
    status: string;
    initialAskingPrice: number;
    currentPricePerKg: number;
    currentQtyKg: number;
    deliveryTerms: string;
    paymentTerms: string;
    product?: { name: string; variety: string };
    buyer: { companyName: string };
    farmer: { farmName: string };
    rounds: Array<{
      id: string;
      roundNumber: number;
      senderRole: string;
      pricePerKg: number;
      quantityKg: number;
      message?: string;
      fairnessAnalysisJson?: string;
      createdAt: string;
    }>;
    order?: { orderNumber: string };
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [counterDraft, setCounterDraft] = useState<Record<string, { price: string; qty: string; msg: string }>>({});

  const load = async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ negotiations: typeof negotiations }>('/trade/negotiations');
      setNegotiations(d.negotiations);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const submitCounter = async (negId: string, fallbackPrice: number, fallbackQty: number) => {
    const draft = counterDraft[negId] || { price: String(fallbackPrice), qty: String(fallbackQty), msg: '' };
    try {
      await apiFetch(`/trade/negotiations/${negId}/counter`, {
        method: 'POST',
        body: JSON.stringify({
          pricePerKg: Number(draft.price || fallbackPrice),
          quantityKg: Number(draft.qty || fallbackQty),
          message: draft.msg || `Counter-offer of ₹${draft.price || fallbackPrice}/kg for ${draft.qty || fallbackQty} kg`,
        }),
      });
      showToast('Counter-offer submitted with Price Fairness analysis!');
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const acceptDeal = async (negId: string) => {
    try {
      const res = await apiFetch<{ order: { orderNumber: string } }>(`/trade/negotiations/${negId}/accept`, {
        method: 'POST',
      });
      showToast(`Deal Accepted! Purchase Order ${res.order.orderNumber} created.`);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const rejectDeal = async (negId: string) => {
    await apiFetch(`/trade/negotiations/${negId}/reject`, { method: 'POST' });
    showToast('Negotiation closed');
    void load();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Handshake className="h-6 w-6 text-forest" /> Direct B2B Negotiations
        </h1>
        <p className="text-sm text-slate-500">Transparent counter-offer history, AI Price Fairness insights, and instant purchase order generation.</p>
      </div>

      <DemoBanner text="AI Price Fairness Explainer references seeded market ranges and never forces prices or auto-rejects offers." />

      {negotiations.length === 0 ? (
        <EmptyState title="No active negotiations" description="Explore the Marketplace or Procurement Requests to start a direct negotiation." />
      ) : (
        <div className="space-y-5">
          {negotiations.map((n) => {
            const lastRound = n.rounds[n.rounds.length - 1];
            const fairness = lastRound?.fairnessAnalysisJson
              ? (JSON.parse(lastRound.fairnessAnalysisJson) as { explanation: string; suggestedRangeMin: number; suggestedRangeMax: number })
              : null;
            const draft = counterDraft[n.id] || {
              price: String(n.currentPricePerKg),
              qty: String(n.currentQtyKg),
              msg: '',
            };

            return (
              <div key={n.id} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {n.product?.name || 'Direct Produce Contract'} • {n.farmer.farmName} ↔ {n.buyer.companyName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Initial Asking: ₹{n.initialAskingPrice}/kg • Current Offer: <strong className="text-forest">₹{n.currentPricePerKg}/kg</strong> for <strong>{n.currentQtyKg} kg</strong> (Total {formatINR(n.currentPricePerKg * n.currentQtyKg)})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={n.status} />
                    {n.order && <span className="text-xs font-bold text-forest bg-forest-50 px-2.5 py-1 rounded-lg">Order {n.order.orderNumber}</span>}
                  </div>
                </div>

                {/* Rounds Timeline */}
                <div className="space-y-2">
                  {n.rounds.map((r) => (
                    <div key={r.id} className={`rounded-xl p-3 text-xs border ${r.senderRole === 'FARMER' ? 'bg-forest-50/70 border-forest-100' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="flex items-center justify-between font-bold">
                        <span>Round {r.roundNumber} — {r.senderRole}</span>
                        <span>₹{r.pricePerKg}/kg × {r.quantityKg} kg ({formatINR(r.pricePerKg * r.quantityKg)})</span>
                      </div>
                      {r.message && <p className="text-slate-700 mt-1">{r.message}</p>}
                      <p className="text-[10px] text-slate-400 mt-1">{new Date(r.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>

                {fairness && (
                  <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3.5 text-xs text-amber-950">
                    <p className="font-bold flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-amber-700" /> AI Price Fairness Explainer (Demo Reference Range: ₹{fairness.suggestedRangeMin}–₹{fairness.suggestedRangeMax}/kg)</p>
                    <p className="mt-1">{fairness.explanation}</p>
                  </div>
                )}

                {n.status === 'ACTIVE' && (user?.role === 'FARMER' || user?.role === 'BUYER') && (
                  <div className="pt-2 border-t border-slate-100 grid sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Counter Price (₹/kg)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={draft.price}
                        onChange={(e) => setCounterDraft({ ...counterDraft, [n.id]: { ...draft, price: e.target.value } })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Quantity (kg)</label>
                      <input
                        type="number"
                        value={draft.qty}
                        onChange={(e) => setCounterDraft({ ...counterDraft, [n.id]: { ...draft, qty: e.target.value } })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Note</label>
                      <input
                        placeholder="Terms / message"
                        value={draft.msg}
                        onChange={(e) => setCounterDraft({ ...counterDraft, [n.id]: { ...draft, msg: e.target.value } })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => void submitCounter(n.id, n.currentPricePerKg, n.currentQtyKg)}
                        className="flex-1 rounded-xl border border-forest text-forest px-3 py-2 text-xs font-bold hover:bg-forest-50"
                      >
                        Counter
                      </button>
                      <button
                        onClick={() => void acceptDeal(n.id)}
                        className="flex-1 rounded-xl bg-forest text-white px-3 py-2 text-xs font-bold hover:bg-forest-700"
                      >
                        Accept Deal
                      </button>
                      <button
                        onClick={() => void rejectDeal(n.id)}
                        className="rounded-xl border border-red-200 text-red-700 px-2.5 py-2 text-xs font-bold"
                        title="Reject"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ReverseAuctionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'BUYER_PROCUREMENT' | 'FARMER_LOT'>('BUYER_PROCUREMENT');
  const [auctions, setAuctions] = useState<Array<{
    id: string;
    title: string;
    totalQtyKg: number;
    remainingQtyKg: number;
    reservePricePerKg: number;
    minBidQtyKg: number;
    status: string;
    endsAt: string;
    product: { id: string; name: string; qualityGrade: string };
    farmer: { userId: string; farmName: string; district: string };
    bids: Array<{
      id: string;
      pricePerKg: number;
      requestedQtyKg: number;
      allocatedQtyKg: number;
      paymentTerms: string;
      deliveryTerms: string;
      status: string;
      company: { companyName: string; user: { reputationRecord?: { overallScore: number } } };
    }>;
  }>>([]);
  const [buyerAuctions, setBuyerAuctions] = useState<Array<{
    id: string;
    title: string;
    cropName: string;
    requiredQtyKg: number;
    maxBudgetPerKg: number;
    totalMaxBudget: number;
    deliveryLocation: string;
    deliveryDeadline: string;
    qualityRequirements: string;
    selectionCriteria: string;
    closingTime: string;
    status: string;
    company: { userId: string; companyName: string };
    bids: Array<{
      id: string;
      offeredPricePerKg: number;
      offeredQtyKg: number;
      qualityGrade: string;
      compositeScore: number;
      notes?: string;
      status: string;
      farmer: { farmName: string; district: string; user: { reputationRecord?: { overallScore: number } } };
    }>;
  }>>([]);

  const [myProducts, setMyProducts] = useState<Array<{ id: string; name: string; availableQtyKg: number }>>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newAuc, setNewAuc] = useState({ productId: '', title: '', totalQtyKg: '2000', reservePricePerKg: '25', minBidQtyKg: '500' });
  const [newBuyerAuc, setNewBuyerAuc] = useState({
    title: '',
    cropName: 'Tomatoes',
    requiredQtyKg: '3000',
    maxBudgetPerKg: '30',
    deliveryLocation: 'Bengaluru DC',
    qualityRequirements: 'Grade A, suitable maturity, ventilated crates',
    selectionCriteria: 'BALANCED',
    deliveryDeadline: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    closingTime: new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString().slice(0, 10),
  });
  const [bidForm, setBidForm] = useState<Record<string, { price: string; qty: string; grade?: string }>>({});

  const load = async () => {
    const [d, bd] = await Promise.all([
      apiFetch<{ auctions: typeof auctions }>('/trade/auctions'),
      apiFetch<{ auctions: typeof buyerAuctions }>('/trade/buyer-auctions'),
    ]);
    setAuctions(d.auctions);
    setBuyerAuctions(bd.auctions);
    if (user?.role === 'FARMER') {
      const mp = await apiFetch<{ products: typeof myProducts }>('/marketplace/my-products');
      setMyProducts(mp.products);
      if (mp.products[0]) setNewAuc((prev) => ({ ...prev, productId: prev.productId || mp.products[0].id }));
    }
  };

  useEffect(() => {
    void load();
  }, [user?.role]);

  const createAuction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/trade/auctions', { method: 'POST', body: JSON.stringify(newAuc) });
      showToast('Farmer lot auction published!');
      setShowCreate(false);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const createBuyerAuction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/trade/buyer-auctions', { method: 'POST', body: JSON.stringify(newBuyerAuc) });
      showToast('Buyer procurement reverse auction published!');
      setShowCreate(false);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const placeBid = async (auctionId: string, reserve: number, minQty: number) => {
    const b = bidForm[auctionId] || { price: String(reserve + 1), qty: String(minQty) };
    try {
      await apiFetch(`/trade/auctions/${auctionId}/bids`, {
        method: 'POST',
        body: JSON.stringify({ pricePerKg: Number(b.price), requestedQtyKg: Number(b.qty) }),
      });
      showToast('Competitive bid submitted!');
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const placeFarmerBid = async (auctionId: string, ceiling: number, reqQty: number) => {
    const b = bidForm[auctionId] || { price: String(Math.max(1, ceiling - 2)), qty: String(reqQty), grade: 'Grade A' };
    try {
      await apiFetch(`/trade/buyer-auctions/${auctionId}/bids`, {
        method: 'POST',
        body: JSON.stringify({ offeredPricePerKg: Number(b.price), offeredQtyKg: Number(b.qty), qualityGrade: b.grade || 'Grade A' }),
      });
      showToast('Farmer bid scored and submitted!');
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const awardBuyerAuction = async (auctionId: string, bidId: string) => {
    try {
      const res = await apiFetch<{ order: { orderNumber: string } }>(`/trade/buyer-auctions/${auctionId}/bids/${bidId}/award`, {
        method: 'POST',
      });
      showToast(`Reverse auction awarded! Order ${res.order.orderNumber} created.`);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const respondBid = async (auctionId: string, bidId: string, action: 'ACCEPT' | 'REJECT' | 'COUNTER') => {
    try {
      await apiFetch(`/trade/auctions/${auctionId}/bids/${bidId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      showToast(action === 'ACCEPT' ? 'Bid accepted & order created! Inventory allocated.' : `Bid ${action.toLowerCase()}ed`);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Gavel className="h-6 w-6 text-forest" /> Reverse Auctions (Buyer & Farmer)
          </h1>
          <p className="text-sm text-slate-500">Fair multi-criteria winner selection (price + quality + reliability) and competitive lot bidding.</p>
        </div>
        {(user?.role === 'FARMER' || user?.role === 'BUYER') && (
          <button onClick={() => setShowCreate(!showCreate)} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
            + Launch {user?.role === 'BUYER' ? 'Buyer Reverse Auction' : 'Farmer Lot Auction'}
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setTab('BUYER_PROCUREMENT')}
          className={`rounded-xl px-4 py-2 text-xs font-bold border ${tab === 'BUYER_PROCUREMENT' ? 'bg-forest text-white border-forest' : 'bg-white text-slate-700 border-slate-200'}`}
        >
          Buyer-Led Procurement Auctions ({buyerAuctions.length})
        </button>
        <button
          onClick={() => setTab('FARMER_LOT')}
          className={`rounded-xl px-4 py-2 text-xs font-bold border ${tab === 'FARMER_LOT' ? 'bg-forest text-white border-forest' : 'bg-white text-slate-700 border-slate-200'}`}
        >
          Farmer-Led Lot Auctions ({auctions.length})
        </button>
      </div>

      {showCreate && user?.role === 'BUYER' && (
        <form onSubmit={createBuyerAuction} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-3 gap-3 text-sm">
          <input required placeholder="Auction Title" value={newBuyerAuc.title} onChange={(e) => setNewBuyerAuc({ ...newBuyerAuc, title: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2" />
          <input required placeholder="Crop Name" value={newBuyerAuc.cropName} onChange={(e) => setNewBuyerAuc({ ...newBuyerAuc, cropName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2" />
          <input required type="number" placeholder="Required Qty (kg)" value={newBuyerAuc.requiredQtyKg} onChange={(e) => setNewBuyerAuc({ ...newBuyerAuc, requiredQtyKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2" />
          <input required type="number" placeholder="Max Ceiling ₹/kg" value={newBuyerAuc.maxBudgetPerKg} onChange={(e) => setNewBuyerAuc({ ...newBuyerAuc, maxBudgetPerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2" />
          <select value={newBuyerAuc.selectionCriteria} onChange={(e) => setNewBuyerAuc({ ...newBuyerAuc, selectionCriteria: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2">
            <option value="BALANCED">Balanced (Price 40% / Quality 35% / Trust 25%)</option>
            <option value="HIGHEST_QUALITY">Quality Priority (Quality 50% / Trust 25% / Price 25%)</option>
            <option value="LOWEST_PRICE">Lowest Price Priority (Price 65% / Quality 20%)</option>
          </select>
          <input required placeholder="Delivery Location" value={newBuyerAuc.deliveryLocation} onChange={(e) => setNewBuyerAuc({ ...newBuyerAuc, deliveryLocation: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2" />
          <input required placeholder="Quality Requirements" value={newBuyerAuc.qualityRequirements} onChange={(e) => setNewBuyerAuc({ ...newBuyerAuc, qualityRequirements: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2" />
          <button type="submit" className="sm:col-span-3 rounded-xl bg-forest text-white text-xs font-bold py-2.5">Publish Buyer Procurement Reverse Auction</button>
        </form>
      )}

      {showCreate && user?.role === 'FARMER' && (
        <form onSubmit={createAuction} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-3 gap-3">
          <select value={newAuc.productId} onChange={(e) => setNewAuc({ ...newAuc, productId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            {myProducts.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.availableQtyKg} kg avail)</option>
            ))}
          </select>
          <input required placeholder="Auction Title" value={newAuc.title} onChange={(e) => setNewAuc({ ...newAuc, title: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Total Qty (kg)" value={newAuc.totalQtyKg} onChange={(e) => setNewAuc({ ...newAuc, totalQtyKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Reserve ₹/kg" value={newAuc.reservePricePerKg} onChange={(e) => setNewAuc({ ...newAuc, reservePricePerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-forest text-white text-xs font-bold py-2">Publish Farmer Lot Auction</button>
        </form>
      )}

      {tab === 'BUYER_PROCUREMENT' ? (
        <div className="space-y-5">
          {buyerAuctions.map((ba) => {
            const isOwner = user?.id === ba.company.userId;
            const bf = bidForm[ba.id] || { price: String(Math.max(1, ba.maxBudgetPerKg - 2)), qty: String(ba.requiredQtyKg), grade: 'Grade A' };
            return (
              <div key={ba.id} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-earth uppercase">{ba.company.companyName} • Criteria: {ba.selectionCriteria}</span>
                    <h3 className="text-lg font-bold text-slate-900">{ba.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Need: <strong>{ba.requiredQtyKg} kg {ba.cropName}</strong> • Max Ceiling: <strong>₹{ba.maxBudgetPerKg}/kg</strong> ({formatINR(ba.totalMaxBudget)}) • Deliver to {ba.deliveryLocation}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Quality Specs: {ba.qualityRequirements} • Closes: {new Date(ba.closingTime).toLocaleDateString()}</p>
                  </div>
                  <StatusBadge status={ba.status} />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-y border-slate-200 text-slate-500 uppercase">
                      <tr><th className="p-3">Farmer</th><th className="p-3">Offer ₹/kg</th><th className="p-3">Qty</th><th className="p-3">Grade</th><th className="p-3">Composite Score</th><th className="p-3">Status</th>{isOwner && <th className="p-3">Award</th>}</tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ba.bids.map((b) => (
                        <tr key={b.id}>
                          <td className="p-3 font-bold">{b.farmer.farmName} ({b.farmer.district})</td>
                          <td className="p-3 font-bold text-forest">₹{b.offeredPricePerKg}/kg</td>
                          <td className="p-3">{b.offeredQtyKg} kg</td>
                          <td className="p-3">{b.qualityGrade}</td>
                          <td className="p-3 font-extrabold text-forest">{b.compositeScore}/100</td>
                          <td className="p-3"><StatusBadge status={b.status} /></td>
                          {isOwner && (
                            <td className="p-3">
                              {ba.status === 'OPEN' && b.status === 'SUBMITTED' && (
                                <button onClick={() => void awardBuyerAuction(ba.id, b.id)} className="rounded-lg bg-forest text-white px-3 py-1 font-bold">Award Contract</button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {user?.role === 'FARMER' && ba.status === 'OPEN' && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-3 items-end">
                    <div><label className="block text-[11px] font-semibold mb-1">Offer ₹/kg (Max ₹{ba.maxBudgetPerKg})</label><input type="number" step="0.5" value={bf.price} onChange={(e) => setBidForm({ ...bidForm, [ba.id]: { ...bf, price: e.target.value } })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm w-36" /></div>
                    <div><label className="block text-[11px] font-semibold mb-1">Supply Qty (kg)</label><input type="number" value={bf.qty} onChange={(e) => setBidForm({ ...bidForm, [ba.id]: { ...bf, qty: e.target.value } })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm w-32" /></div>
                    <div><label className="block text-[11px] font-semibold mb-1">Grade</label><select value={bf.grade || 'Grade A'} onChange={(e) => setBidForm({ ...bidForm, [ba.id]: { ...bf, grade: e.target.value } })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option>Grade A</option><option>Export Grade</option><option>Grade B</option></select></div>
                    <button onClick={() => void placeFarmerBid(ba.id, ba.maxBudgetPerKg, ba.requiredQtyKg)} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">Submit Farmer Bid</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-5">
          {auctions.map((a) => {
            const isOwner = user?.id === a.farmer.userId;
            const bf = bidForm[a.id] || { price: String(a.reservePricePerKg + 1), qty: String(a.minBidQtyKg) };
            return (
              <div key={a.id} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-leaf uppercase">{a.farmer.farmName} • {a.farmer.district}</span>
                    <h3 className="text-lg font-bold text-slate-900">{a.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Total Lot: {a.totalQtyKg} kg • <strong>Remaining Unallocated: {a.remainingQtyKg} kg</strong> • Reserve: ₹{a.reservePricePerKg}/kg
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-y border-slate-200 text-slate-500 uppercase">
                      <tr><th className="p-3">Buyer Company</th><th className="p-3">Bid Price</th><th className="p-3">Requested Qty</th><th className="p-3">Terms</th><th className="p-3">Reliability</th><th className="p-3">Status</th>{isOwner && <th className="p-3">Action</th>}</tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {a.bids.map((b) => (
                        <tr key={b.id}>
                          <td className="p-3 font-bold text-slate-900">{b.company.companyName}</td>
                          <td className="p-3 font-bold text-forest">₹{b.pricePerKg}/kg</td>
                          <td className="p-3">{b.requestedQtyKg} kg {b.allocatedQtyKg > 0 && `(Allocated: ${b.allocatedQtyKg} kg)`}</td>
                          <td className="p-3">{b.paymentTerms} • {b.deliveryTerms}</td>
                          <td className="p-3">{b.company.user.reputationRecord?.overallScore?.toFixed(1) || '4.7'}/5</td>
                          <td className="p-3"><StatusBadge status={b.status} /></td>
                          {isOwner && (
                            <td className="p-3 flex gap-1.5">
                              {b.status === 'SUBMITTED' && a.remainingQtyKg > 0 && (
                                <>
                                  <button onClick={() => void respondBid(a.id, b.id, 'ACCEPT')} className="rounded-lg bg-forest text-white px-2.5 py-1 font-bold">Accept</button>
                                  <button onClick={() => void respondBid(a.id, b.id, 'COUNTER')} className="rounded-lg border border-amber-300 text-amber-800 px-2 py-1 font-bold">Counter</button>
                                  <button onClick={() => void respondBid(a.id, b.id, 'REJECT')} className="rounded-lg border border-red-200 text-red-700 px-2 py-1 font-bold">Reject</button>
                                </>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {user?.role === 'BUYER' && a.remainingQtyKg > 0 && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-3 items-end">
                    <div><label className="block text-[11px] font-semibold text-slate-600 mb-1">Bid ₹/kg</label><input type="number" value={bf.price} onChange={(e) => setBidForm({ ...bidForm, [a.id]: { ...bf, price: e.target.value } })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm w-32" /></div>
                    <div><label className="block text-[11px] font-semibold text-slate-600 mb-1">Required Qty (kg)</label><input type="number" value={bf.qty} onChange={(e) => setBidForm({ ...bidForm, [a.id]: { ...bf, qty: e.target.value } })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm w-36" /></div>
                    <button onClick={() => void placeBid(a.id, a.reservePricePerKg, a.minBidQtyKg)} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">Submit Competitive Bid</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function GroupProcurementPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [groups, setGroups] = useState<Array<{
    id: string;
    title: string;
    productName: string;
    targetQtyKg: number;
    allocatedQtyKg: number;
    targetPricePerKg: number;
    qualityGrade: string;
    status: string;
    company: { companyName: string; userId: string };
    contributions: Array<{ id: string; contributedQtyKg: number; pricePerKg: number; status: string; farmer: { farmName: string; district: string } }>;
  }>>([]);
  const [pledgeQty, setPledgeQty] = useState<Record<string, string>>({});

  const load = async () => {
    const d = await apiFetch<{ groupProcurements: typeof groups }>('/trade/group-procurements');
    setGroups(d.groupProcurements);
  };

  useEffect(() => {
    void load();
  }, []);

  const contribute = async (id: string, price: number) => {
    try {
      await apiFetch(`/trade/group-procurements/${id}/contribute`, {
        method: 'POST',
        body: JSON.stringify({ contributedQtyKg: Number(pledgeQty[id] || 1000), pricePerKg: price }),
      });
      showToast('Farm contribution pledged to Group Procurement pool!');
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const convertOrders = async (id: string) => {
    try {
      await apiFetch(`/trade/group-procurements/${id}/convert-orders`, { method: 'POST' });
      showToast('Individual farmer orders generated from Group Procurement!');
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Users className="h-6 w-6 text-forest" /> Smart Group Procurement
        </h1>
        <p className="text-sm text-slate-500">Multiple farmers pool stock to fulfil enterprise bulk orders while keeping every contribution individually traceable.</p>
      </div>

      <div className="space-y-5">
        {groups.map((g) => {
          const pct = Math.min(100, Math.round((g.allocatedQtyKg / Math.max(g.targetQtyKg, 1)) * 100));
          return (
            <div key={g.id} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-leaf uppercase">{g.company.companyName}</p>
                  <h3 className="text-lg font-bold text-slate-900">{g.title}</h3>
                </div>
                <StatusBadge status={g.status} />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>Pooled Progress: {g.allocatedQtyKg.toLocaleString('en-IN')} / {g.targetQtyKg.toLocaleString('en-IN')} kg ({pct}%)</span>
                  <span className="text-forest">Target: ₹{g.targetPricePerKg}/kg</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-leaf rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                {g.contributions.map((c) => (
                  <div key={c.id} className="rounded-xl bg-warmwhite border border-slate-200 p-3 text-xs">
                    <p className="font-bold text-slate-900">{c.farmer.farmName}</p>
                    <p className="text-slate-500">{c.farmer.district}</p>
                    <p className="mt-1 font-bold text-forest">{c.contributedQtyKg} kg @ ₹{c.pricePerKg}/kg</p>
                  </div>
                ))}
              </div>

              {user?.role === 'FARMER' && g.status !== 'CONVERTED_TO_ORDERS' && (
                <div className="flex gap-2 items-center pt-2">
                  <input
                    type="number"
                    placeholder="Qty to contribute (kg)"
                    value={pledgeQty[g.id] || '1500'}
                    onChange={(e) => setPledgeQty({ ...pledgeQty, [g.id]: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm w-48"
                  />
                  <button onClick={() => void contribute(g.id, g.targetPricePerKg)} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
                    Join & Pledge Stock
                  </button>
                </div>
              )}

              {user?.id === g.company.userId && g.status !== 'CONVERTED_TO_ORDERS' && (
                <button onClick={() => void convertOrders(g.id)} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
                  Confirm Pool & Generate Individual Farmer Orders
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OrdersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Array<{
    id: string;
    orderNumber: string;
    quantityKg: number;
    agreedPricePerKg: number;
    totalValue: number;
    status: string;
    deliveryAddress: string;
    farmer: { farmName: string; userId: string };
    buyer: { companyName: string; userId: string };
    product?: { name: string };
    payments: Array<{ status: string; transactionRef: string }>;
    reviews: Array<{ reviewerId: string; rating: number }>;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [reviewOrder, setReviewOrder] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ orders: typeof orders }>('/trade/orders');
      setOrders(d.orders);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateStatus = async (id: string, status: string) => {
    await apiFetch(`/trade/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    showToast(`Order status updated to ${status}`);
    void load();
  };

  const payDemoOrder = async (id: string) => {
    try {
      const res = await apiFetch<{ payment: { transactionRef: string } }>(`/trust/orders/${id}/pay`, { method: 'POST', body: JSON.stringify({ method: 'DEMO_UPI_ESCROW' }) });
      showToast(`Demo payment completed! Ref: ${res.payment.transactionRef}`);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const submitReview = async (orderId: string) => {
    try {
      await apiFetch('/trust/reviews', {
        method: 'POST',
        body: JSON.stringify({ orderId, rating, comment }),
      });
      showToast('Two-way reliability review recorded!');
      setReviewOrder(null);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <ShoppingCart className="h-6 w-6 text-forest" /> Orders & Contract Fulfilment
        </h1>
        <p className="text-sm text-slate-500">Track lifecycle from Confirmed → Preparing → Dispatched → In Transit → Delivered, demo payments, and reviews.</p>
      </div>

      <div className="space-y-4">
        {orders.map((o) => {
          const isPaid = o.payments.some((p) => p.status === 'COMPLETED');
          const alreadyReviewed = o.reviews.some((r) => r.reviewerId === user?.id);

          return (
            <div key={o.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-base font-extrabold text-forest">{o.orderNumber} — {o.product?.name || 'Produce'}</p>
                  <p className="text-xs text-slate-500">
                    {o.farmer.farmName} → {o.buyer.companyName} ({o.deliveryAddress})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={o.status} />
                  {isPaid && <StatusBadge status="PAID" />}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 rounded-xl bg-warmwhite p-3 text-xs">
                <div><span className="text-slate-500">Quantity:</span> <strong>{o.quantityKg} kg</strong></div>
                <div><span className="text-slate-500">Agreed Price:</span> <strong>₹{o.agreedPricePerKg}/kg</strong></div>
                <div><span className="text-slate-500">Total Value:</span> <strong className="text-forest">{formatINR(o.totalValue)}</strong></div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {(user?.role === 'FARMER' || user?.role === 'LOGISTICS' || user?.role === 'ADMIN') && o.status !== 'DELIVERED' && (
                  <select
                    value={o.status}
                    onChange={(e) => void updateStatus(o.id, e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="PREPARING">Preparing</option>
                    <option value="DISPATCHED">Dispatched</option>
                    <option value="IN_TRANSIT">In Transit</option>
                    <option value="DELIVERED">Delivered</option>
                  </select>
                )}

                {user?.role === 'BUYER' && !isPaid && (
                  <button onClick={() => void payDemoOrder(o.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-1.5 text-xs font-bold text-white">
                    <CreditCard className="h-3.5 w-3.5" /> Pay (Demo Mode)
                  </button>
                )}

                {!alreadyReviewed && (user?.role === 'FARMER' || user?.role === 'BUYER') && (
                  <button onClick={() => setReviewOrder(reviewOrder === o.id ? null : o.id)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700">
                    <Star className="h-3.5 w-3.5 text-amber-500" /> Leave Review
                  </button>
                )}
              </div>

              {reviewOrder === o.id && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-wrap gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Rating (1-5)</label>
                    <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                      <option value={5}>5 - Excellent</option>
                      <option value={4}>4 - Good</option>
                      <option value={3}>3 - Average</option>
                      <option value={2}>2 - Below Expectations</option>
                    </select>
                  </div>
                  <input
                    placeholder="Comment on fulfilment, quality, or payment..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button onClick={() => void submitReview(o.id)} className="rounded-lg bg-forest px-4 py-1.5 text-xs font-bold text-white">
                    Submit Review
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
