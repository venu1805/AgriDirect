import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  FileBadge,
  QrCode,
  Wallet,
  AlertOctagon,
  MessageSquare,
  Bell,
  Bot,
  Settings,
  BarChart3,
  Send,
  Mic,
  Volume2,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DemoBanner, LoadingSpinner, StatusBadge } from '../components/UI';

// --- Digital Farm Passport (Public & Farmer View) ---
export function PublicPassportPage() {
  const { code } = useParams();
  const [passport, setPassport] = useState<{
    passportCode: string;
    publicSummary: string;
    farmName: string;
    farmerName: string;
    verificationStatus: string;
    district?: string;
    state?: string;
    farmSizeAcres?: number;
    mainCrops?: string;
    completedTransactionsCount?: number;
    reputation?: { overallScore: number; fulfilmentRate: number };
    certifications?: Array<{ name: string; issuer: string; status: string }>;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ passport: NonNullable<typeof passport> }>(`/trust/passport/${code}`)
      .then((d) => setPassport(d.passport))
      .catch((e) => setError((e as Error).message));
  }, [code]);

  if (error) return <div className="max-w-xl mx-auto p-8 text-center text-red-700 font-semibold">{error}</div>;
  if (!passport) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-warmwhite py-10 px-4">
      <div className="max-w-2xl mx-auto rounded-3xl bg-white border border-slate-200 p-8 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-leaf">Digital Farm Passport • {passport.passportCode}</p>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{passport.farmName}</h1>
            <p className="text-sm text-slate-600">{passport.farmerName} • {passport.district}, {passport.state}</p>
          </div>
          <StatusBadge status={passport.verificationStatus} />
        </div>
        <p className="text-sm text-slate-700 bg-warmwhite p-4 rounded-2xl border border-slate-100">{passport.publicSummary}</p>
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Farm Size</p><p className="font-bold text-slate-900">{passport.farmSizeAcres ?? 'Private'} Acres</p></div>
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Completed Trades</p><p className="font-bold text-forest">{passport.completedTransactionsCount ?? 0}</p></div>
          <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Reliability Score</p><p className="font-bold text-forest">{passport.reputation?.overallScore?.toFixed(1) || '4.7'}/5</p></div>
        </div>
        {passport.mainCrops && <p className="text-xs text-slate-600"><strong>Cultivated Crops:</strong> {passport.mainCrops}</p>}
        {passport.certifications && passport.certifications.length > 0 && (
          <div>
            <p className="text-xs font-bold text-slate-800 mb-2">Authorized Certifications (Separate from Platform Verification)</p>
            <div className="flex flex-wrap gap-2">
              {passport.certifications.map((c, idx) => (
                <span key={idx} className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                  {c.name} — {c.issuer}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function FarmerPassportPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const passportCode = user?.farmerProfile?.farmPassport?.passportCode || 'AGRI-FP-1001';
  const [summary, setSummary] = useState('');
  const [isPublic, setIsPublic] = useState(true);

  useEffect(() => {
    apiFetch<{ farmer: { farmPassport?: { publicSummary: string; isPublic: boolean } } }>('/trust/my-passport')
      .then((d) => {
        if (d.farmer?.farmPassport) {
          setSummary(d.farmer.farmPassport.publicSummary);
          setIsPublic(d.farmer.farmPassport.isPublic);
        }
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    await apiFetch('/trust/my-passport', {
      method: 'PUT',
      body: JSON.stringify({ publicSummary: summary, isPublic }),
    });
    showToast('Farm Passport public access settings saved!');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <FileBadge className="h-6 w-6 text-forest" /> Digital Farm Passport
        </h1>
        <p className="text-sm text-slate-500">Verified digital farm identity. Only fields you authorize appear on the public verification page.</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col items-center text-center space-y-3">
          <QRCodeSVG value={`${window.location.origin}/passport/${passportCode}`} size={180} />
          <p className="font-bold text-sm text-forest">{passportCode}</p>
          <Link to={`/passport/${passportCode}`} className="rounded-xl bg-forest-50 text-forest px-4 py-2 text-xs font-bold hover:bg-forest-100">
            Open Public Verification Page →
          </Link>
        </div>

        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="font-bold text-slate-900">Public Authorization Controls</h2>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            Allow public QR verification access
          </label>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Public Farm Summary</label>
            <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <button onClick={() => void save()} className="rounded-xl bg-forest px-5 py-2.5 text-xs font-bold text-white">
            Save Passport Settings
          </button>
        </div>
      </div>
    </div>
  );
}

// --- QR Product Traceability ---
export function PublicTracePage() {
  const { token } = useParams();
  const [trace, setTrace] = useState<{
    batchCode: string;
    quantityKg: number;
    harvestDate: string;
    storageLocation: string;
    storageTempC?: number;
    qualityStatus: string;
    productName: string;
    variety: string;
    qualityGrade: string;
    isOrganic: boolean;
    imageUrl?: string;
    farmName: string;
    district: string;
    state: string;
    verificationStatus: string;
    scanCount: number;
    certifications: Array<{ name: string; issuer: string }>;
    preliminaryQualityReports?: Array<{ preliminaryGrade: string; assessmentCategory: string; inspectionMethod: string; humanReviewStatus: string }>;
    transportationJourney?: {
      orderNumber: string;
      pickupLocation: string;
      destination: string;
      deliveryStatus: string;
      vehicleNumber: string;
      estimatedArrival?: string;
      isSimulatedGps: boolean;
    } | null;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ traceability: NonNullable<typeof trace> }>(`/trust/trace/${token}`).then((d) => setTrace(d.traceability));
  }, [token]);

  if (!trace) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-warmwhite py-8 px-4">
      <div className="max-w-lg mx-auto rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-md">
        {trace.imageUrl && <img src={trace.imageUrl} alt={trace.productName} className="w-full h-48 object-cover" />}
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-leaf">Batch {trace.batchCode}</span>
            <StatusBadge status={trace.verificationStatus} />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">{trace.productName} ({trace.variety})</h1>
          <p className="text-sm text-slate-600">Grown at <strong>{trace.farmName}</strong> • {trace.district}, {trace.state}</p>
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-warmwhite p-4 text-xs">
            <div><p className="text-slate-500">Harvest Date</p><p className="font-bold">{new Date(trace.harvestDate).toLocaleDateString()}</p></div>
            <div><p className="text-slate-500">Quality Grade</p><p className="font-bold">{trace.qualityGrade}</p></div>
            <div><p className="text-slate-500">Batch Volume</p><p className="font-bold">{trace.quantityKg} kg</p></div>
            <div><p className="text-slate-500">Storage</p><p className="font-bold">{trace.storageLocation} ({trace.storageTempC ?? 14}°C)</p></div>
            <div><p className="text-slate-500">Quality Status</p><p className="font-bold">{trace.qualityStatus}</p></div>
            <div><p className="text-slate-500">QR Scans</p><p className="font-bold text-forest">{trace.scanCount}</p></div>
          </div>

          {trace.preliminaryQualityReports && trace.preliminaryQualityReports.length > 0 && (
            <div className="rounded-2xl bg-forest-50 border border-forest-100 p-4 text-xs space-y-1.5">
              <p className="font-bold text-forest">Quality Inspection Records</p>
              {trace.preliminaryQualityReports.map((q, idx) => (
                <p key={idx}>• {q.preliminaryGrade} ({q.assessmentCategory.replace(/_/g, ' ')}) — {q.humanReviewStatus}</p>
              ))}
            </div>
          )}

          {trace.transportationJourney && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-1">
              <p className="font-bold text-slate-900">Transportation Journey ({trace.transportationJourney.orderNumber})</p>
              <p>{trace.transportationJourney.pickupLocation} → {trace.transportationJourney.destination}</p>
              <p>Vehicle: {trace.transportationJourney.vehicleNumber} • Status: <strong>{trace.transportationJourney.deliveryStatus}</strong></p>
            </div>
          )}

          <p className="text-[11px] text-slate-400">Private farmer contact details are hidden for privacy protection.</p>
        </div>
      </div>
    </div>
  );
}

export function QRTraceabilityManagerPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [batches, setBatches] = useState<Array<{
    id: string;
    batchCode: string;
    quantityKg: number;
    harvestDate: string;
    product: { name: string };
    qrTraceability?: { qrToken: string; scanCount: number };
  }>>([]);
  const [products, setProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('500');

  const load = async () => {
    if (user?.role === 'FARMER') {
      const [b, p] = await Promise.all([
        apiFetch<{ batches: typeof batches }>('/trust/batches'),
        apiFetch<{ products: typeof products }>('/marketplace/my-products'),
      ]);
      setBatches(b.batches);
      setProducts(p.products);
      if (p.products[0]) setProductId((prev) => prev || p.products[0].id);
    }
  };

  useEffect(() => {
    void load();
  }, [user?.role]);

  const createBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/trust/batches', { method: 'POST', body: JSON.stringify({ productId, quantityKg: Number(qty) }) });
    showToast('Product batch & unique QR traceability code generated!');
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <QrCode className="h-6 w-6 text-forest" /> QR Product Traceability
        </h1>
        <p className="text-sm text-slate-500">Generate scannable QR provenance codes for every harvest batch.</p>
      </div>

      {user?.role === 'FARMER' && (
        <form onSubmit={createBatch} className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-wrap gap-3 items-end">
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Batch Qty (kg)" className="rounded-xl border border-slate-200 px-3 py-2 text-sm w-36" />
          <button type="submit" className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">Generate Batch QR</button>
        </form>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {(batches.length > 0 ? batches : [{ id: 'demo', batchCode: 'BATCH-KA-2026-01', quantityKg: 4500, harvestDate: new Date().toISOString(), product: { name: 'Tomatoes (Demo)' }, qrTraceability: { qrToken: 'demo-trace-1', scanCount: 4 } }]).map((b) => (
          <div key={b.id} className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col items-center text-center space-y-3">
            {b.qrTraceability && <QRCodeSVG value={`${window.location.origin}/trace/${b.qrTraceability.qrToken}`} size={140} />}
            <div>
              <p className="font-bold text-slate-900">{b.product.name}</p>
              <p className="text-xs text-slate-500">{b.batchCode} • {b.quantityKg} kg • Scans: {b.qrTraceability?.scanCount ?? 0}</p>
            </div>
            {b.qrTraceability && (
              <Link to={`/trace/${b.qrTraceability.qrToken}`} className="rounded-xl bg-forest-50 text-forest px-3 py-1.5 text-xs font-bold">
                Preview Public QR Page →
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Payments, Invoices & Financial Intelligence ---
export function PaymentsPage() {
  const [data, setData] = useState<{
    payments: Array<{
      id: string;
      amount: number;
      method: string;
      transactionRef: string;
      status: string;
      paidAt?: string;
      order: { orderNumber: string; farmer: { farmName: string }; buyer: { companyName: string } };
      invoices: Array<{ invoiceNumber: string; totalAmount: number }>;
    }>;
    financialSummary?: {
      totalContractValue: number;
      completedAmount: number;
      pendingAmount: number;
      recordedProductionExpenses: number;
      estimatedNetCashFlow: number;
      projectedCashFlowWithPending: number;
    };
  }>({ payments: [] });

  useEffect(() => {
    apiFetch<typeof data>('/trust/payments').then(setData);
  }, []);

  const fs = data.financialSummary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Wallet className="h-6 w-6 text-forest" /> Payments, Invoices & Financial Intelligence
        </h1>
        <p className="text-sm text-slate-500">Cash-flow summary, pending settlements, production expense tracking, and mock payment ledger.</p>
      </div>

      <DemoBanner text="Demo Mode Payment Ledger: All payments are simulated mock transactions. No real money is transferred." />

      {fs && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-4"><p className="text-xs text-slate-500">Contract Value</p><p className="text-lg font-extrabold text-slate-900 mt-1">{formatINR(fs.totalContractValue)}</p></div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4"><p className="text-xs text-slate-500">Completed Payments</p><p className="text-lg font-extrabold text-emerald-700 mt-1">{formatINR(fs.completedAmount)}</p></div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4"><p className="text-xs text-slate-500">Pending Settlement</p><p className="text-lg font-extrabold text-amber-700 mt-1">{formatINR(fs.pendingAmount)}</p></div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4"><p className="text-xs text-slate-500">Recorded Expenses</p><p className="text-lg font-extrabold text-earth mt-1">{formatINR(fs.recordedProductionExpenses)}</p></div>
          <div className="rounded-2xl bg-forest-50 border border-forest-200 p-4"><p className="text-xs text-forest font-semibold">Est. Net Cash Flow</p><p className="text-lg font-extrabold text-forest mt-1">{formatINR(fs.estimatedNetCashFlow)}</p></div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr><th className="p-4">Transaction Ref</th><th className="p-4">Order</th><th className="p-4">Invoice</th><th className="p-4">Amount</th><th className="p-4">Method</th><th className="p-4">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.payments.map((p) => (
              <tr key={p.id}>
                <td className="p-4 font-mono text-xs font-bold">{p.transactionRef}</td>
                <td className="p-4">{p.order.orderNumber} ({p.order.farmer.farmName} ↔ {p.order.buyer.companyName})</td>
                <td className="p-4 font-semibold">{p.invoices[0]?.invoiceNumber || 'N/A'}</td>
                <td className="p-4 font-bold text-forest">{formatINR(p.amount)}</td>
                <td className="p-4 text-xs">{p.method}</td>
                <td className="p-4"><StatusBadge status={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- Dispute Center ---
export function DisputesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [disputes, setDisputes] = useState<Array<{
    id: string;
    type: string;
    description: string;
    status: string;
    adminNotes?: string;
    resolution?: string;
    order: { orderNumber: string };
    raisedBy: { name: string; role: string };
  }>>([]);
  const [orders, setOrders] = useState<Array<{ id: string; orderNumber: string }>>([]);
  const [form, setForm] = useState({ orderId: '', type: 'QUALITY_MISMATCH', description: '' });

  const load = async () => {
    const [d, o] = await Promise.all([
      apiFetch<{ disputes: typeof disputes }>('/trust/disputes'),
      apiFetch<{ orders: typeof orders }>('/trade/orders'),
    ]);
    setDisputes(d.disputes);
    setOrders(o.orders);
    if (o.orders[0]) setForm((prev) => ({ ...prev, orderId: prev.orderId || o.orders[0].id }));
  };

  useEffect(() => {
    void load();
  }, []);

  const raiseDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('orderId', form.orderId);
    fd.append('type', form.type);
    fd.append('description', form.description);
    await apiFetch('/trust/disputes', { method: 'POST', body: fd });
    showToast('Dispute submitted for Admin review');
    setForm({ ...form, description: '' });
    void load();
  };

  const resolveDispute = async (id: string) => {
    await apiFetch(`/trust/disputes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'RESOLVED', resolution: 'Resolved via AgriDirect mediation & partial adjustment.' }),
    });
    showToast('Dispute marked resolved');
    void load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
        <AlertOctagon className="h-6 w-6 text-forest" /> Dispute Resolution Center
      </h1>

      {(user?.role === 'FARMER' || user?.role === 'BUYER') && orders.length > 0 && (
        <form onSubmit={raiseDispute} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-4 gap-3 items-end">
          <select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNumber}</option>)}
          </select>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="QUALITY_MISMATCH">Quality Mismatch</option>
            <option value="QUANTITY_MISMATCH">Quantity Mismatch</option>
            <option value="LATE_DELIVERY">Late Delivery</option>
            <option value="DAMAGED">Damaged Products</option>
            <option value="PAYMENT_ISSUE">Payment Issue</option>
          </select>
          <input required placeholder="Describe issue..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-forest py-2 text-xs font-bold text-white">Raise Dispute</button>
        </form>
      )}

      <div className="space-y-3">
        {disputes.map((d) => (
          <div key={d.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
            <div className="flex justify-between items-center">
              <p className="font-bold text-slate-900">{d.order.orderNumber} • {d.type.replace(/_/g, ' ')}</p>
              <StatusBadge status={d.status} />
            </div>
            <p className="text-xs text-slate-700">{d.description}</p>
            <p className="text-[11px] text-slate-500">Raised by: {d.raisedBy.name} ({d.raisedBy.role})</p>
            {d.resolution && <p className="text-xs text-emerald-800 bg-emerald-50 p-2 rounded-lg font-semibold">Resolution: {d.resolution}</p>}
            {user?.role === 'ADMIN' && d.status !== 'RESOLVED' && (
              <button onClick={() => void resolveDispute(d.id)} className="rounded-lg bg-forest text-white px-3 py-1.5 text-xs font-bold">
                Mark Resolved
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Messages ---
export function MessagesPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Array<{ id: string; senderId: string; receiverId: string; content: string; createdAt: string; sender: { name: string } }>>([]);
  const [contacts, setContacts] = useState<Array<{ id: string; name: string; role: string }>>([]);
  const [activeContact, setActiveContact] = useState<string>('');
  const [text, setText] = useState('');

  const load = async () => {
    const d = await apiFetch<{ messages: typeof messages; contacts: typeof contacts }>('/trust/messages');
    setMessages(d.messages);
    setContacts(d.contacts);
    if (d.contacts[0]) setActiveContact((prev) => prev || d.contacts[0].id);
  };

  useEffect(() => {
    void load();
  }, []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeContact) return;
    await apiFetch('/trust/messages', { method: 'POST', body: JSON.stringify({ receiverId: activeContact, content: text }) });
    setText('');
    void load();
  };

  const thread = messages.filter(
    (m) =>
      (m.senderId === user?.id && m.receiverId === activeContact) ||
      (m.senderId === activeContact && m.receiverId === user?.id)
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
        <MessageSquare className="h-6 w-6 text-forest" /> Direct B2B Messaging
      </h1>
      <div className="grid md:grid-cols-3 rounded-2xl bg-white border border-slate-200 overflow-hidden min-h-[440px]">
        <div className="border-r border-slate-200 p-3 space-y-1 overflow-y-auto max-h-[480px]">
          {contacts.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveContact(c.id)}
              className={`w-full text-left rounded-xl px-3 py-2.5 text-xs ${activeContact === c.id ? 'bg-forest text-white font-bold' : 'hover:bg-slate-50 text-slate-800'}`}
            >
              <p>{c.name}</p>
              <p className={`text-[10px] ${activeContact === c.id ? 'text-emerald-200' : 'text-slate-400'}`}>{c.role}</p>
            </button>
          ))}
        </div>
        <div className="md:col-span-2 flex flex-col justify-between p-4">
          <div className="space-y-2.5 overflow-y-auto max-h-[360px]">
            {thread.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-12">Start a private direct conversation with this partner.</p>
            ) : (
              thread.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.senderId === user?.id ? 'items-end' : 'items-start'}`}>
                  <div className={`rounded-2xl px-3.5 py-2 text-xs max-w-[80%] ${m.senderId === user?.id ? 'bg-forest text-white' : 'bg-slate-100 text-slate-800'}`}>
                    {m.content}
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={send} className="pt-3 border-t border-slate-100 flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your message..." className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-xl bg-forest px-4 py-2 text-white"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      </div>
    </div>
  );
}

// --- Notifications ---
export function NotificationsPage() {
  const [items, setItems] = useState<Array<{ id: string; type: string; title: string; message: string; isRead: boolean; createdAt: string }>>([]);

  const load = async () => {
    const d = await apiFetch<{ notifications: typeof items }>('/trust/notifications');
    setItems(d.notifications);
  };

  useEffect(() => {
    void load();
  }, []);

  const markAll = async () => {
    await apiFetch('/trust/notifications/read-all', { method: 'PATCH' });
    void load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><Bell className="h-6 w-6 text-forest" /> Notifications</h1>
        <button onClick={() => void markAll()} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold">Mark All Read</button>
      </div>
      <div className="space-y-2.5">
        {items.map((n) => (
          <div key={n.id} className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${n.isRead ? 'bg-white border-slate-200' : 'bg-forest-50 border-forest-200'}`}>
            <div>
              <p className="text-sm font-bold text-slate-900">{n.title}</p>
              <p className="text-xs text-slate-600">{n.message}</p>
            </div>
            <span className="text-[11px] text-slate-400 shrink-0">{new Date(n.createdAt).toLocaleDateString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Dedicated Full-Page Multilingual AI Assistant ---
export function AIAssistantPage() {
  const [lang, setLang] = useState<'en' | 'kn'>('en');
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content: 'Welcome to the Voice-First English & Kannada AgriDirect Assistant. Try "Show buyers looking for tomatoes" or "ನನ್ನ ಈರುಳ್ಳಿಗೆ ಖರೀದಿದಾರರನ್ನು ತೋರಿಸಿ".',
    },
  ]);

  const send = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q) return;
    setInput('');
    setMsgs((p) => [...p, { role: 'user', content: q }]);
    const res = await apiFetch<{ reply: string }>('/intelligence/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message: q, language: lang }),
    });
    setMsgs((p) => [...p, { role: 'assistant', content: res.reply }]);
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><Bot className="h-6 w-6 text-forest" /> Multilingual Voice-First Assistant</h1>
          <p className="text-sm text-slate-500">Supports English & Kannada (ಕನ್ನಡ) with browser speech-to-text & text-to-speech.</p>
        </div>
        <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'kn')} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">
          <option value="en">English (EN)</option>
          <option value="kn">ಕನ್ನಡ (Kannada)</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {['Show buyers looking for tomatoes', 'ನನ್ನ ಈರುಳ್ಳಿಗೆ ಖರೀದಿದಾರರನ್ನು ತೋರಿಸಿ', 'Show my pending offers', 'Find Grade A tomatoes near Bengaluru'].map((cmd) => (
            <button key={cmd} onClick={() => void send(cmd)} className="rounded-full bg-forest-50 border border-forest-200 px-3 py-1 text-xs font-semibold text-forest">
              {cmd}
            </button>
          ))}
        </div>
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {msgs.map((m, i) => (
            <div key={i} className={`rounded-2xl p-3.5 text-sm ${m.role === 'user' ? 'bg-forest text-white ml-12' : 'bg-warmwhite border border-slate-200 mr-12'}`}>
              <p>{m.content}</p>
              {m.role === 'assistant' && 'speechSynthesis' in window && (
                <button
                  onClick={() => {
                    const u = new SpeechSynthesisUtterance(m.content);
                    u.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
                    window.speechSynthesis.speak(u);
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-forest"
                >
                  <Volume2 className="h-3.5 w-3.5" /> Speak
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void send()} placeholder="Type command in English or Kannada..." className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <button onClick={() => void send()} className="rounded-xl bg-forest px-4 py-2 text-white font-bold text-xs">Send</button>
        </div>
      </div>
    </div>
  );
}

// --- Settings & Profile Editing ---
export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [farmName, setFarmName] = useState(user?.farmerProfile?.farmName || '');
  const [companyName, setCompanyName] = useState(user?.companyProfile?.companyName || '');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name,
        phone,
        ...(user?.role === 'FARMER' ? { farmerData: { farmName } } : {}),
        ...(user?.role === 'BUYER' ? { companyData: { companyName } } : {}),
      }),
    });
    await refreshUser();
    showToast('Profile settings updated!');
  };

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><Settings className="h-6 w-6 text-forest" /> Profile & Account Settings</h1>
      <form onSubmit={save} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <div><label className="block text-xs font-semibold mb-1">Full Name</label><input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Phone</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>
        {user?.role === 'FARMER' && <div><label className="block text-xs font-semibold mb-1">Farm Name</label><input value={farmName} onChange={(e) => setFarmName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>}
        {user?.role === 'BUYER' && <div><label className="block text-xs font-semibold mb-1">Company Name</label><input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></div>}
        <button type="submit" className="rounded-xl bg-forest px-5 py-2.5 text-xs font-bold text-white">Save Changes</button>
      </form>
    </div>
  );
}

// --- Role Analytics ---
export function AnalyticsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<{ salesByProduct?: Array<{ name: string; revenue: number }>; spendByCategory?: Array<{ name: string; spend: number }>; categoryVolume?: Array<{ name: string; value: number }> } | null>(null);

  useEffect(() => {
    apiFetch<NonNullable<typeof data>>('/admin/role-analytics').then(setData);
  }, []);

  if (!data) return <LoadingSpinner />;
  const chartRows = data.salesByProduct || data.spendByCategory || data.categoryVolume || [];
  const dataKey = data.salesByProduct ? 'revenue' : data.spendByCategory ? 'spend' : 'value';

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><BarChart3 className="h-6 w-6 text-forest" /> {user?.role} Business Analytics</h1>
      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="font-bold text-slate-900 mb-4">Performance Breakdown (INR)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartRows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey={dataKey} fill="#1B4332" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
