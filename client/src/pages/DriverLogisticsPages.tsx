import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import {
  Truck,
  MapPin,
  Navigation,
  ShieldCheck,
  Wallet,
  Phone,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Camera,
  Snowflake,
  Siren,
  Wrench,
  XCircle,
  Star,
  Plus,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { DemoBanner, EmptyState, LoadingSpinner, StatCard, StatusBadge } from '../components/UI';

interface TruckOption {
  vehicleId: string;
  vehicleNumber: string;
  vehicleType: string;
  vehicleCategory: string;
  capacityKg: number;
  hasColdStorage: boolean;
  driverId: string | null;
  driverName: string;
  driverPhone: string;
  driverRating: number;
  driverCompletedTrips: number;
  fitsSingleTruck: boolean;
  trucksNeeded: number;
  capacityUtilizationPct: number;
  distanceKm: number;
  etaMinutes: number;
  farePerTruck: {
    baseFare: number;
    distanceCharge: number;
    loadingCharge: number;
    refrigerationCharge: number;
    taxAmount: number;
    totalPayable: number;
  };
  multiTruckTotalPayable: number;
  recommendationScore: number;
  recommendationReason: string;
}

interface TripRecord {
  id: string;
  status: string;
  pickupConfirmedByFarmer: boolean;
  pickupConfirmedAt?: string | null;
  deliveryOtp?: string;
  deliveryVerifiedByBuyer: boolean;
  etaMinutes: number;
  isSimulatedGps: boolean;
  locationSharingActive: boolean;
  locations: Array<{ id: string; latitude: number; longitude: number; speedKmh: number; isSimulated: boolean; recordedAt: string }>;
  statusHistory: Array<{ id: string; status: string; note?: string | null; createdAt: string }>;
  proofs: Array<{ id: string; proofType: string; photoUrl?: string | null; notes?: string | null; createdAt: string }>;
  booking?: BookingRecord;
  vehicle?: { vehicleNumber: string; vehicleType: string; hasColdStorage: boolean };
}

interface BookingRecord {
  id: string;
  bookingNumber: string;
  bookingGroupCode?: string | null;
  produceName: string;
  quantityKg: number;
  requiresRefrigeration: boolean;
  pickupAddress: string;
  pickupDistrict: string;
  pickupLat: number;
  pickupLng: number;
  destinationAddress: string;
  destinationDistrict: string;
  destLat: number;
  destLng: number;
  distanceKm: number;
  expectedPickupDate: string;
  expectedDeliveryDate: string;
  status: string;
  paymentStatus: string;
  paymentRef?: string | null;
  farmerChargeInr?: number;
  buyer?: { companyName: string; district: string; contactPerson?: string };
  farmer?: { farmName: string; farmLocation?: string; district?: string; user?: { name: string; phone: string } };
  driver?: { id: string; fullName: string; mobileNumber: string; currentLat: number; currentLng: number; rating: number; profilePhotoUrl?: string | null };
  vehicle?: { id: string; vehicleNumber: string; vehicleType: string; vehicleCategory?: string; capacityKg?: number; hasColdStorage: boolean };
  fare?: {
    baseFare: number;
    distanceCharge: number;
    loadingCharge: number;
    refrigerationCharge: number;
    taxAmount: number;
    totalPayable: number;
  };
  trip?: TripRecord | null;
}

const STAGE_LABELS: Record<string, string> = {
  BOOKING_RECEIVED: 'Booking Received',
  BOOKING_ACCEPTED: 'Booking Accepted',
  TRAVELLING_TO_PICKUP: 'Travelling to Pickup',
  ARRIVED_AT_PICKUP: 'Arrived at Pickup',
  PRODUCE_LOADING: 'Produce Loading',
  PICKUP_COMPLETED: 'Pickup Completed',
  IN_TRANSIT: 'In Transit',
  ARRIVED_AT_DESTINATION: 'Arrived at Destination',
  DELIVERY_VERIFICATION: 'Delivery Verification',
  DELIVERY_COMPLETED: 'Delivery Completed',
  CANCELLED: 'Cancelled',
};

function TripMapCard({
  pickupLat,
  pickupLng,
  pickupLabel,
  destLat,
  destLng,
  destLabel,
  truckLat,
  truckLng,
  truckLabel,
  isSimulated,
  sharingActive,
}: {
  pickupLat: number;
  pickupLng: number;
  pickupLabel: string;
  destLat: number;
  destLng: number;
  destLabel: string;
  truckLat?: number;
  truckLng?: number;
  truckLabel?: string;
  isSimulated?: boolean;
  sharingActive?: boolean;
}) {
  const centerLat = truckLat ?? (pickupLat + destLat) / 2;
  const centerLng = truckLng ?? (pickupLng + destLng) / 2;

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
      <div className="px-3 py-2 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-700 flex items-center gap-1.5">
          <Navigation className="h-3.5 w-3.5 text-forest" /> Route & Truck Map
        </span>
        {sharingActive === false ? (
          <span className="rounded-full bg-slate-100 text-slate-600 px-2.5 py-0.5 font-semibold">
            Location sharing stopped (Trip Completed)
          </span>
        ) : (
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${isSimulated ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
            {isSimulated ? 'Simulated GPS Demo Feed' : 'Live Device GPS Feed'}
          </span>
        )}
      </div>
      <div className="h-56 w-full z-0 relative">
        <MapContainer center={[centerLat, centerLng]} zoom={9} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Marker position={[pickupLat, pickupLng]}>
            <Popup>Pickup: {pickupLabel}</Popup>
          </Marker>
          <Marker position={[destLat, destLng]}>
            <Popup>Destination: {destLabel}</Popup>
          </Marker>
          {sharingActive !== false && truckLat !== undefined && truckLng !== undefined && (
            <Marker position={[truckLat, truckLng]}>
              <Popup>
                {truckLabel || 'Assigned Truck'} ({isSimulated ? 'Simulated GPS' : 'Live GPS'})
              </Popup>
            </Marker>
          )}
          <Polyline
            positions={[
              [pickupLat, pickupLng],
              ...(sharingActive !== false && truckLat !== undefined && truckLng !== undefined ? ([[truckLat, truckLng]] as [number, number][]) : []),
              [destLat, destLng],
            ]}
            pathOptions={{ color: '#1B4332', weight: 3, dashArray: '6 6' }}
          />
        </MapContainer>
      </div>
    </div>
  );
}

// ==========================================
// 1. BUYER TRUCK BOOKING PAGE
// ==========================================
export function BuyerTruckBookingPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [farmers, setFarmers] = useState<Array<{ id: string; farmName: string; farmLocation: string; district: string; latitude: number; longitude: number }>>([]);
  const [orders, setOrders] = useState<Array<{ id: string; orderNumber: string; produceName: string; quantityKg: number; farmerId: string; farmName: string; pickupAddress: string; pickupDistrict: string; pickupLat: number; pickupLng: number; destinationAddress: string }>>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [options, setOptions] = useState<TruckOption[]>([]);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<TruckOption | null>(null);
  const [truckCount, setTruckCount] = useState(1);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    orderId: '',
    farmerId: '',
    produceName: 'Fresh Tomatoes',
    quantityKg: '1500',
    requiresRefrigeration: false,
    pickupAddress: 'Ravi Farms, Kolar Main Road',
    pickupDistrict: 'Kolar',
    pickupLat: '13.1367',
    pickupLng: '78.1292',
    destinationAddress: 'Indiranagar Distribution Hub, Bengaluru',
    destinationDistrict: 'Bengaluru',
    destLat: '12.9716',
    destLng: '77.5946',
    expectedPickupDate: new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10),
    expectedDeliveryDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString().slice(0, 10),
  });

  const loadAll = async () => {
    try {
      const [opts, bk] = await Promise.all([
        apiFetch<{
          farmers: typeof farmers;
          orders: typeof orders;
          defaultDestination: { address: string; district: string; lat: number; lng: number } | null;
        }>('/driver-logistics/pickup-options'),
        apiFetch<{ bookings: BookingRecord[] }>('/driver-logistics/buyer-bookings'),
      ]);
      setFarmers(opts.farmers);
      setOrders(opts.orders);
      setBookings(bk.bookings);
      if (opts.defaultDestination) {
        setForm((prev) => ({
          ...prev,
          destinationAddress: opts.defaultDestination!.address,
          destinationDistrict: opts.defaultDestination!.district,
          destLat: String(opts.defaultDestination!.lat),
          destLng: String(opts.defaultDestination!.lng),
        }));
      }
      if (opts.farmers[0]) {
        const f = opts.farmers[0];
        setForm((prev) => ({
          ...prev,
          farmerId: prev.farmerId || f.id,
          pickupAddress: `${f.farmName}, ${f.farmLocation}`,
          pickupDistrict: f.district,
          pickupLat: String(f.latitude),
          pickupLng: String(f.longitude),
        }));
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const selectFarmerLocation = (farmerId: string) => {
    const f = farmers.find((x) => x.id === farmerId);
    if (!f) {
      setForm((prev) => ({ ...prev, farmerId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      farmerId: f.id,
      pickupAddress: `${f.farmName}, ${f.farmLocation}`,
      pickupDistrict: f.district,
      pickupLat: String(f.latitude),
      pickupLng: String(f.longitude),
    }));
  };

  const selectOrder = (orderId: string) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o) {
      setForm((prev) => ({ ...prev, orderId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      orderId: o.id,
      farmerId: o.farmerId,
      produceName: o.produceName,
      quantityKg: String(o.quantityKg),
      pickupAddress: o.pickupAddress,
      pickupDistrict: o.pickupDistrict,
      pickupLat: String(o.pickupLat),
      pickupLng: String(o.pickupLng),
      destinationAddress: o.destinationAddress || prev.destinationAddress,
    }));
  };

  const findTrucks = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSearching(true);
    try {
      const res = await apiFetch<{ distanceKm: number; options: TruckOption[] }>('/driver-logistics/recommend-trucks', {
        method: 'POST',
        body: JSON.stringify({
          quantityKg: Number(form.quantityKg),
          requiresRefrigeration: form.requiresRefrigeration,
          pickupLat: Number(form.pickupLat),
          pickupLng: Number(form.pickupLng),
          destLat: Number(form.destLat),
          destLng: Number(form.destLng),
        }),
      });
      setDistanceKm(res.distanceKm);
      setOptions(res.options);
      if (res.options[0]) {
        setSelectedOption(res.options[0]);
        setTruckCount(res.options[0].trucksNeeded || 1);
      } else {
        setSelectedOption(null);
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSearching(false);
    }
  };

  const confirmAndPayBooking = async () => {
    if (!selectedOption) return;
    setSubmitting(true);
    try {
      const created = await apiFetch<{ booking: BookingRecord; bookings: BookingRecord[] }>('/driver-logistics/bookings', {
        method: 'POST',
        body: JSON.stringify({
          orderId: form.orderId || undefined,
          farmerId: form.farmerId || undefined,
          vehicleId: selectedOption.vehicleId,
          produceName: form.produceName,
          quantityKg: Number(form.quantityKg),
          requiresRefrigeration: form.requiresRefrigeration,
          pickupAddress: form.pickupAddress,
          pickupDistrict: form.pickupDistrict,
          pickupLat: Number(form.pickupLat),
          pickupLng: Number(form.pickupLng),
          destinationAddress: form.destinationAddress,
          destinationDistrict: form.destinationDistrict,
          destLat: Number(form.destLat),
          destLng: Number(form.destLng),
          expectedPickupDate: new Date(form.expectedPickupDate).toISOString(),
          expectedDeliveryDate: new Date(form.expectedDeliveryDate).toISOString(),
          truckCount,
        }),
      });

      for (const bk of created.bookings) {
        await apiFetch(`/driver-logistics/bookings/${bk.id}/pay`, { method: 'POST' });
      }

      showToast(
        created.bookings.length > 1
          ? `${created.bookings.length} truck bookings confirmed & demo payment recorded!`
          : `Truck booking ${created.booking.bookingNumber} confirmed & demo payment recorded!`
      );
      setSelectedOption(null);
      await loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const payExistingBooking = async (bookingId: string) => {
    try {
      await apiFetch(`/driver-logistics/bookings/${bookingId}/pay`, { method: 'POST' });
      showToast('Demo transportation payment recorded!');
      await loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const verifyOtpDelivery = async (tripId: string) => {
    const otp = otpInputs[tripId] || '';
    if (!otp.trim()) {
      showToast('Enter the 4-digit delivery verification OTP.', 'error');
      return;
    }
    try {
      await apiFetch(`/driver-logistics/trips/${tripId}/buyer-verify-delivery`, {
        method: 'POST',
        body: JSON.stringify({ otp: otp.trim(), notes: 'Produce received in good condition & OTP verified by buyer.' }),
      });
      showToast('Delivery verified! Trip marked completed and driver earnings updated.');
      await loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading Smart Truck Booking..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Truck className="h-6 w-6 text-forest" /> Buyer Smart Truck Booking & Tracking
          </h1>
          <p className="text-sm text-slate-500">
            Compare verified agricultural trucks, inspect transparent upfront charges, confirm & pay, and track live delivery.
          </p>
        </div>
        <span className="rounded-full bg-forest-50 border border-forest-100 px-3 py-1 text-xs font-bold text-forest">
          Buyer-Paid Logistics (₹0 Cost to Farmer)
        </span>
      </div>

      <DemoBanner text="Demo Transportation Payment & GPS Mode: Fare payments are simulated in local Demo Mode and zero hidden charges are ever added. Real GPS or simulated coordinates are explicitly labelled." />

      {/* Booking Search Form */}
      <form onSubmit={findTrucks} className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">1. Enter Shipment & Pickup / Destination Details</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Link Existing Order (Optional)</label>
            <select
              value={form.orderId}
              onChange={(e) => selectOrder(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">-- Custom Shipment --</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} — {o.produceName} ({o.quantityKg} kg)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Registered Farm Pickup</label>
            <select
              value={form.farmerId}
              onChange={(e) => selectFarmerLocation(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Custom Pickup Location</option>
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.farmName} ({f.district})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Produce Name *</label>
            <input
              required
              value={form.produceName}
              onChange={(e) => setForm({ ...form, produceName: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pickup Address *</label>
            <input
              required
              value={form.pickupAddress}
              onChange={(e) => setForm({ ...form, pickupAddress: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Destination Address *</label>
            <input
              required
              value={form.destinationAddress}
              onChange={(e) => setForm({ ...form, destinationAddress: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity (kg) *</label>
            <input
              type="number"
              min="50"
              required
              value={form.quantityKg}
              onChange={(e) => setForm({ ...form, quantityKg: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Pickup Date</label>
            <input
              type="date"
              required
              value={form.expectedPickupDate}
              onChange={(e) => setForm({ ...form, expectedPickupDate: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Delivery Date</label>
            <input
              type="date"
              required
              value={form.expectedDeliveryDate}
              onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requiresRefrigeration}
                onChange={(e) => setForm({ ...form, requiresRefrigeration: e.target.checked })}
                className="rounded text-forest"
              />
              <Snowflake className="h-4 w-4 text-sky-600" /> Require Refrigerated Cold-Chain Truck
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={searching}
          className="rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white hover:bg-forest-700 transition-colors"
        >
          {searching ? 'Calculating Routes & Trucks...' : 'Find Smart Truck Recommendations'}
        </button>
      </form>

      {/* Recommended Trucks Comparison */}
      {options.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              2. Compare Available Trucks ({distanceKm} km Route Estimate)
            </h2>
            <span className="text-xs text-slate-500">Sorted by Smart Fit Score (Capacity, Cold-Chain & Driver Rating)</span>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {options.map((opt) => {
              const isSelected = selectedOption?.vehicleId === opt.vehicleId;
              return (
                <div
                  key={opt.vehicleId}
                  onClick={() => {
                    setSelectedOption(opt);
                    setTruckCount(opt.trucksNeeded || 1);
                  }}
                  className={`rounded-2xl border p-5 cursor-pointer transition-all bg-white ${
                    isSelected ? 'border-forest ring-2 ring-forest/20 shadow-md' : 'border-slate-200 hover:border-forest/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-forest-50 text-forest px-2.5 py-0.5 text-[11px] font-bold">
                        {opt.recommendationScore}% Smart Match
                      </span>
                      <h3 className="font-bold text-slate-900 mt-2">{opt.vehicleType}</h3>
                      <p className="text-xs text-slate-500 font-mono">{opt.vehicleNumber}</p>
                    </div>
                    {opt.hasColdStorage && (
                      <span className="rounded-lg bg-sky-50 text-sky-700 px-2 py-1 text-[11px] font-bold flex items-center gap-1">
                        <Snowflake className="h-3 w-3" /> Cold
                      </span>
                    )}
                  </div>

                  <div className="mt-3 text-xs text-slate-600 space-y-1">
                    <p>Driver: <strong>{opt.driverName}</strong> ({opt.driverRating.toFixed(1)} <Star className="inline h-3 w-3 text-amber-500" />)</p>
                    <p>Max Capacity: <strong>{opt.capacityKg.toLocaleString()} kg</strong></p>
                    <p>Estimated Arrival (ETA): <strong>{opt.etaMinutes} mins</strong></p>
                    <p className="text-emerald-800 bg-emerald-50 rounded-lg px-2 py-1 mt-2">{opt.recommendationReason}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-slate-500">Transparent Total {opt.trucksNeeded > 1 ? `(${opt.trucksNeeded} trucks)` : '(1 truck)'}</p>
                      <p className="text-lg font-extrabold text-forest">{formatINR(opt.multiTruckTotalPayable)}</p>
                    </div>
                    <button
                      type="button"
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        isSelected ? 'bg-forest text-white' : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Select'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Transparent Fare Breakdown & Confirm/Pay Card */}
          {selectedOption && (
            <div className="rounded-2xl bg-white border-2 border-forest/30 p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    3. Transparent Fare Breakdown & Confirmation
                  </h3>
                  <p className="text-xs text-slate-500">
                    All charges shown upfront. Only Buyers pay for transportation bookings.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700">Number of Trucks:</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={truckCount}
                    onChange={(e) => setTruckCount(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                    className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-sm font-bold text-center"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-warmwhite rounded-xl p-4 border border-slate-200 text-xs">
                <div>
                  <p className="text-slate-500">Base Fare (x{truckCount})</p>
                  <p className="font-bold text-slate-900 text-sm">{formatINR(selectedOption.farePerTruck.baseFare * truckCount)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Distance ({distanceKm} km)</p>
                  <p className="font-bold text-slate-900 text-sm">{formatINR(selectedOption.farePerTruck.distanceCharge * truckCount)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Loading / Unloading</p>
                  <p className="font-bold text-slate-900 text-sm">{formatINR(selectedOption.farePerTruck.loadingCharge * truckCount)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Cold-Chain Surcharge</p>
                  <p className="font-bold text-slate-900 text-sm">{formatINR(selectedOption.farePerTruck.refrigerationCharge * truckCount)}</p>
                </div>
                <div>
                  <p className="text-slate-500">GST (5%)</p>
                  <p className="font-bold text-slate-900 text-sm">{formatINR(selectedOption.farePerTruck.taxAmount * truckCount)}</p>
                </div>
                <div className="border-t sm:border-t-0 sm:border-l border-slate-300 sm:pl-3">
                  <p className="text-forest font-bold">Final Payable</p>
                  <p className="font-extrabold text-forest text-base">{formatINR(selectedOption.farePerTruck.totalPayable * truckCount)}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={confirmAndPayBooking}
                  disabled={submitting}
                  className="rounded-xl bg-forest px-6 py-3 text-sm font-bold text-white hover:bg-forest-700 transition-colors disabled:opacity-60"
                >
                  {submitting
                    ? 'Confirming Booking & Processing Demo Payment...'
                    : `Confirm Booking & Pay ${formatINR(selectedOption.farePerTruck.totalPayable * truckCount)} (Demo)`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Existing Buyer Bookings & Tracking */}
      <div className="space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">Your Truck Bookings & Active Shipments ({bookings.length})</h2>
        {bookings.length === 0 ? (
          <EmptyState
            title="No truck bookings yet"
            description="Search for recommended trucks above to book transport from a farmer's location."
          />
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => {
              const latestLoc = b.trip?.locations?.[0];
              const truckLat = latestLoc?.latitude ?? b.driver?.currentLat;
              const truckLng = latestLoc?.longitude ?? b.driver?.currentLng;
              return (
                <div key={b.id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold bg-slate-100 px-2.5 py-1 rounded-lg">{b.bookingNumber}</span>
                        {b.bookingGroupCode && (
                          <span className="text-xs font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-lg">
                            Multi-Truck Group: {b.bookingGroupCode}
                          </span>
                        )}
                        <StatusBadge status={b.trip?.status || b.status} />
                        <StatusBadge status={b.paymentStatus} />
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-2">
                        {b.produceName} — {b.quantityKg.toLocaleString()} kg ({b.distanceKm} km)
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        <MapPin className="inline h-3.5 w-3.5 text-forest" /> {b.pickupAddress} → {b.destinationAddress}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total Fare</p>
                      <p className="text-lg font-extrabold text-forest">{formatINR(b.fare?.totalPayable || 0)}</p>
                      {b.paymentStatus !== 'PAID' && (
                        <button
                          onClick={() => void payExistingBooking(b.id)}
                          className="mt-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Pay Now (Demo)
                        </button>
                      )}
                    </div>
                  </div>

                  {b.driver && b.vehicle && (
                    <div className="grid sm:grid-cols-3 gap-3 rounded-xl bg-warmwhite p-3.5 border border-slate-200 text-xs">
                      <div>
                        <p className="text-slate-500">Assigned Driver</p>
                        <p className="font-bold text-slate-900">{b.driver.fullName}</p>
                        <p className="text-slate-600 flex items-center gap-1"><Phone className="h-3 w-3" /> {b.driver.mobileNumber}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Vehicle Details</p>
                        <p className="font-bold text-slate-900">{b.vehicle.vehicleNumber}</p>
                        <p className="text-slate-600">{b.vehicle.vehicleType}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Estimated Arrival & OTP</p>
                        <p className="font-bold text-slate-900">{b.trip?.etaMinutes ?? 60} mins remaining</p>
                        {b.trip?.deliveryOtp && (
                          <p className="font-mono font-bold text-forest">Delivery OTP: {b.trip.deliveryOtp}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {b.trip && (
                    <>
                      <TripMapCard
                        pickupLat={b.pickupLat}
                        pickupLng={b.pickupLng}
                        pickupLabel={b.pickupAddress}
                        destLat={b.destLat}
                        destLng={b.destLng}
                        destLabel={b.destinationAddress}
                        truckLat={truckLat}
                        truckLng={truckLng}
                        truckLabel={b.vehicle?.vehicleNumber}
                        isSimulated={b.trip.isSimulatedGps}
                        sharingActive={b.trip.locationSharingActive}
                      />

                      {!b.trip.deliveryVerifiedByBuyer && b.trip.status !== 'DELIVERY_COMPLETED' && (
                        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                          <div className="flex-1 text-xs text-emerald-900">
                            <p className="font-bold">OTP Delivery Confirmation</p>
                            <p>Once produce arrives at destination, enter OTP <strong className="font-mono">{b.trip.deliveryOtp}</strong> to complete the trip and release driver earnings.</p>
                          </div>
                          <input
                            type="text"
                            placeholder="Enter 4-digit OTP"
                            value={otpInputs[b.trip.id] ?? b.trip.deliveryOtp ?? ''}
                            onChange={(e) => setOtpInputs({ ...otpInputs, [b.trip!.id]: e.target.value })}
                            className="w-32 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-mono font-bold text-center"
                          />
                          <button
                            onClick={() => void verifyOtpDelivery(b.trip!.id)}
                            className="rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white hover:bg-forest-700"
                          >
                            Verify Delivery & Complete
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ==========================================
// 2. FARMER TRUCK TRACKING PAGE (ZERO COST)
// ==========================================
export function FarmerTruckTrackingPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);

  const load = async () => {
    try {
      const d = await apiFetch<{ bookings: BookingRecord[] }>('/driver-logistics/farmer-tracking');
      setBookings(d.bookings);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const confirmPickup = async (tripId: string) => {
    try {
      await apiFetch(`/driver-logistics/trips/${tripId}/farmer-confirm-pickup`, {
        method: 'POST',
        body: JSON.stringify({ notes: 'Produce loaded onto assigned truck and handed over by farmer.' }),
      });
      showToast('Pickup confirmed! Buyer has been notified.');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading assigned trucks..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Truck className="h-6 w-6 text-forest" /> Farm Pickup & Truck Tracking
          </h1>
          <p className="text-sm text-slate-500">
            Track trucks sent by buyers to collect your produce, contact your driver, and confirm loading at zero cost to you.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
          Your Transportation Charge: ₹0 (Paid by Buyer)
        </span>
      </div>

      {bookings.length === 0 ? (
        <EmptyState
          title="No trucks assigned to your farm yet"
          description="When a buyer books transport to pick up your produce, the assigned truck, driver phone number, and live ETA will appear here automatically."
        />
      ) : (
        <div className="space-y-5">
          {bookings.map((b) => {
            const latestLoc = b.trip?.locations?.[0];
            const truckLat = latestLoc?.latitude ?? b.driver?.currentLat;
            const truckLng = latestLoc?.longitude ?? b.driver?.currentLng;
            return (
              <div key={b.id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold bg-slate-100 px-2.5 py-1 rounded-lg">{b.bookingNumber}</span>
                      <StatusBadge status={b.trip?.status || b.status} />
                      <span className="rounded-full bg-emerald-50 text-emerald-800 px-2.5 py-0.5 text-xs font-bold">
                        Farmer Cost: ₹0
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-2">
                      {b.produceName} — {b.quantityKg.toLocaleString()} kg
                    </h3>
                    <p className="text-xs text-slate-600">
                      Buyer: <strong>{b.buyer?.companyName || 'Verified Buyer'}</strong> • Destination: {b.destinationAddress}
                    </p>
                  </div>

                  {b.trip && !b.trip.pickupConfirmedByFarmer && b.trip.status !== 'DELIVERY_COMPLETED' && (
                    <button
                      onClick={() => void confirmPickup(b.trip!.id)}
                      className="rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Confirm Produce Pickup
                    </button>
                  )}
                  {b.trip?.pickupConfirmedByFarmer && (
                    <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      Pickup Digitally Confirmed
                    </span>
                  )}
                </div>

                {b.driver && b.vehicle ? (
                  <div className="grid sm:grid-cols-3 gap-3 rounded-xl bg-warmwhite p-4 border border-slate-200 text-xs">
                    <div>
                      <p className="text-slate-500">Driver Name & Contact</p>
                      <p className="font-bold text-slate-900 text-sm">{b.driver.fullName}</p>
                      <p className="font-semibold text-forest mt-0.5 flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {b.driver.mobileNumber}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Vehicle Registration</p>
                      <p className="font-bold text-slate-900 text-sm font-mono">{b.vehicle.vehicleNumber}</p>
                      <p className="text-slate-600">{b.vehicle.vehicleType}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Estimated Arrival Time</p>
                      <p className="font-bold text-slate-900 text-sm flex items-center gap-1">
                        <Clock className="h-4 w-4 text-forest" /> {b.trip?.etaMinutes ?? 45} mins
                      </p>
                      <p className="text-slate-600">{STAGE_LABELS[b.trip?.status || ''] || b.status}</p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                    Waiting for a verified driver to accept this pickup request. You will receive a notification once assigned.
                  </div>
                )}

                {b.trip && (
                  <TripMapCard
                    pickupLat={b.pickupLat}
                    pickupLng={b.pickupLng}
                    pickupLabel={b.pickupAddress}
                    destLat={b.destLat}
                    destLng={b.destLng}
                    destLabel={b.destinationAddress}
                    truckLat={truckLat}
                    truckLng={truckLng}
                    truckLabel={b.vehicle?.vehicleNumber}
                    isSimulated={b.trip.isSimulatedGps}
                    sharingActive={b.trip.locationSharingActive}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ==========================================
// 3. DRIVER MOBILE-RESPONSIVE DASHBOARD
// ==========================================
export function DriverDashboardPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    driver: {
      id: string;
      fullName: string;
      mobileNumber: string;
      licenceNumber: string;
      verificationStatus: string;
      isAvailable: boolean;
      currentLat: number;
      currentLng: number;
      totalEarnings: number;
      completedTrips: number;
      rating: number;
      vehicles: Array<{
        id: string;
        vehicleNumber: string;
        vehicleType: string;
        vehicleCategory: string;
        capacityKg: number;
        hasColdStorage: boolean;
        status: string;
        breakdownReported: boolean;
        maintenanceNotes?: string | null;
        documents: Array<{ id: string; docType: string; documentNumber: string; verificationStatus: string }>;
      }>;
      earnings: Array<{ id: string; netEarning: number; grossFare: number; payoutStatus: string; payoutRef?: string | null; createdAt: string; trip?: { booking?: { bookingNumber: string; produceName: string } } }>;
      emergencyReports: Array<{ id: string; reportType: string; severity: string; description: string; status: string; adminNotes?: string | null; createdAt: string }>;
    };
    stats: {
      newRequestsCount: number;
      acceptedBookingsCount: number;
      activeTripsCount: number;
      completedTripsCount: number;
      totalEarnings: number;
      pendingEarnings: number;
    };
    openRequests: BookingRecord[];
    trips: TripRecord[];
    tripStages: string[];
  } | null>(null);

  const [vehicleForm, setVehicleForm] = useState({
    vehicleNumber: '',
    vehicleType: 'Pickup Vehicle (Bolero)',
    vehicleCategory: 'PICKUP',
    capacityKg: '2500',
    hasColdStorage: false,
    insuranceNumber: '',
    fitnessCertNumber: '',
  });
  const [emergencyForm, setEmergencyForm] = useState({
    tripId: '',
    reportType: 'DELAY',
    description: '',
  });

  const load = async () => {
    try {
      const res = await apiFetch<typeof data>('/driver-logistics/driver/overview');
      setData(res);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleAvailability = async () => {
    if (!data) return;
    try {
      await apiFetch('/driver-logistics/driver/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !data.driver.isAvailable }),
      });
      showToast(!data.driver.isAvailable ? 'You are now AVAILABLE for booking requests.' : 'Status set to OFF DUTY.');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const acceptBooking = async (bookingId: string) => {
    try {
      await apiFetch(`/driver-logistics/driver/bookings/${bookingId}/accept`, { method: 'POST' });
      showToast('Booking accepted! Buyer and farmer have been notified.');
      setSearchParams({ tab: 'trips' });
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const rejectBooking = async (bookingId: string) => {
    try {
      await apiFetch(`/driver-logistics/driver/bookings/${bookingId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Driver currently unavailable for this route.' }),
      });
      showToast('Booking request declined.');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const advanceTripStage = async (tripId: string, nextStatus: string) => {
    try {
      await apiFetch(`/driver-logistics/driver/trips/${tripId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note: `Updated by driver to ${STAGE_LABELS[nextStatus] || nextStatus}` }),
      });
      showToast(`Trip updated: ${STAGE_LABELS[nextStatus] || nextStatus}`);
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const shareGpsLocation = async (tripId: string, simulated: boolean) => {
    if (!simulated && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            await apiFetch(`/driver-logistics/driver/trips/${tripId}/location`, {
              method: 'POST',
              body: JSON.stringify({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                isSimulated: false,
              }),
            });
            showToast('Live browser GPS location shared with buyer and farmer!');
            await load();
          } catch (err) {
            showToast((err as Error).message, 'error');
          }
        },
        async () => {
          await apiFetch(`/driver-logistics/driver/trips/${tripId}/location`, {
            method: 'POST',
            body: JSON.stringify({ isSimulated: true }),
          });
          showToast('GPS permission unavailable — shared labelled Simulated GPS checkpoint instead.', 'info');
          await load();
        }
      );
      return;
    }

    try {
      await apiFetch(`/driver-logistics/driver/trips/${tripId}/location`, {
        method: 'POST',
        body: JSON.stringify({ isSimulated: true }),
      });
      showToast('Simulated GPS checkpoint sent to buyer & farmer.');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const uploadProofPhoto = async (tripId: string, file: File) => {
    try {
      const fd = new FormData();
      fd.append('photo', file);
      fd.append('notes', 'Delivery photo proof uploaded by driver');
      await apiFetch(`/driver-logistics/driver/trips/${tripId}/proof`, {
        method: 'POST',
        body: fd,
      });
      showToast('Delivery proof photo uploaded!');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const addVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/driver-logistics/driver/vehicles', {
        method: 'POST',
        body: JSON.stringify({ ...vehicleForm, capacityKg: Number(vehicleForm.capacityKg) }),
      });
      showToast('Vehicle registered under your driver profile!');
      setVehicleForm({
        vehicleNumber: '',
        vehicleType: 'Pickup Vehicle (Bolero)',
        vehicleCategory: 'PICKUP',
        capacityKg: '2500',
        hasColdStorage: false,
        insuranceNumber: '',
        fitnessCertNumber: '',
      });
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const toggleVehicleBreakdown = async (vehicleId: string, currentlyBroken: boolean) => {
    try {
      await apiFetch(`/driver-logistics/driver/vehicles/${vehicleId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          breakdownReported: !currentlyBroken,
          status: !currentlyBroken ? 'MAINTENANCE' : 'AVAILABLE',
          maintenanceNotes: !currentlyBroken ? 'Breakdown / maintenance reported by driver.' : 'Cleared for duty.',
        }),
      });
      showToast(!currentlyBroken ? 'Vehicle marked for maintenance.' : 'Vehicle marked AVAILABLE.');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const submitEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/driver-logistics/driver/emergencies', {
        method: 'POST',
        body: JSON.stringify(emergencyForm),
      });
      showToast('Report submitted! Admin support, buyer & farmer notified.');
      setEmergencyForm({ tripId: '', reportType: 'DELAY', description: '' });
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading || !data) return <LoadingSpinner label="Loading Driver Portal..." />;

  const { driver, stats, openRequests, trips, tripStages } = data;
  const setTab = (tab: string) => setSearchParams({ tab });

  return (
    <div className="space-y-6">
      {/* Header & Availability Switch */}
      <div className="rounded-2xl bg-forest text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold">{driver.fullName}</h1>
            <StatusBadge status={driver.verificationStatus} />
          </div>
          <p className="text-xs text-emerald-100 mt-1">
            Licence: {driver.licenceNumber} • Mobile: {driver.mobileNumber} • Rating: {driver.rating.toFixed(1)} ★
          </p>
        </div>

        <button
          onClick={toggleAvailability}
          className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors ${
            driver.isAvailable
              ? 'bg-emerald-400 text-forest hover:bg-emerald-300'
              : 'bg-white/15 text-white hover:bg-white/25 border border-white/25'
          }`}
        >
          {driver.isAvailable ? '● ONLINE — Available for Trips' : '○ OFFLINE — Tap to Go Online'}
        </button>
      </div>

      {driver.verificationStatus !== 'VERIFIED' && (
        <DemoBanner text="Verification Pending / Restricted: Admin must verify your driving licence and vehicle fitness certificates before you can accept confirmed bookings." />
      )}

      {/* Mobile-friendly Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'overview', label: `Overview & Requests (${stats.newRequestsCount})` },
          { id: 'trips', label: `Active Trips (${stats.activeTripsCount})` },
          { id: 'vehicle', label: `Vehicles & Docs (${driver.vehicles.length})` },
          { id: 'earnings', label: `Earnings (${formatINR(stats.totalEarnings)})` },
          { id: 'safety', label: 'Safety & SOS' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === t.id ? 'bg-forest text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard title="New Requests" value={stats.newRequestsCount} icon={<Truck className="h-5 w-5" />} />
        <StatCard title="Accepted" value={stats.acceptedBookingsCount} icon={<CheckCircle2 className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Active Trips" value={stats.activeTripsCount} icon={<Navigation className="h-5 w-5" />} accent="amber" />
        <StatCard title="Completed" value={stats.completedTripsCount} icon={<ShieldCheck className="h-5 w-5" />} />
        <StatCard title="Total Earnings" value={formatINR(stats.totalEarnings)} subtitle={`Pending: ${formatINR(stats.pendingEarnings)}`} icon={<Wallet className="h-5 w-5" />} accent="earth" />
      </div>

      {/* TAB: OVERVIEW & BOOKING REQUESTS */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">Incoming Booking Requests ({openRequests.length})</h2>
          {openRequests.length === 0 ? (
            <EmptyState
              title="No open booking requests right now"
              description="Keep your availability ONLINE. When buyers confirm & pay for transport near your district, requests appear here."
            />
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {openRequests.map((req) => (
                <div key={req.id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded">{req.bookingNumber}</span>
                      <h3 className="font-bold text-slate-900 mt-1.5">{req.produceName} ({req.quantityKg} kg)</h3>
                      <p className="text-xs text-slate-500">Buyer: {req.buyer?.companyName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Trip Fare</p>
                      <p className="text-lg font-extrabold text-forest">{formatINR(req.fare?.totalPayable || 0)}</p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 bg-warmwhite p-3 rounded-xl border border-slate-200">
                    <p><strong>Pickup:</strong> {req.pickupAddress}</p>
                    <p><strong>Drop:</strong> {req.destinationAddress}</p>
                    <p><strong>Distance:</strong> {req.distanceKm} km {req.requiresRefrigeration ? '• Cold-Chain Required' : ''}</p>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => void acceptBooking(req.id)}
                      className="flex-1 rounded-xl bg-forest py-2.5 text-xs font-bold text-white hover:bg-forest-700"
                    >
                      Accept Trip
                    </button>
                    <button
                      onClick={() => void rejectBooking(req.id)}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: TRIP MANAGEMENT (10 STAGES + GPS + PHOTO PROOF) */}
      {activeTab === 'trips' && (
        <div className="space-y-5">
          <h2 className="text-lg font-extrabold text-slate-900">Your Trips & 10-Stage Live Progress ({trips.length})</h2>
          {trips.length === 0 ? (
            <EmptyState
              title="No trips yet"
              description="Accept an incoming booking request from the Overview tab to begin a trip."
            />
          ) : (
            trips.map((trip) => {
              const currentIdx = tripStages.indexOf(trip.status);
              const nextStage = currentIdx >= 0 && currentIdx < tripStages.length - 1 ? tripStages[currentIdx + 1] : null;
              const bk = trip.booking;
              const latestLoc = trip.locations[0];
              return (
                <div key={trip.id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold bg-slate-100 px-2.5 py-1 rounded">{bk?.bookingNumber}</span>
                        <StatusBadge status={trip.status} />
                        {trip.pickupConfirmedByFarmer && (
                          <span className="rounded-full bg-emerald-50 text-emerald-800 px-2.5 py-0.5 text-xs font-bold">
                            Farmer Confirmed Pickup
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-2">
                        {bk?.produceName} ({bk?.quantityKg} kg) • {bk?.buyer?.companyName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {bk?.pickupAddress} → {bk?.destinationAddress} ({bk?.distanceKm} km)
                      </p>
                    </div>
                    <p className="text-lg font-extrabold text-forest">{formatINR(bk?.fare?.totalPayable || 0)}</p>
                  </div>

                  {/* 10-Stage Visual Stepper */}
                  <div className="flex flex-wrap gap-1.5">
                    {tripStages.map((stage, idx) => {
                      const done = currentIdx >= idx;
                      return (
                        <span
                          key={stage}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            done ? 'bg-forest text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {idx + 1}. {STAGE_LABELS[stage] || stage}
                        </span>
                      );
                    })}
                  </div>

                  {/* Controls */}
                  {trip.status !== 'DELIVERY_COMPLETED' && trip.status !== 'CANCELLED' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {nextStage && (
                        <button
                          onClick={() => void advanceTripStage(trip.id, nextStage)}
                          className="rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-700"
                        >
                          Advance to: {STAGE_LABELS[nextStage] || nextStage}
                        </button>
                      )}
                      <button
                        onClick={() => void shareGpsLocation(trip.id, false)}
                        className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        Share Live Device GPS
                      </button>
                      <button
                        onClick={() => void shareGpsLocation(trip.id, true)}
                        className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                      >
                        Send Simulated GPS Step
                      </button>
                      <label className="cursor-pointer rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200 flex items-center gap-1.5">
                        <Camera className="h-3.5 w-3.5" /> Upload Proof Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadProofPhoto(trip.id, f);
                          }}
                        />
                      </label>
                    </div>
                  )}

                  {bk && (
                    <TripMapCard
                      pickupLat={bk.pickupLat}
                      pickupLng={bk.pickupLng}
                      pickupLabel={bk.pickupAddress}
                      destLat={bk.destLat}
                      destLng={bk.destLng}
                      destLabel={bk.destinationAddress}
                      truckLat={latestLoc?.latitude ?? driver.currentLat}
                      truckLng={latestLoc?.longitude ?? driver.currentLng}
                      truckLabel={trip.vehicle?.vehicleNumber}
                      isSimulated={trip.isSimulatedGps}
                      sharingActive={trip.locationSharingActive}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: VEHICLES & DOCUMENTS */}
      {activeTab === 'vehicle' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">Your Registered Vehicles</h2>
            {driver.vehicles.map((v) => (
              <div key={v.id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900">{v.vehicleType}</h3>
                    <p className="text-xs font-mono text-slate-600">{v.vehicleNumber} • {v.capacityKg.toLocaleString()} kg</p>
                  </div>
                  <StatusBadge status={v.breakdownReported ? 'MAINTENANCE' : v.status} />
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {v.documents.map((doc) => (
                    <span key={doc.id} className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold">
                      {doc.docType}: {doc.documentNumber} ({doc.verificationStatus})
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => void toggleVehicleBreakdown(v.id, v.breakdownReported)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 ${
                    v.breakdownReported ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  <Wrench className="h-3.5 w-3.5" />
                  {v.breakdownReported ? 'Clear Maintenance & Mark Available' : 'Report Breakdown / Maintenance'}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={addVehicle} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5"><Plus className="h-4 w-4 text-forest" /> Add Another Vehicle</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Vehicle Reg No. (KA-01-XX-1234)"
                value={vehicleForm.vehicleNumber}
                onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleNumber: e.target.value.toUpperCase() })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={vehicleForm.vehicleCategory}
                onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleCategory: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="MINI_TRUCK">Mini Truck</option>
                <option value="PICKUP">Pickup Vehicle</option>
                <option value="MEDIUM_GOODS">Medium Goods</option>
                <option value="LARGE_TRUCK">Large Truck</option>
                <option value="REFRIGERATED">Refrigerated Truck</option>
              </select>
              <input
                required
                placeholder="Vehicle Model"
                value={vehicleForm.vehicleType}
                onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleType: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                placeholder="Capacity (kg)"
                value={vehicleForm.capacityKg}
                onChange={(e) => setVehicleForm({ ...vehicleForm, capacityKg: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                placeholder="Insurance Number"
                value={vehicleForm.insuranceNumber}
                onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceNumber: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                placeholder="Fitness Certificate No."
                value={vehicleForm.fitnessCertNumber}
                onChange={(e) => setVehicleForm({ ...vehicleForm, fitnessCertNumber: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={vehicleForm.hasColdStorage}
                onChange={(e) => setVehicleForm({ ...vehicleForm, hasColdStorage: e.target.checked })}
              />
              Refrigerated Cold Storage Equipped
            </label>
            <button type="submit" className="w-full rounded-xl bg-forest py-2.5 text-xs font-bold text-white">
              Register Vehicle
            </button>
          </form>
        </div>
      )}

      {/* TAB: EARNINGS & PAYOUTS */}
      {activeTab === 'earnings' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
          <h2 className="text-lg font-extrabold text-slate-900 mb-4">Trip-Wise Earnings Statement</h2>
          {driver.earnings.length === 0 ? (
            <EmptyState
              title="No completed trip earnings yet"
              description="Once a buyer verifies delivery via OTP, your net trip earnings appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Booking</th>
                    <th className="py-2 pr-4">Produce</th>
                    <th className="py-2 pr-4">Gross Fare</th>
                    <th className="py-2 pr-4">Net Earning</th>
                    <th className="py-2 pr-4">Payout Status</th>
                    <th className="py-2">Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {driver.earnings.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2.5 pr-4 font-mono font-bold">{e.trip?.booking?.bookingNumber || e.id.slice(-6)}</td>
                      <td className="py-2.5 pr-4">{e.trip?.booking?.produceName || 'Agricultural Load'}</td>
                      <td className="py-2.5 pr-4">{formatINR(e.grossFare)}</td>
                      <td className="py-2.5 pr-4 font-bold text-forest">{formatINR(e.netEarning)}</td>
                      <td className="py-2.5 pr-4"><StatusBadge status={e.payoutStatus} /></td>
                      <td className="py-2.5 font-mono text-slate-500">{e.payoutRef || 'Pending Admin'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: SAFETY, SOS, DELAY & CANCELLATION */}
      {activeTab === 'safety' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={submitEmergency} className="rounded-2xl bg-white border border-red-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-extrabold text-red-700 flex items-center gap-2">
              <Siren className="h-5 w-5" /> Emergency SOS, Breakdown & Delay Desk
            </h2>
            <p className="text-xs text-slate-600">Alerts are immediately sent to AgriDirect Admin Dispatch, the Buyer, and the Farmer.</p>
            <select
              value={emergencyForm.reportType}
              onChange={(e) => setEmergencyForm({ ...emergencyForm, reportType: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="SOS">Emergency SOS (Urgent Assistance)</option>
              <option value="BREAKDOWN">Vehicle Breakdown</option>
              <option value="DELAY">Traffic / Weather Delay</option>
              <option value="CANCELLATION_REQUEST">Trip Cancellation Request</option>
            </select>
            <select
              value={emergencyForm.tripId}
              onChange={(e) => setEmergencyForm({ ...emergencyForm, tripId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">-- Select Related Trip (Optional) --</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.booking?.bookingNumber} — {t.booking?.produceName}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              placeholder="Describe issue, current highway/landmark, or cancellation reason..."
              value={emergencyForm.description}
              onChange={(e) => setEmergencyForm({ ...emergencyForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700">
              Send Alert to Admin & Stakeholders
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-900">Your Support & Incident History</h3>
            {driver.emergencyReports.length === 0 ? (
              <p className="text-xs text-slate-500">No SOS, delay, or breakdown incidents reported.</p>
            ) : (
              driver.emergencyReports.map((rep) => (
                <div key={rep.id} className="rounded-xl bg-warmwhite p-3 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{rep.reportType}</span>
                    <StatusBadge status={rep.status} />
                  </div>
                  <p className="text-slate-600">{rep.description}</p>
                  {rep.adminNotes && <p className="text-forest font-semibold">Admin: {rep.adminNotes}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 4. ADMIN SMART LOGISTICS CONTROL CENTER
// ==========================================
export function AdminLogisticsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    drivers: Array<{
      id: string;
      fullName: string;
      mobileNumber: string;
      licenceNumber: string;
      verificationStatus: string;
      isAvailable: boolean;
      completedTrips: number;
      totalEarnings: number;
      user: { id: string; email: string; isActive: boolean };
      vehicles: Array<{ id: string; vehicleNumber: string; vehicleType: string; capacityKg: number; documents: Array<{ docType: string; documentNumber: string; verificationStatus: string }> }>;
    }>;
    bookings: BookingRecord[];
    pricingRules: Array<{
      id: string;
      vehicleCategory: string;
      label: string;
      baseFareInr: number;
      ratePerKmInr: number;
      loadingChargeInr: number;
      refrigeratedSurchargePct: number;
      taxPct: number;
    }>;
    emergencies: Array<{
      id: string;
      reportType: string;
      description: string;
      status: string;
      driver: { fullName: string; mobileNumber: string };
      trip?: { booking?: { bookingNumber: string } } | null;
    }>;
    earnings: Array<{
      id: string;
      netEarning: number;
      payoutStatus: string;
      payoutRef?: string | null;
      driver: { fullName: string };
      trip?: { booking?: { bookingNumber: string } };
    }>;
    analytics: {
      totalDrivers: number;
      verifiedDrivers: number;
      availableDrivers: number;
      totalBookings: number;
      activeTrips: number;
      completedTrips: number;
      totalFreightValue: number;
      openEmergencies: number;
    };
  } | null>(null);

  const [ruleDrafts, setRuleDrafts] = useState<Record<string, { baseFareInr: number; ratePerKmInr: number; loadingChargeInr: number; refrigeratedSurchargePct: number; taxPct: number }>>({});

  const load = async () => {
    try {
      const res = await apiFetch<typeof data>('/driver-logistics/admin/overview');
      setData(res);
      if (res) {
        const drafts: typeof ruleDrafts = {};
        res.pricingRules.forEach((r) => {
          drafts[r.vehicleCategory] = {
            baseFareInr: r.baseFareInr,
            ratePerKmInr: r.ratePerKmInr,
            loadingChargeInr: r.loadingChargeInr,
            refrigeratedSurchargePct: r.refrigeratedSurchargePct,
            taxPct: r.taxPct,
          };
        });
        setRuleDrafts(drafts);
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const verifyDriver = async (driverId: string, status: 'VERIFIED' | 'REJECTED') => {
    await apiFetch(`/driver-logistics/admin/drivers/${driverId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes: status === 'VERIFIED' ? 'Licence & fitness certificates verified by Admin.' : 'Document check failed.' }),
    });
    showToast(`Driver marked ${status}`);
    await load();
  };

  const toggleDriverActive = async (driverId: string, isActive: boolean) => {
    await apiFetch(`/driver-logistics/admin/drivers/${driverId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    showToast(isActive ? 'Driver account activated' : 'Driver account suspended');
    await load();
  };

  const savePricingRule = async (category: string) => {
    await apiFetch(`/driver-logistics/admin/pricing-rules/${category}`, {
      method: 'PUT',
      body: JSON.stringify(ruleDrafts[category]),
    });
    showToast(`Updated pricing rules for ${category}`);
    await load();
  };

  const resolveEmergency = async (id: string) => {
    await apiFetch(`/driver-logistics/admin/emergencies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'RESOLVED', adminNotes: 'Resolved by Admin Logistics Control Desk.' }),
    });
    showToast('Emergency alert resolved');
    await load();
  };

  const settlePayout = async (id: string) => {
    await apiFetch(`/driver-logistics/admin/earnings/${id}/payout`, { method: 'PATCH' });
    showToast('Driver payout marked PAID (Demo)');
    await load();
  };

  if (loading || !data) return <LoadingSpinner label="Loading Admin Logistics Center..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Truck className="h-6 w-6 text-forest" /> Admin Smart Logistics & Driver Control Center
        </h1>
        <p className="text-sm text-slate-500">Verify driver documents, manage pricing rules, monitor trips, and resolve breakdowns or emergencies.</p>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Verified / Total Drivers" value={`${data.analytics.verifiedDrivers} / ${data.analytics.totalDrivers}`} subtitle={`${data.analytics.availableDrivers} currently online`} icon={<ShieldCheck className="h-5 w-5" />} />
        <StatCard title="Total Bookings" value={data.analytics.totalBookings} subtitle={`${data.analytics.activeTrips} active trips`} icon={<Truck className="h-5 w-5" />} accent="leaf" />
        <StatCard title="Freight Value" value={formatINR(data.analytics.totalFreightValue)} subtitle={`${data.analytics.completedTrips} completed deliveries`} icon={<Wallet className="h-5 w-5" />} accent="earth" />
        <StatCard title="Open Emergencies" value={data.analytics.openEmergencies} icon={<AlertTriangle className="h-5 w-5" />} accent="amber" />
      </div>

      {/* Driver Approvals & Accounts */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">Driver Verification & Fleet Oversight</h2>
        <div className="space-y-3">
          {data.drivers.map((d) => (
            <div key={d.id} className="rounded-xl bg-warmwhite border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{d.fullName}</span>
                  <StatusBadge status={d.verificationStatus} />
                  {!d.user.isActive && <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[11px] font-bold">SUSPENDED</span>}
                </div>
                <p className="text-xs text-slate-600">
                  {d.user.email} • {d.mobileNumber} • Licence: <span className="font-mono">{d.licenceNumber}</span>
                </p>
                <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                  {d.vehicles.map((v) => (
                    <span key={v.id} className="bg-white border border-slate-200 rounded px-2 py-0.5">
                      {v.vehicleNumber} ({v.vehicleType}, {v.capacityKg} kg)
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {d.verificationStatus !== 'VERIFIED' && (
                  <button onClick={() => void verifyDriver(d.id, 'VERIFIED')} className="rounded-lg bg-forest px-3 py-1.5 text-xs font-bold text-white">
                    Approve Driver & Docs
                  </button>
                )}
                {d.verificationStatus === 'PENDING' && (
                  <button onClick={() => void verifyDriver(d.id, 'REJECTED')} className="rounded-lg bg-red-50 text-red-700 border border-red-200 px-3 py-1.5 text-xs font-bold">
                    Reject
                  </button>
                )}
                <button
                  onClick={() => void toggleDriverActive(d.id, !d.user.isActive)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  {d.user.isActive ? 'Suspend Account' : 'Reactivate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pricing Rules Manager */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">Transparent Transportation Pricing Rules</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Base Fare (₹)</th>
                <th className="py-2 pr-3">Rate / km (₹)</th>
                <th className="py-2 pr-3">Loading (₹)</th>
                <th className="py-2 pr-3">Cold %</th>
                <th className="py-2 pr-3">GST %</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.pricingRules.map((r) => {
                const draft = ruleDrafts[r.vehicleCategory] || r;
                return (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-bold text-slate-800">{r.label}</td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        value={draft.baseFareInr}
                        onChange={(e) => setRuleDrafts({ ...ruleDrafts, [r.vehicleCategory]: { ...draft, baseFareInr: Number(e.target.value) } })}
                        className="w-20 rounded border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        value={draft.ratePerKmInr}
                        onChange={(e) => setRuleDrafts({ ...ruleDrafts, [r.vehicleCategory]: { ...draft, ratePerKmInr: Number(e.target.value) } })}
                        className="w-16 rounded border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        value={draft.loadingChargeInr}
                        onChange={(e) => setRuleDrafts({ ...ruleDrafts, [r.vehicleCategory]: { ...draft, loadingChargeInr: Number(e.target.value) } })}
                        className="w-20 rounded border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        value={draft.refrigeratedSurchargePct}
                        onChange={(e) => setRuleDrafts({ ...ruleDrafts, [r.vehicleCategory]: { ...draft, refrigeratedSurchargePct: Number(e.target.value) } })}
                        className="w-16 rounded border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        value={draft.taxPct}
                        onChange={(e) => setRuleDrafts({ ...ruleDrafts, [r.vehicleCategory]: { ...draft, taxPct: Number(e.target.value) } })}
                        className="w-16 rounded border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="py-2.5">
                      <button onClick={() => void savePricingRule(r.vehicleCategory)} className="rounded-lg bg-forest px-3 py-1 text-white font-bold">
                        Save
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Emergencies & Driver Payouts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">Emergencies, Breakdowns & Cancellations</h2>
          {data.emergencies.length === 0 ? (
            <p className="text-xs text-slate-500">No incident reports filed.</p>
          ) : (
            data.emergencies.map((em) => (
              <div key={em.id} className="rounded-xl bg-warmwhite border border-slate-200 p-3 text-xs flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-red-700">{em.reportType}</span>
                    <StatusBadge status={em.status} />
                  </div>
                  <p className="font-semibold text-slate-800 mt-1">{em.driver.fullName} ({em.driver.mobileNumber})</p>
                  <p className="text-slate-600">{em.description}</p>
                </div>
                {em.status !== 'RESOLVED' && (
                  <button onClick={() => void resolveEmergency(em.id)} className="rounded-lg bg-forest px-3 py-1.5 text-white font-bold shrink-0">
                    Resolve
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">Driver Earnings & Payout Ledger</h2>
          {data.earnings.length === 0 ? (
            <p className="text-xs text-slate-500">No completed trip earnings recorded yet.</p>
          ) : (
            data.earnings.map((er) => (
              <div key={er.id} className="rounded-xl bg-warmwhite border border-slate-200 p-3 text-xs flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">{er.driver.fullName} — {formatINR(er.netEarning)}</p>
                  <p className="text-slate-500">Trip {er.trip?.booking?.bookingNumber} • {er.payoutRef || 'Awaiting Payout'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={er.payoutStatus} />
                  {er.payoutStatus !== 'PAID' && (
                    <button onClick={() => void settlePayout(er.id)} className="rounded-lg bg-forest px-3 py-1.5 text-white font-bold">
                      Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
