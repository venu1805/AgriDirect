import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Handshake,
  Gavel,
  QrCode,
  Truck,
  Leaf,
  ShieldCheck,
  ChevronDown,
  MapPin,
  Languages,
  Phone,
  Mail,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

interface PreviewProduct {
  id: string;
  name: string;
  category: string;
  variety: string;
  askingPricePerKg: number;
  availableQtyKg: number;
  qualityGrade: string;
  district: string;
  isOrganic: boolean;
  images: Array<{ url: string }>;
  farmer: { farmName: string; verificationStatus: string };
}

export function LandingPage() {
  const { lang, setLang, t } = useLanguage();
  const [products, setProducts] = useState<PreviewProduct[]>([]);
  const [stats, setStats] = useState({
    verifiedFarmers: 0,
    activeBuyers: 0,
    activeProducts: 0,
    completedOrders: 0,
    rescuedProduceKg: 0,
  });
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    apiFetch<{ products: PreviewProduct[] }>('/marketplace/products')
      .then((d) => setProducts(d.products.slice(0, 4)))
      .catch(() => {});
    apiFetch<{ stats: typeof stats }>('/marketplace/stats')
      .then((d) => setStats(d.stats))
      .catch(() => {});
  }, []);

  const faqs = [
    {
      q: 'How is AgriDirect different from an ordinary agricultural marketplace?',
      a: 'AgriDirect connects the full agricultural journey: future buyer demand guides cultivation, AgriGrade AI assesses preliminary quality and buyer fit, Smart Opportunity Engine explains matches transparently, and pooled logistics with QR traceability reduce post-harvest losses.',
    },
    {
      q: 'Does AgriDirect auto-reject farmer produce or fix prices?',
      a: 'No. AgriGrade AI assessments are preliminary indicators requiring manual confirmation, and Price Intelligence provides seeded reference ranges while final prices are always negotiated directly between farmers and buyers.',
    },
    {
      q: 'Is Kannada supported for farmers?',
      a: 'Yes! Switch between English and Kannada (ಕನ್ನಡ) anytime using the top header toggle, and use our Voice-First Kannada & English AI Assistant.',
    },
    {
      q: 'How do I test the platform right now?',
      a: 'Click Sign In and choose any one-click Demo Account (Farmer, Buyer, Logistics Provider, or Admin) using password Demo@123.',
    },
  ];

  return (
    <div className="min-h-screen bg-warmwhite text-slate-900">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-forest flex items-center justify-center text-white">
              <Sprout className="h-5 w-5 text-emerald-300" />
            </div>
            <span className="text-xl font-extrabold text-forest tracking-tight">AgriDirect</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link to="/marketplace" className="hover:text-forest">{t('marketplace')}</Link>
            <Link to="/how-it-works" className="hover:text-forest">{t('howItWorks')}</Link>
            <Link to="/about" className="hover:text-forest">{t('about')}</Link>
            <Link to="/demand-heatmap" className="hover:text-forest">{t('demandHeatmap')}</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setLang(lang === 'en' ? 'kn' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-forest-50 px-3 py-1.5 text-xs font-bold text-forest hover:bg-forest-100"
            >
              <Languages className="h-3.5 w-3.5" />
              {lang === 'en' ? 'ಕನ್ನಡ' : 'English'}
            </button>
            <Link to="/login" className="rounded-xl px-4 py-2 text-sm font-semibold text-forest hover:bg-forest-50">
              {t('signIn')}
            </Link>
            <Link to="/register/farmer" className="rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-700 shadow-sm">
              {t('getStarted')}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-forest text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-22 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-emerald-400/30 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              {lang === 'kn'
                ? 'ಸರಳ ಬಳಕೆ • ಬುದ್ಧಿವಂತ ಕೃಷಿ ತಂತ್ರಜ್ಞಾನ'
                : 'Simple for Everyone. Intelligent Underneath.'}
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.15]">
              {t('tagline')}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-emerald-100/90 leading-relaxed max-w-xl">
              {lang === 'kn'
                ? 'ರೈತರು, ಕಂಪನಿಗಳು ಮತ್ತು ಸಾಗಾಣಿಕೆದಾರರನ್ನು ನೇರವಾಗಿ ಜೋಡಿಸುವ ಪಾರದರ್ಶಕ ಕೃಷಿ ವೇದಿಕೆ — ಉತ್ತಮ ಬೆಲೆ, ಗುಣಮಟ್ಟದ ಪರಿಶೀಲನೆ ಮತ್ತು ಕಡಿಮೆ ಬೆಳೆ ವ್ಯರ್ಥಕ್ಕಾಗಿ.'
                : 'An intelligent agricultural ecosystem connecting farmers, businesses and supply chains through transparent B2B procurement, AgriGrade quality checks, and smarter planning.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register/farmer" className="inline-flex items-center gap-2 rounded-xl bg-leaf-light px-6 py-3.5 text-sm font-bold text-forest-900 hover:bg-emerald-300 shadow-lg">
                {t('imFarmer')} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/register/buyer" className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-forest hover:bg-emerald-50 shadow-lg">
                {t('imBuyer')}
              </Link>
              <Link to="/marketplace" className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20">
                {t('exploreMarketplace')}
              </Link>
            </div>
          </div>

          <div className="relative">
            <img
              src="https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1200&q=80"
              alt="Indian agricultural farm harvest"
              className="rounded-3xl shadow-2xl object-cover h-[360px] w-full border border-white/15"
            />
            {/* Real Database Platform Stats Strip */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: lang === 'kn' ? 'ಪರಿಶೀಲಿತ ರೈತರು' : 'Verified Farms', val: stats.verifiedFarmers },
                { label: lang === 'kn' ? 'ಸಕ್ರಿಯ ಬೆಳೆಗಳು' : 'Active Listings', val: stats.activeProducts },
                { label: lang === 'kn' ? 'ಆರ್ಡರ್‌ಗಳು' : 'Platform Orders', val: stats.completedOrders },
                { label: lang === 'kn' ? 'ರಕ್ಷಿಸಿದ ಬೆಳೆ' : 'Rescued Produce', val: `${stats.rescuedProduceKg} kg` },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                  <p className="text-lg font-extrabold text-white">{s.val}</p>
                  <p className="text-[11px] text-emerald-200">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How AgriDirect Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-bold uppercase tracking-widest text-leaf">How AgriDirect Works</p>
          <h2 className="mt-2 text-3xl font-extrabold text-slate-900">
            {lang === 'kn' ? 'ಬೇಡಿಕೆಯಿಂದ ವಿತರಣೆಯವರೆಗೆ ಪಾರದರ್ಶಕ ವ್ಯವಸ್ಥೆ' : 'Simple Steps from Planning to Payment'}
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { step: '1. Plan Smarter', desc: 'Check real buyer demand, simulate crop profitability, and build your Farm Digital Twin before harvest.' },
            { step: '2. Check Quality', desc: 'Use AgriGrade AI + manual measurements to match your lot to the right supermarket or processor.' },
            { step: '3. Trade Direct', desc: 'Negotiate transparently, join Group Procurement, or bid in fair Reverse Auctions without middlemen.' },
            { step: '4. Trace & Rescue', desc: 'Share QR batch journeys, pool cold-chain transport, and rescue surplus crops before spoilage.' },
          ].map((item) => (
            <div key={item.step} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-forest">{item.step}</h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Marketplace Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-leaf">Marketplace Preview</p>
            <h2 className="text-2xl font-extrabold text-slate-900">Featured Farm Produce</h2>
          </div>
          <Link to="/marketplace" className="text-sm font-semibold text-forest hover:underline flex items-center gap-1">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((p) => (
            <Link key={p.id} to={`/marketplace/${p.id}`} className="group rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all">
              <div className="h-44 overflow-hidden bg-slate-100 relative">
                <img src={p.images[0]?.url} alt={p.name} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-forest">{p.qualityGrade}</span>
              </div>
              <div className="p-4">
                <p className="text-xs font-semibold text-leaf">{p.category}</p>
                <h3 className="font-bold text-slate-900 truncate">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1"><MapPin className="h-3 w-3" /> {p.farmer.farmName} • {p.district}</p>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-base font-extrabold text-forest">{formatINR(p.askingPricePerKg)}/kg</span>
                  <span className="text-xs text-slate-500">{p.availableQtyKg.toLocaleString('en-IN')} kg</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Intelligence, Quality, Traceability & Sustainability Highlights */}
      <section className="bg-slate-900 text-white py-14 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: <Sparkles className="h-5 w-5 text-emerald-400" />, title: 'AgriGrade AI & Digital Twin', desc: 'Crop-specific quality checks, buyer compatibility predictions, and transparent farm yield scenarios.' },
            { icon: <TrendingUp className="h-5 w-5 text-emerald-400" />, title: 'Price Intelligence & Fairness', desc: 'Historical trends, 90-day estimated ranges, and transparent offer explanations.' },
            { icon: <QrCode className="h-5 w-5 text-emerald-400" />, title: 'Farm Passport & QR Traceability', desc: 'Every batch links to real harvest, storage, inspection, and delivery status records.' },
            { icon: <Leaf className="h-5 w-5 text-emerald-400" />, title: 'Waste Rescue & Green Impact', desc: 'Redirects surplus crops to food processors and tracks measured waste avoided.' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl bg-white/5 border border-white/10 p-5">
              {item.icon}
              <h3 className="mt-3 font-bold text-sm">{item.title}</h3>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ + Contact & Support */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid lg:grid-cols-2 gap-12">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 mb-5">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <div key={idx} className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 font-semibold text-sm text-slate-900"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && <p className="px-5 pb-4 text-xs text-slate-600 leading-relaxed">{faq.a}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200 p-7 flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-leaf">Contact & Farmer Support</p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">Need Onboarding or Procurement Help?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Our demo support team assists Farmer Producer Organizations (FPOs), individual growers, and enterprise procurement teams in English and Kannada.
            </p>
            <div className="mt-5 space-y-2.5 text-sm text-slate-700">
              <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-forest" /> Farmer Helpline (Demo): +91 80 4000 1234</p>
              <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-forest" /> support@agridirect.in</p>
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-forest" /> AgriTech Hub, Bengaluru, Karnataka</p>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 flex gap-3">
            <Link to="/login" className="rounded-xl bg-forest px-5 py-2.5 text-xs font-bold text-white">Try Demo Accounts</Link>
            <Link to="/marketplace" className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700">Browse Produce</Link>
          </div>
        </div>
      </section>

      <footer className="bg-forest text-emerald-100 py-7 border-t border-forest-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p className="font-semibold text-white">AgriDirect — {t('tagline')}</p>
          <div className="flex gap-4">
            <Link to="/about" className="hover:underline">{t('about')}</Link>
            <Link to="/how-it-works" className="hover:underline">{t('howItWorks')}</Link>
            <Link to="/marketplace" className="hover:underline">{t('marketplace')}</Link>
            <Link to="/login" className="hover:underline">{t('signIn')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
