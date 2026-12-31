import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Sprout, Lock, Mail, ArrowLeft, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch, setToken } from '../lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Farmer (Ravi Farms)', email: 'ravi@agridirect.in', role: 'FARMER' },
  { label: 'Buyer (FreshMart)', email: 'buyer@agridirect.in', role: 'BUYER' },
  { label: 'Driver (Suresh Yadav)', email: 'driver@agridirect.in', role: 'DRIVER' },
  { label: 'Logistics (Kaveri Cold Chain)', email: 'logistics@agridirect.in', role: 'LOGISTICS' },
  { label: 'Platform Admin', email: 'admin@agridirect.in', role: 'ADMIN' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('ravi@agridirect.in');
  const [password, setPassword] = useState('Demo@123');
  const [submitting, setSubmitting] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  const routeByRole = (role: string) => {
    if (role === 'FARMER') navigate('/farmer/dashboard');
    else if (role === 'BUYER') navigate('/buyer/dashboard');
    else if (role === 'ADMIN') navigate('/admin/dashboard');
    else if (role === 'DRIVER') navigate('/driver/dashboard');
    else if (role === 'LOGISTICS') navigate('/logistics/dashboard');
    else navigate('/marketplace');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const u = await login(email, password);
      showToast(`Welcome back, ${u.name}!`);
      routeByRole(u.role);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Demo@123');
    setSubmitting(true);
    try {
      const u = await login(demoEmail, 'Demo@123');
      showToast(`Signed in as ${u.name} (${u.role})`);
      routeByRole(u.role);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      showToast(res.message, 'info');
      setShowForgot(false);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-warmwhite flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 rounded-3xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        {/* Left Brand Panel */}
        <div className="bg-forest text-white p-8 flex flex-col justify-between">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 text-emerald-200 text-xs font-semibold hover:text-white mb-8">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
            </Link>
            <div className="flex items-center gap-2.5 mb-4">
              <Sprout className="h-7 w-7 text-emerald-300" />
              <span className="text-2xl font-extrabold">AgriDirect</span>
            </div>
            <p className="text-sm text-emerald-100/90 leading-relaxed">
              Sign in to access your role-specific agricultural intelligence, direct negotiations, reverse auctions, and supply chain dashboard.
            </p>
          </div>

          <div className="mt-8">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-300 mb-3">
              One-Click Demo Accounts (Password: Demo@123)
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => void quickDemoLogin(acc.email)}
                  className="w-full text-left rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-2.5 transition-colors flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold">{acc.label}</p>
                    <p className="text-[11px] text-emerald-200">{acc.email}</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase bg-emerald-400/20 text-emerald-200 px-2 py-0.5 rounded-full">
                    {acc.role}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 flex flex-col justify-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Sign In</h1>
          <p className="text-sm text-slate-500 mt-1">Enter your AgriDirect credentials below.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest/30"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <button type="button" onClick={() => setShowForgot(true)} className="text-forest font-semibold hover:underline">
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-forest py-3 text-sm font-bold text-white hover:bg-forest-700 transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In to AgriDirect'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-xs text-slate-600 space-y-2">
            <p className="font-semibold text-slate-800">New to AgriDirect? Register as:</p>
            <div className="flex flex-wrap gap-2">
              <Link to="/register/farmer" className="rounded-lg bg-forest-50 text-forest px-3 py-1.5 font-semibold hover:bg-forest-100">
                Farmer
              </Link>
              <Link to="/register/buyer" className="rounded-lg bg-earth-pale text-earth px-3 py-1.5 font-semibold hover:bg-amber-100">
                Buyer / Company
              </Link>
              <Link to="/register/driver" className="rounded-lg bg-emerald-50 text-emerald-800 px-3 py-1.5 font-semibold hover:bg-emerald-100">
                Truck Driver
              </Link>
              <Link to="/register/logistics" className="rounded-lg bg-slate-100 text-slate-700 px-3 py-1.5 font-semibold hover:bg-slate-200">
                Logistics Provider
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgot && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center gap-2 text-forest mb-2">
              <KeyRound className="h-5 w-5" />
              <h3 className="font-bold text-lg">Reset Password</h3>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Enter your registered email address. In local Demo Mode, use password <code className="bg-slate-100 px-1 rounded">Demo@123</code> for seeded accounts.
            </p>
            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowForgot(false)} className="px-4 py-2 text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white">
                  Request Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function RegisterPage({ role }: { role: 'FARMER' | 'BUYER' | 'LOGISTICS' | 'DRIVER' }) {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);

  const onSubmit = async (values: Record<string, unknown>) => {
    try {
      let body: BodyInit;
      if (role === 'DRIVER' && profilePhoto) {
        const fd = new FormData();
        Object.entries(values).forEach(([k, v]) => {
          if (v !== undefined && v !== null) fd.append(k, String(v));
        });
        fd.append('role', role);
        fd.append('profilePhoto', profilePhoto);
        body = fd;
      } else {
        body = JSON.stringify({ ...values, role });
      }

      const data = await apiFetch<{ token: string; user: { role: string } }>('/auth/register', {
        method: 'POST',
        body,
      });
      setToken(data.token);
      await refreshUser();
      showToast('Account registered successfully! Verification queued for Admin review.');
      if (role === 'FARMER') navigate('/farmer/dashboard');
      else if (role === 'BUYER') navigate('/buyer/dashboard');
      else if (role === 'DRIVER') navigate('/driver/dashboard');
      else navigate('/logistics/dashboard');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const title =
    role === 'FARMER'
      ? 'Farmer Registration'
      : role === 'BUYER'
      ? 'Buyer / Company Registration'
      : role === 'DRIVER'
      ? 'Agricultural Driver & Vehicle Registration'
      : 'Logistics Provider Registration';

  return (
    <div className="min-h-screen bg-warmwhite py-10 px-4">
      <div className="max-w-2xl mx-auto rounded-3xl bg-white border border-slate-200 p-8 shadow-sm">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline mb-4">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-500 mt-1">Create your verified AgriDirect business account.</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input {...register('name', { required: true })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
            <input type="email" {...register('email', { required: true })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
            <input {...register('phone', { required: true })} placeholder="+91 98450 00000" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 6 chars) *</label>
            <input type="password" {...register('password', { required: true, minLength: 6 })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>

          {role === 'FARMER' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Name *</label>
                <input {...register('farmName', { required: true })} placeholder="e.g., Nandi Hills Farm" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Location / Village *</label>
                <input {...register('farmLocation', { required: true })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">District *</label>
                <input {...register('district', { required: true })} defaultValue="Kolar" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
                <input {...register('state', { required: true })} defaultValue="Karnataka" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Size (Acres) *</label>
                <input type="number" step="0.5" {...register('farmSizeAcres', { required: true })} defaultValue={8} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Years of Experience *</label>
                <input type="number" {...register('yearsExperience', { required: true })} defaultValue={5} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Main Crops *</label>
                <input {...register('mainCrops', { required: true })} placeholder="Tomatoes, Onions, Mangoes" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </>
          )}

          {role === 'BUYER' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                <input {...register('companyName', { required: true })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person *</label>
                <input {...register('contactPerson', { required: true })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Industry *</label>
                <select {...register('industry')} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <option>Supermarket</option>
                  <option>Restaurant</option>
                  <option>Grocery Platform</option>
                  <option>Food Processing</option>
                  <option>Hotel</option>
                  <option>Wholesale Distributor</option>
                  <option>Exporter</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Business Location *</label>
                <input {...register('businessLocation', { required: true })} placeholder="Indiranagar, Bengaluru" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Procurement Categories *</label>
                <input {...register('procurementCategories', { required: true })} defaultValue="Vegetables, Fruits" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Monthly Quantity (kg) *</label>
                <input type="number" {...register('expectedMonthlyQtyKg', { required: true })} defaultValue={5000} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </>
          )}

          {role === 'LOGISTICS' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Logistics Company Name *</label>
                <input {...register('companyName', { required: true })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Fleet Capacity (kg) *</label>
                <input type="number" {...register('capacityKg', { required: true })} defaultValue={12000} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Service Areas *</label>
                <input {...register('serviceAreas', { required: true })} defaultValue="Bengaluru, Kolar, Mysuru" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Types *</label>
                <input {...register('vehicleTypes', { required: true })} defaultValue="Refrigerated Truck, Mini Tempo" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </>
          )}

          {role === 'DRIVER' && (
            <>
              <div className="sm:col-span-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                Driver accounts require <strong>Admin verification</strong> of your driving licence, insurance, and fitness certificate before accepting confirmed buyer bookings.
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Driving Licence Number *</label>
                <input {...register('licenceNumber', { required: true })} placeholder="KA07-20220012345" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Licence Expiry Date</label>
                <input type="date" {...register('licenceExpiry')} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Registration Number *</label>
                <input {...register('vehicleNumber', { required: true })} placeholder="KA-07-DR-4411" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Category *</label>
                <select {...register('vehicleCategory', { required: true })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <option value="MINI_TRUCK">Mini Truck (500–2,200 kg)</option>
                  <option value="PICKUP">Pickup Vehicle (1,000–3,000 kg)</option>
                  <option value="MEDIUM_GOODS">Medium Goods Vehicle (2,500–6,000 kg)</option>
                  <option value="LARGE_TRUCK">Large Agricultural Truck (6,000–14,000 kg)</option>
                  <option value="REFRIGERATED">Refrigerated Truck (1,500–8,000 kg)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Model / Type *</label>
                <input {...register('vehicleType', { required: true })} placeholder="Tata Ace Gold / Bolero Pickup" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Max Load Capacity (kg) *</label>
                <input type="number" {...register('capacityKg', { required: true })} defaultValue={2000} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Insurance Policy Number *</label>
                <input {...register('insuranceNumber', { required: true })} placeholder="INS-KA07-2026-8811" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Fitness Certificate Number *</label>
                <input {...register('fitnessCertNumber', { required: true })} placeholder="FC-KA07-2027-4402" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Profile Photograph (optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setProfilePhoto(e.target.files?.[0] || null)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-slate-50"
                />
              </div>
              <div className="flex flex-col justify-center gap-2 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" {...register('hasColdStorage')} className="rounded text-forest" />
                  Refrigerated Vehicle Available
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" defaultChecked {...register('isAvailable')} className="rounded text-forest" />
                  Currently Available for Trips
                </label>
              </div>
            </>
          )}

          <div className="sm:col-span-2 pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-forest py-3 text-sm font-bold text-white hover:bg-forest-700 transition-colors"
            >
              {isSubmitting ? 'Creating Account...' : 'Complete Registration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
