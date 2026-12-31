import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import {
  Recycle,
  Truck,
  ThermometerSnowflake,
  CloudRain,
  Leaf,
  Plus,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DemoBanner, LoadingSpinner, StatCard, StatusBadge } from '../components/UI';

export function WasteRescuePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<{
    listings: Array<{
      id: string;
      productName: string;
      category: string;
      availableQtyKg: number;
      remainingQtyKg: number;
      urgencyLevel: string;
      collectionDeadline: string;
      originalPricePerKg: number;
      rescuePricePerKg: number;
      pickupLocation: string;
      district: string;
      status: string;
      farmer: { farmName: string; userId: string };
      claims: Array<{ id: string; requestedQtyKg: number; agreedPricePerKg: number; status: string; company: { companyName: string } }>;
    }>;
    summary: { totalWasteRescuedKg: number; estimatedValueRecoveredInr: number };
  }>({ listings: [], summary: { totalWasteRescuedKg: 0, estimatedValueRecoveredInr: 0 } });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    productName: 'Surplus Ripe Tomatoes',
    category: 'Vegetables',
    availableQtyKg: '800',
    urgencyLevel: 'URGENT_48H',
    condition: 'GOOD_SURPLUS',
    originalPricePerKg: '30',
    rescuePricePerKg: '15',
  });

  const load = async () => {
    const d = await apiFetch<typeof data>('/supply-chain/waste-rescue');
    setData(d);
  };

  useEffect(() => {
    void load();
  }, []);

  const createListing = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/supply-chain/waste-rescue', { method: 'POST', body: JSON.stringify(form) });
      showToast('Surplus listing published & nearby processors notified!');
      setShowForm(false);
      void load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const claimSurplus = async (id: string, qty: number) => {
    await apiFetch(`/supply-chain/waste-rescue/${id}/claim`, {
      method: 'POST',
      body: JSON.stringify({ requestedQtyKg: Math.min(500, qty) }),
    });
    showToast('Rescue collection request sent to farmer!');
    void load();
  };

  const respondClaim = async (claimId: string, action: 'ACCEPT' | 'REJECT') => {
    await apiFetch(`/supply-chain/waste-rescue/claims/${claimId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    showToast(action === 'ACCEPT' ? 'Surplus rescue accepted & Green Impact updated!' : 'Claim rejected');
    void load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Recycle className="h-6 w-6 text-forest" /> Agricultural Waste Rescue Network
          </h1>
          <p className="text-sm text-slate-500">Connect urgent edible surplus produce with food processors and bulk buyers before spoilage.</p>
        </div>
        {user?.role === 'FARMER' && (
          <button onClick={() => setShowForm(!showForm)} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
            + List Surplus Produce
          </button>
        )}
      </div>

      <DemoBanner text="Food Safety Policy: Spoiled or unsafe produce is never classified as suitable for human consumption." />

      <div className="grid sm:grid-cols-2 gap-4">
        <StatCard title="Measured Surplus Rescued" value={`${data.summary.totalWasteRescuedKg.toLocaleString('en-IN')} kg`} icon={<Recycle className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Est. Value Recovered" value={formatINR(data.summary.estimatedValueRecoveredInr)} icon={<Leaf className="h-5 w-5" />} accent="earth" />
      </div>

      {showForm && (
        <form onSubmit={createListing} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder="Surplus Product Name" value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Available Qty (kg)" value={form.availableQtyKg} onChange={(e) => setForm({ ...form, availableQtyKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <select value={form.urgencyLevel} onChange={(e) => setForm({ ...form, urgencyLevel: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="CRITICAL_24H">Critical (24h)</option>
            <option value="URGENT_48H">Urgent (48h)</option>
            <option value="MODERATE_72H">Moderate (72h)</option>
          </select>
          <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <option value="GOOD_SURPLUS">Good Edible Surplus</option>
            <option value="APPROACHING_EXPIRY">Approaching Preferred Selling Window</option>
            <option value="COSMETIC_IMPERFECTION">Cosmetic Imperfection (Processing Safe)</option>
          </select>
          <input required type="number" placeholder="Original ₹/kg" value={form.originalPricePerKg} onChange={(e) => setForm({ ...form, originalPricePerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <input required type="number" placeholder="Rescue Price ₹/kg" value={form.rescuePricePerKg} onChange={(e) => setForm({ ...form, rescuePricePerKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="sm:col-span-3 rounded-xl bg-forest text-white text-xs font-bold py-2.5">Publish Surplus Rescue</button>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {data.listings.map((l) => (
          <div key={l.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-earth">{l.farmer.farmName} • {l.district}</p>
                <h3 className="font-bold text-slate-900">{l.productName}</h3>
              </div>
              <StatusBadge status={l.urgencyLevel} />
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-warmwhite p-3 text-xs">
              <div><p className="text-slate-500">Remaining</p><p className="font-bold">{l.remainingQtyKg} / {l.availableQtyKg} kg</p></div>
              <div><p className="text-slate-500">Rescue Price</p><p className="font-bold text-forest">₹{l.rescuePricePerKg}/kg <span className="line-through text-slate-400">₹{l.originalPricePerKg}</span></p></div>
              <div><p className="text-slate-500">Collect By</p><p className="font-bold">{new Date(l.collectionDeadline).toLocaleDateString()}</p></div>
            </div>

            {l.claims.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <p className="text-[11px] font-bold uppercase text-slate-500">Buyer Rescue Claims</p>
                {l.claims.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg p-2">
                    <span><strong>{c.company.companyName}</strong> — {c.requestedQtyKg} kg @ ₹{c.agreedPricePerKg}/kg</span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={c.status} />
                      {user?.id === l.farmer.userId && c.status === 'REQUESTED' && (
                        <>
                          <button onClick={() => void respondClaim(c.id, 'ACCEPT')} className="rounded bg-forest text-white px-2 py-0.5 font-bold">Accept</button>
                          <button onClick={() => void respondClaim(c.id, 'REJECT')} className="rounded border border-red-200 text-red-700 px-2 py-0.5 font-bold">Reject</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {user?.role === 'BUYER' && l.remainingQtyKg > 0 && (
              <button onClick={() => void claimSurplus(l.id, l.remainingQtyKg)} className="w-full rounded-xl bg-forest py-2 text-xs font-bold text-white">
                Request Surplus Collection ({Math.min(500, l.remainingQtyKg)} kg)
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LogisticsPoolingPage() {
  const [recommendations, setRecommendations] = useState<Array<{
    clusterId: string;
    routeName: string;
    destinationDistrict: string;
    combinedQtyKg: number;
    totalDistanceKm: number;
    distanceSavedKm: number;
    pooledCostInr: number;
    savingsInr: number;
    savingsPct: number;
    waypoints: Array<{ sequence: number; orderNumber: string; farmName: string; district: string; productName: string; quantityKg: number; lat: number; lng: number }>;
    destinationCoords: { name: string; lat: number; lng: number };
  }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ recommendations: typeof recommendations }>('/supply-chain/pooling')
      .then((d) => setRecommendations(d.recommendations))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Truck className="h-6 w-6 text-forest" /> Smart Logistics Pooling
        </h1>
        <p className="text-sm text-slate-500">Cluster compatible nearby farm pickups to share refrigerated trucks and cut freight expenses.</p>
      </div>

      <DemoBanner text="Simulated Transport Optimization: Route paths, distances, and freight savings use nearest-neighbor waypoint clustering on demo orders." />

      {recommendations.map((rec) => {
        const lineCoords: [number, number][] = [
          ...rec.waypoints.map((w) => [w.lat, w.lng] as [number, number]),
          [rec.destinationCoords.lat, rec.destinationCoords.lng],
        ];
        return (
          <div key={rec.clusterId} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{rec.routeName}</h2>
                <p className="text-xs text-slate-500">
                  Combined Load: <strong>{rec.combinedQtyKg} kg</strong> • Total Distance: <strong>{rec.totalDistanceKm} km</strong> • Saved: <strong>{rec.distanceSavedKm} km ({rec.savingsPct}%)</strong>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Est. Pooled Freight</p>
                <p className="text-lg font-extrabold text-forest">{formatINR(rec.pooledCostInr)} <span className="text-xs text-emerald-700">(Save {formatINR(rec.savingsInr)})</span></p>
              </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                {rec.waypoints.map((w) => (
                  <div key={w.orderNumber} className="rounded-xl bg-warmwhite border border-slate-200 p-3 text-xs">
                    <p className="font-bold text-forest">Stop {w.sequence}: {w.farmName} ({w.district})</p>
                    <p className="text-slate-600">{w.orderNumber} • {w.productName} ({w.quantityKg} kg)</p>
                  </div>
                ))}
                <div className="rounded-xl bg-forest-50 border border-forest-200 p-3 text-xs font-bold text-forest">
                  Destination Drop: {rec.destinationCoords.name}
                </div>
              </div>

              <div className="lg:col-span-2 h-72 rounded-xl overflow-hidden border border-slate-200">
                <MapContainer center={lineCoords[0]} zoom={8} className="h-full w-full">
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Polyline positions={lineCoords} color="#1B4332" weight={4} />
                  {rec.waypoints.map((w) => (
                    <Marker key={w.orderNumber} position={[w.lat, w.lng]}>
                      <Popup>Stop {w.sequence}: {w.farmName} ({w.quantityKg} kg)</Popup>
                    </Marker>
                  ))}
                  <Marker position={[rec.destinationCoords.lat, rec.destinationCoords.lng]}>
                    <Popup>{rec.destinationCoords.name}</Popup>
                  </Marker>
                </MapContainer>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LogisticsTrackingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [deliveries, setDeliveries] = useState<Array<{
    id: string;
    pickupLocation: string;
    destination: string;
    driverName: string;
    driverPhone: string;
    vehicleNumber: string;
    status: string;
    trackingNote?: string;
    currentLat: number;
    currentLng: number;
    order: { orderNumber: string; quantityKg: number; product?: { name: string } };
  }>>([]);

  const load = async () => {
    const d = await apiFetch<{ deliveries: typeof deliveries }>('/supply-chain/deliveries');
    setDeliveries(d.deliveries);
  };

  useEffect(() => {
    void load();
  }, []);

  const updateDelivery = async (id: string, status: string) => {
    await apiFetch(`/supply-chain/deliveries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast(`Shipment updated to ${status}`);
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Logistics & Delivery Tracking</h1>
        <p className="text-sm text-slate-500">Order lifecycle: Confirmed → Preparing → Dispatched → In Transit → Delivered.</p>
      </div>

      <DemoBanner text="Demo Mode Tracking: Vehicle GPS coordinates and ETAs are simulated unless an external GPS telematics provider is connected." />

      <div className="space-y-4">
        {deliveries.map((d) => (
          <div key={d.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900">{d.order.orderNumber} • {d.order.product?.name || 'Produce'} ({d.order.quantityKg} kg)</h3>
                <p className="text-xs text-slate-500">{d.pickupLocation} → {d.destination}</p>
              </div>
              <StatusBadge status={d.status} />
            </div>
            <div className="grid sm:grid-cols-3 gap-3 rounded-xl bg-warmwhite p-3 text-xs">
              <div><span className="text-slate-500">Vehicle:</span> <strong>{d.vehicleNumber}</strong></div>
              <div><span className="text-slate-500">Driver:</span> <strong>{d.driverName} ({d.driverPhone})</strong></div>
              <div><span className="text-slate-500">Simulated GPS:</span> <strong>{d.currentLat.toFixed(3)}, {d.currentLng.toFixed(3)}</strong></div>
            </div>
            {d.trackingNote && <p className="text-xs text-slate-600">Latest Update: {d.trackingNote}</p>}
            {(user?.role === 'LOGISTICS' || user?.role === 'ADMIN' || user?.role === 'FARMER') && (
              <div className="flex flex-wrap gap-2">
                {['CONFIRMED', 'PREPARING', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => void updateDelivery(d.id, st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                      d.status === st ? 'bg-forest text-white border-forest' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function VehicleManagementPage() {
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState<Array<{ id: string; vehicleNumber: string; vehicleType: string; capacityKg: number; hasColdStorage: boolean; driverName: string; driverPhone: string; status: string }>>([]);
  const [form, setForm] = useState({ vehicleNumber: '', vehicleType: 'Refrigerated Truck', capacityKg: '6000', hasColdStorage: true, driverName: '', driverPhone: '' });

  const load = async () => {
    const d = await apiFetch<{ vehicles: typeof vehicles }>('/supply-chain/vehicles');
    setVehicles(d.vehicles);
  };

  useEffect(() => {
    void load();
  }, []);

  const addVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/supply-chain/vehicles', { method: 'POST', body: JSON.stringify(form) });
    showToast('Fleet vehicle added!');
    setForm({ vehicleNumber: '', vehicleType: 'Refrigerated Truck', capacityKg: '6000', hasColdStorage: true, driverName: '', driverPhone: '' });
    void load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Vehicle & Fleet Management</h1>
      <form onSubmit={addVehicle} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-3 gap-3">
        <input required placeholder="Vehicle Number (e.g. KA-05-AG-9001)" value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required placeholder="Vehicle Type" value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required type="number" placeholder="Capacity (kg)" value={form.capacityKg} onChange={(e) => setForm({ ...form, capacityKg: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required placeholder="Driver Name" value={form.driverName} onChange={(e) => setForm({ ...form, driverName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required placeholder="Driver Phone" value={form.driverPhone} onChange={(e) => setForm({ ...form, driverPhone: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-forest text-white text-xs font-bold py-2 flex items-center justify-center gap-1"><Plus className="h-4 w-4" /> Register Vehicle</button>
      </form>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {vehicles.map((v) => (
          <div key={v.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center"><span className="font-extrabold text-sm text-forest">{v.vehicleNumber}</span><StatusBadge status={v.status} /></div>
            <p>{v.vehicleType} • {v.capacityKg.toLocaleString('en-IN')} kg {v.hasColdStorage ? '• Cold Storage' : ''}</p>
            <p className="text-slate-500">Driver: {v.driverName} ({v.driverPhone})</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ColdChainPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<Array<{
    id: string;
    temperatureC: number;
    humidityPct: number;
    storageCondition: string;
    alertGenerated: boolean;
    alertMessage?: string;
    recordedAt: string;
    batch?: { batchCode: string; product: { name: string } };
  }>>([]);
  const [simTemp, setSimTemp] = useState('19.5');

  const load = async () => {
    const d = await apiFetch<{ records: typeof records }>('/supply-chain/cold-chain');
    setRecords(d.records);
  };

  useEffect(() => {
    void load();
  }, []);

  const simulateSensor = async () => {
    const res = await apiFetch<{ evaluation: { alertGenerated: boolean; alertMessage?: string } }>('/supply-chain/cold-chain/simulate', {
      method: 'POST',
      body: JSON.stringify({ category: 'Vegetables', temperatureC: Number(simTemp), humidityPct: 88 }),
    });
    showToast(res.evaluation.alertGenerated ? `Cold-chain alert triggered: ${res.evaluation.alertMessage}` : 'Simulated sensor reading within safe band', res.evaluation.alertGenerated ? 'error' : 'success');
    void load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <ThermometerSnowflake className="h-6 w-6 text-forest" /> Smart Cold-Chain Intelligence
          </h1>
          <p className="text-sm text-slate-500">Monitor perishable storage temperature, humidity, shelf-life thresholds, and priority dispatch alerts.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="number" step="0.5" value={simTemp} onChange={(e) => setSimTemp(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm w-24" />
          <button onClick={() => void simulateSensor()} className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white">
            Simulate IoT Reading (°C)
          </button>
        </div>
      </div>

      <DemoBanner text="Simulated IoT Telemetry: Readings are clearly flagged as simulated demo streams with modular hooks for real hardware sensors." />

      <div className="space-y-3">
        {records.map((r) => (
          <div key={r.id} className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${r.alertGenerated ? 'bg-red-50/70 border-red-200' : 'bg-white border-slate-200'}`}>
            <div>
              <p className="font-bold text-sm text-slate-900">
                {r.batch ? `${r.batch.product.name} (${r.batch.batchCode})` : 'In-Transit Cold Crate'} — {r.temperatureC}°C • {r.humidityPct}% RH
              </p>
              {r.alertMessage && <p className="text-xs text-red-700 font-semibold mt-1 flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> {r.alertMessage}</p>}
              <p className="text-[11px] text-slate-500 mt-0.5">Simulated Telemetry • {new Date(r.recordedAt).toLocaleString()}</p>
            </div>
            <StatusBadge status={r.alertGenerated ? 'HIGH' : 'FRESH'} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ClimateRiskPage() {
  const [data, setData] = useState<{
    provider: string;
    note: string;
    alerts: Array<{ id: string; district: string; alertType: string; severity: string; title: string; description: string; forecastDate: string; storageAdvice: string; harvestAdvice: string }>;
  }>({ provider: 'demo', note: '', alerts: [] });

  useEffect(() => {
    apiFetch<typeof data>('/supply-chain/climate').then(setData);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <CloudRain className="h-6 w-6 text-forest" /> Smart Climate & Harvest Risk Intelligence
        </h1>
        <p className="text-sm text-slate-500">District-level weather forecasts paired with actionable harvest timing and storage precautions.</p>
      </div>

      <DemoBanner text={data.note || 'Weather forecasts are probabilistic predictions, not confirmed meteorological observations.'} />

      <div className="grid md:grid-cols-3 gap-5">
        {data.alerts.map((a) => (
          <div key={a.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-leaf">{a.district}</span>
              <StatusBadge status={a.severity} />
            </div>
            <h3 className="font-bold text-slate-900">{a.title}</h3>
            <p className="text-xs text-slate-600">{a.description}</p>
            <div className="rounded-xl bg-warmwhite p-3 text-xs space-y-1.5 border border-slate-100">
              <p><strong>Harvest Advice:</strong> {a.harvestAdvice}</p>
              <p><strong>Storage Precaution:</strong> {a.storageAdvice}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SustainabilityPage() {
  const [data, setData] = useState<{
    greenImpactScore: number;
    scoreBreakdown: Array<{ component: string; points: number; maxPoints: number; type: string }>;
    totals: {
      wasteRescuedKg: number;
      sharedTransportKmSaved: number;
      directTradeBonusInr: number;
      rescuedOrdersCount: number;
      pooledRoutesCount: number;
      buyerSavingsEstimateInr: number;
    };
    formulas: string[];
    disclaimer: string;
  } | null>(null);

  useEffect(() => {
    apiFetch<NonNullable<typeof data>>('/supply-chain/sustainability').then(setData);
  }, []);

  if (!data) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Leaf className="h-6 w-6 text-forest" /> Green Impact Score & Sustainability Tracker
        </h1>
        <p className="text-sm text-slate-500">Transparent score separating measured Waste Rescue & order records from estimated transport savings.</p>
      </div>

      <DemoBanner text={data.disclaimer} />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-forest text-white p-6 flex flex-col justify-center items-center text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Green Impact Score</p>
          <p className="mt-2 text-5xl font-extrabold">{data.greenImpactScore}<span className="text-xl text-emerald-200">/100</span></p>
          <p className="mt-2 text-xs text-emerald-100">Derived from platform rescue transactions, shared routes & direct efficiency</p>
        </div>

        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
          <h2 className="font-bold text-slate-900 text-sm">Score Component Breakdown (Measured vs Estimated)</h2>
          {data.scoreBreakdown.map((item) => (
            <div key={item.component} className="text-xs">
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-slate-800">{item.component} <span className="text-[10px] text-slate-500">[{item.type.replace(/_/g, ' ')}]</span></span>
                <span className="font-bold text-forest">{item.points}/{item.maxPoints}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-leaf rounded-full" style={{ width: `${(item.points / item.maxPoints) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Measured Waste Rescued" value={`${data.totals.wasteRescuedKg.toLocaleString('en-IN')} kg`} subtitle={`${data.totals.rescuedOrdersCount} completed rescue order(s)`} accent="leaf" />
        <StatCard title="Est. Transport Saved" value={`${data.totals.sharedTransportKmSaved} km`} subtitle={`${data.totals.pooledRoutesCount} pooled route(s)`} accent="forest" />
        <StatCard title="Est. Farmer Direct Bonus" value={formatINR(data.totals.directTradeBonusInr)} accent="earth" />
        <StatCard title="Est. Buyer Direct Savings" value={formatINR(data.totals.buyerSavingsEstimateInr)} accent="leaf" />
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="font-bold text-slate-900 mb-3">Transparent Calculation Formulas</h2>
        <ul className="space-y-2 text-xs text-slate-700 list-disc pl-5">
          {data.formulas.map((f) => <li key={f}>{f}</li>)}
        </ul>
      </div>
    </div>
  );
}
