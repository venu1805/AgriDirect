import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  ShieldCheck,
  Leaf,
  Truck,
  ArrowLeft,
  Handshake,
  Plus,
  QrCode,
  Scale,
  Star,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DemoBanner, EmptyState, LoadingSpinner, StatusBadge } from '../components/UI';

interface ProductItem {
  id: string;
  name: string;
  category: string;
  variety: string;
  description: string;
  availableQtyKg: number;
  displayQuantity?: number;
  displayUnit?: string;
  askingPricePerKg: number;
  displayAskingPrice?: number;
  referencePricePerKg: number;
  minOrderQtyKg: number;
  qualityGrade: string;
  harvestDate: string;
  isOrganic: boolean;
  isActive?: boolean;
  deliveryAvailable: boolean;
  district: string;
  state: string;
  images: Array<{ url: string }>;
  batches?: Array<{ id: string; batchCode: string; qrCodeDataUrl?: string; qrTraceability?: { qrToken: string } }>;
  farmer: {
    id: string;
    farmName: string;
    district: string;
    verificationStatus: string;
    farmPassport?: { passportCode: string };
    user: { id: string; name: string; reputationRecord?: { overallScore: number } };
  };
}

export function MarketplacePage() {
  const { user } = useAuth();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [district, setDistrict] = useState('ALL');
  const [grade, setGrade] = useState('ALL');
  const [organicOnly, setOrganicOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [unit, setUnit] = useState<'kg' | 'quintal' | 'tonne'>('kg');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category !== 'ALL') params.set('category', category);
      if (district !== 'ALL') params.set('district', district);
      if (grade !== 'ALL') params.set('qualityGrade', grade);
      if (organicOnly) params.set('isOrganic', 'true');
      if (verifiedOnly) params.set('verifiedOnly', 'true');
      params.set('unit', unit);
      const data = await apiFetch<{ products: ProductItem[] }>(`/marketplace/products?${params.toString()}`);
      setProducts(data.products);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, [category, district, grade, organicOnly, verifiedOnly, unit]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const comparedProducts = products.filter((p) => compareIds.includes(p.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Agricultural B2B Marketplace</h1>
          <p className="text-sm text-slate-500">Discover verified Indian farms, inspect grades, compare units (kg / quintal / tonne), and negotiate directly.</p>
        </div>
        {!user && (
          <Link to="/login" className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
            Sign In to Make Offer
          </Link>
        )}
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void loadProducts()}
              placeholder="Search tomatoes, onions, rice, district..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="ALL">All Categories</option>
            <option value="Vegetables">Vegetables</option>
            <option value="Fruits">Fruits</option>
            <option value="Grains">Grains</option>
            <option value="Pulses">Pulses</option>
            <option value="Spices">Spices</option>
            <option value="Dairy">Dairy</option>
          </select>
          <select value={district} onChange={(e) => setDistrict(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="ALL">All Districts</option>
            <option value="Kolar">Kolar</option>
            <option value="Bengaluru">Bengaluru Rural</option>
            <option value="Mysuru">Mysuru</option>
            <option value="Hassan">Hassan</option>
          </select>
          <select value={grade} onChange={(e) => setGrade(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="ALL">All Grades</option>
            <option value="Grade A">Grade A</option>
            <option value="Export Grade">Export Grade</option>
            <option value="Grade B">Grade B</option>
          </select>
          <select value={unit} onChange={(e) => setUnit(e.target.value as 'kg' | 'quintal' | 'tonne')} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-forest">
            <option value="kg">Unit: kg</option>
            <option value="quintal">Unit: Quintal (100 kg)</option>
            <option value="tonne">Unit: Tonne (1000 kg)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={organicOnly} onChange={(e) => setOrganicOnly(e.target.checked)} className="rounded text-forest" />
              Organic Only
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} className="rounded text-forest" />
              Verified Farmers Only
            </label>
          </div>
          <button onClick={() => void loadProducts()} className="rounded-lg bg-forest-50 text-forest px-3 py-1.5 text-xs font-bold hover:bg-forest-100">
            Apply Search
          </button>
        </div>
      </div>

      {/* Product Comparison Tray */}
      {comparedProducts.length > 0 && (
        <div className="rounded-2xl bg-forest-50 border border-forest-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold text-forest uppercase tracking-wider flex items-center gap-1.5">
              <Scale className="h-4 w-4" /> Comparing {comparedProducts.length} Produce Lots
            </p>
            <button onClick={() => setCompareIds([])} className="text-xs font-semibold text-slate-600 hover:underline">Clear</button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            {comparedProducts.map((cp) => (
              <div key={cp.id} className="rounded-xl bg-white p-3 border border-forest-100 text-xs space-y-1">
                <p className="font-bold text-slate-900">{cp.name} ({cp.variety})</p>
                <p className="text-slate-600">Farm: {cp.farmer.farmName} ({cp.district})</p>
                <p className="font-bold text-forest">₹{cp.askingPricePerKg}/kg • {cp.qualityGrade}</p>
                <p className="text-slate-500">Stock: {cp.availableQtyKg.toLocaleString('en-IN')} kg</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <LoadingSpinner />
      ) : products.length === 0 ? (
        <EmptyState title="No matching agricultural products" description="Try clearing one of your filters or switching districts." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col">
              <div className="relative h-48 bg-slate-100">
                <img src={p.images[0]?.url} alt={p.name} className="h-full w-full object-cover" />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-forest shadow-sm">{p.qualityGrade}</span>
                  {p.isOrganic && (
                    <span className="rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[11px] font-bold flex items-center gap-1">
                      <Leaf className="h-3 w-3" /> Organic
                    </span>
                  )}
                </div>
                {p.farmer.verificationStatus === 'VERIFIED' && (
                  <span className="absolute top-3 right-3 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-emerald-700 flex items-center gap-1 shadow-sm">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-leaf">{p.category}</span>
                    <span className="flex items-center gap-1"><Star className="h-3 w-3 text-amber-500 fill-amber-500" /> {p.farmer.user.reputationRecord?.overallScore?.toFixed(1) || '4.7'}</span>
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{p.name}</h3>
                  <p className="text-xs text-slate-500">{p.variety}</p>
                  <p className="mt-2 text-xs text-slate-600 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" /> {p.farmer.farmName}, {p.district}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-warmwhite p-2.5 text-xs">
                    <div>
                      <p className="text-slate-500">Farmer Asking</p>
                      <p className="font-extrabold text-forest text-sm">
                        {formatINR(p.displayAskingPrice ?? p.askingPricePerKg)}/{p.displayUnit ?? 'kg'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Available Stock</p>
                      <p className="font-bold text-slate-800">
                        {(p.displayQuantity ?? p.availableQtyKg).toLocaleString('en-IN')} {p.displayUnit ?? 'kg'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => toggleCompare(p.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold border ${
                      compareIds.includes(p.id)
                        ? 'bg-forest text-white border-forest'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {compareIds.includes(p.id) ? 'Comparing' : 'Compare'}
                  </button>
                  <Link
                    to={`/marketplace/${p.id}`}
                    className="flex-1 text-center rounded-xl bg-forest px-3 py-2 text-xs font-bold text-white hover:bg-forest-700"
                  >
                    View & Make Offer
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [product, setProduct] = useState<ProductItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [offerQty, setOfferQty] = useState('1000');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerMsg, setOfferMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ product: ProductItem }>(`/marketplace/products/${id}`)
      .then((d) => {
        setProduct(d.product);
        setOfferPrice(String(Math.max(1, d.product.askingPricePerKg - 2)));
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleMakeOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/trade/offers', {
        method: 'POST',
        body: JSON.stringify({
          productId: product!.id,
          quantityKg: Number(offerQty),
          pricePerKg: Number(offerPrice),
          message: offerMsg || `Offer for ${offerQty} kg of ${product!.name} at ₹${offerPrice}/kg`,
        }),
      });
      showToast('Offer submitted & negotiation thread started!');
      navigate('/negotiations');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSampleRequest = async () => {
    try {
      await apiFetch(`/marketplace/products/${product!.id}/sample-request`, {
        method: 'POST',
        body: JSON.stringify({ sampleQtyKg: 5, notes: 'Pre-procurement quality check' }),
      });
      showToast('Sample request sent to farmer!');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!product) return <EmptyState title="Product not found" description="This listing may have been archived." />;

  const qrToken = product.batches?.[0]?.qrTraceability?.qrToken;

  return (
    <div className="space-y-6">
      <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Marketplace
      </Link>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
            <img src={product.images[0]?.url} alt={product.name} className="w-full h-72 object-cover" />
            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <StatusBadge status={product.qualityGrade} />
                {product.isOrganic && <StatusBadge status="ORGANIC" />}
                <StatusBadge status={product.farmer.verificationStatus} />
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900">{product.name} — {product.variety}</h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{product.description}</p>

              <div className="mt-6 grid sm:grid-cols-4 gap-4 rounded-2xl bg-warmwhite p-4 border border-slate-200 text-xs">
                <div>
                  <p className="text-slate-500">Asking Price</p>
                  <p className="text-lg font-extrabold text-forest">₹{product.askingPricePerKg}/kg</p>
                </div>
                <div>
                  <p className="text-slate-500">Demo Reference Price</p>
                  <p className="text-base font-bold text-slate-800">₹{product.referencePricePerKg}/kg</p>
                </div>
                <div>
                  <p className="text-slate-500">Available Stock</p>
                  <p className="text-base font-bold text-slate-800">{product.availableQtyKg.toLocaleString('en-IN')} kg</p>
                </div>
                <div>
                  <p className="text-slate-500">Min Order</p>
                  <p className="text-base font-bold text-slate-800">{product.minOrderQtyKg} kg</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3 text-xs">
                {product.farmer.farmPassport && (
                  <Link
                    to={`/passport/${product.farmer.farmPassport.passportCode}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-forest-50 px-3.5 py-2 font-bold text-forest"
                  >
                    <ShieldCheck className="h-4 w-4" /> View Digital Farm Passport
                  </Link>
                )}
                {qrToken && (
                  <Link
                    to={`/trace/${qrToken}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-bold text-slate-700"
                  >
                    <QrCode className="h-4 w-4 text-forest" /> Open QR Batch Traceability
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Offer & Sample Sidebar */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <Handshake className="h-5 w-5 text-forest" /> Make Direct Offer
            </h2>
            <p className="text-xs text-slate-500 mt-1">Initiate transparent B2B price & quantity negotiation with {product.farmer.farmName}.</p>

            {user?.role === 'BUYER' ? (
              <form onSubmit={handleMakeOffer} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity (kg)</label>
                  <input type="number" required value={offerQty} onChange={(e) => setOfferQty(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Offered Price (₹/kg)</label>
                  <input type="number" step="0.5" required value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery / Payment Note</label>
                  <textarea rows={2} value={offerMsg} onChange={(e) => setOfferMsg(e.target.value)} placeholder="e.g., 50% advance, Kaveri Logistics pickup" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <button type="submit" disabled={submitting} className="w-full rounded-xl bg-forest py-2.5 text-sm font-bold text-white hover:bg-forest-700">
                  {submitting ? 'Submitting Offer...' : 'Submit Offer & Negotiate'}
                </button>
                <button type="button" onClick={handleSampleRequest} className="w-full rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  Request 5 kg Quality Sample
                </button>
              </form>
            ) : (
              <div className="mt-4 rounded-xl bg-warmwhite p-4 text-xs text-slate-600">
                Sign in with a <strong>Buyer</strong> account (e.g., <code className="bg-slate-200 px-1 rounded">buyer@agridirect.in</code>) to submit direct purchase offers or request samples.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FarmerProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: 'Vegetables',
    variety: '',
    description: '',
    quantity: '1500',
    unit: 'kg',
    askingPricePerKg: '28',
    qualityGrade: 'Grade A',
    harvestDate: new Date().toISOString().slice(0, 10),
    isOrganic: false,
  });

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ products: ProductItem[] }>('/marketplace/my-products');
      setProducts(data.products);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/marketplace/products', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      showToast('Produce listing & QR traceability batch created!');
      setShowCreate(false);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/marketplace/products/${id}`, { method: 'DELETE' });
    showToast('Listing archived');
    void load();
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Product & Inventory Management</h1>
          <p className="text-sm text-slate-500">Create produce listings in kg, quintal, or tonne with automatic QR batch creation.</p>
        </div>
        <button onClick={() => setShowCreate(!showCreate)} className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white">
          <Plus className="h-4 w-4" /> Add Product Listing
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-2xl bg-white border border-slate-200 p-6 grid sm:grid-cols-3 gap-4">
          <input required placeholder="Product Name (e.g., Hybrid Tomatoes)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option>Vegetables</option><option>Fruits</option><option>Grains</option><option>Pulses</option><option>Spices</option><option>Dairy</option>
          </select>
          <input required placeholder="Variety (e.g., Natti Red)" value={form.variety} onChange={(e) => setForm({ ...form, variety: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Quantity" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="kg">kg</option><option value="quintal">quintal (100kg)</option><option value="tonne">tonne (1000kg)</option>
          </select>
          <input required type="number" step="0.5" placeholder="Asking ₹/kg" value={form.askingPricePerKg} onChange={(e) => setForm({ ...form, askingPricePerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <select value={form.qualityGrade} onChange={(e) => setForm({ ...form, qualityGrade: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option>Grade A</option><option>Export Grade</option><option>Grade B</option>
          </select>
          <input type="date" value={form.harvestDate} onChange={(e) => setForm({ ...form, harvestDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={form.isOrganic} onChange={(e) => setForm({ ...form, isOrganic: e.target.checked })} /> Organic Certified
          </label>
          <textarea required placeholder="Product quality & packing description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="sm:col-span-3 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-xs font-semibold text-slate-600">Cancel</button>
            <button type="submit" className="rounded-xl bg-forest px-5 py-2 text-xs font-bold text-white">Save & Publish Listing</button>
          </div>
        </form>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {products.map((p) => (
          <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{p.name}</h3>
              <StatusBadge status={p.isActive ? 'APPROVED' : 'ARCHIVED'} />
            </div>
            <p className="text-xs text-slate-500">{p.variety} • {p.qualityGrade}</p>
            <div className="flex justify-between text-sm font-bold text-forest">
              <span>₹{p.askingPricePerKg}/kg</span>
              <span>{p.availableQtyKg.toLocaleString('en-IN')} kg</span>
            </div>
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <Link to={`/marketplace/${p.id}`} className="flex-1 text-center rounded-lg border border-slate-200 py-1.5 text-xs font-semibold">View</Link>
              <button onClick={() => void handleDelete(p.id)} className="rounded-lg border border-red-200 text-red-700 px-3 py-1.5 text-xs font-semibold">Archive</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SupplierComparisonPage() {
  const [rows, setRows] = useState<Array<{
    productId: string;
    productName: string;
    qualityGrade: string;
    askingPricePerKg: number;
    availableQtyKg: number;
    distanceKm: number;
    farmer: {
      farmName: string;
      district: string;
      verificationStatus: string;
      certifications: string[];
      reputation?: { overallScore: number; fulfilmentRate: number };
    };
  }>>([]);
  const [filter, setFilter] = useState('');

  const load = async () => {
    const data = await apiFetch<{ comparison: typeof rows }>(`/marketplace/suppliers/compare?product=${encodeURIComponent(filter)}`);
    setRows(data.comparison);
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Verified Supplier Comparison</h1>
          <p className="text-sm text-slate-500">Compare farmers by price, stock, distance from Bengaluru hub, and reliability scores.</p>
        </div>
        <div className="flex gap-2">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter product (e.g., Tomatoes)" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button onClick={() => void load()} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">Compare</button>
        </div>
      </div>

      <DemoBanner text="Reliability scores combine verified platform fulfilment history and completed buyer reviews." />

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-4">Farm / Supplier</th>
              <th className="p-4">Product & Grade</th>
              <th className="p-4">Asking Price</th>
              <th className="p-4">Available Qty</th>
              <th className="p-4">Distance</th>
              <th className="p-4">Reliability</th>
              <th className="p-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.productId}>
                <td className="p-4">
                  <p className="font-bold text-slate-900">{r.farmer.farmName}</p>
                  <p className="text-xs text-slate-500">{r.farmer.district} • {r.farmer.verificationStatus}</p>
                </td>
                <td className="p-4">{r.productName} <span className="text-xs text-slate-500">({r.qualityGrade})</span></td>
                <td className="p-4 font-bold text-forest">₹{r.askingPricePerKg}/kg</td>
                <td className="p-4">{r.availableQtyKg.toLocaleString('en-IN')} kg</td>
                <td className="p-4">{r.distanceKm} km</td>
                <td className="p-4 font-semibold">{r.farmer.reputation?.overallScore?.toFixed(1) || '4.6'}/5 ({r.farmer.reputation?.fulfilmentRate || 95}%)</td>
                <td className="p-4">
                  <Link to={`/marketplace/${r.productId}`} className="rounded-lg bg-forest-50 text-forest px-3 py-1.5 text-xs font-bold">Make Offer</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
