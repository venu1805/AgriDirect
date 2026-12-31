import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Sprout, CheckCircle2 } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="min-h-screen bg-warmwhite">
      <div className="max-w-4xl mx-auto px-4 py-12">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline mb-6">
          <ArrowLeft className="h-4 w-4" /> Back to AgriDirect
        </Link>
        <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-10 w-10 rounded-xl bg-forest text-white flex items-center justify-center">
              <Sprout className="h-5 w-5 text-emerald-300" />
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900">About AgriDirect</h1>
          </div>
          <p className="text-slate-600 leading-relaxed">
            AgriDirect is an AI-powered B2B agricultural intelligence, direct trade, and supply chain ecosystem built to empower Indian farmers and enterprise food buyers. By connecting pre-cultivation demand signals with transparent negotiations, pooled cold-chain logistics, and QR provenance, AgriDirect reduces middleman friction and post-harvest spoilage.
          </p>
          <div className="mt-8 grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-forest-50 p-5 border border-forest-100">
              <h3 className="font-bold text-forest">For Farmers</h3>
              <p className="mt-1 text-sm text-slate-600">Decide what to grow using real buyer demand, negotiate directly, join group orders, and rescue surplus stock.</p>
            </div>
            <div className="rounded-2xl bg-earth-pale p-5 border border-amber-200/70">
              <h3 className="font-bold text-earth">For Businesses</h3>
              <p className="mt-1 text-sm text-slate-600">Source verified Grade-A produce directly from farms with reliable cold-chain tracking and digital traceability.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const steps = [
    { step: '1. Discover Demand & Plan Cultivation', desc: 'Buyers publish future procurement needs; farmers simulate crop profitability and register planned harvests.' },
    { step: '2. Explainable AI Matching', desc: 'The Smart Opportunity Engine scores matches across crop alignment, volume, price compatibility, and distance.' },
    { step: '3. Transparent Direct Trade', desc: 'Trade via direct multi-round negotiations, competitive reverse auctions, or multi-farmer group procurement.' },
    { step: '4. Quality & Traceability', desc: 'Generate QR batch traceability codes and Digital Farm Passports while logging preliminary visual quality checks.' },
    { step: '5. Pooled Logistics & Cold Chain', desc: 'Shared route optimization consolidates nearby pickups and monitors simulated cold-chain telemetry until delivery.' },
    { step: '6. Payment, Reviews & Learning', desc: 'Demo invoices and two-way reliability scores build lasting B2B trust without hidden fees.' },
  ];

  return (
    <div className="min-h-screen bg-warmwhite">
      <div className="max-w-4xl mx-auto px-4 py-12">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline mb-6">
          <ArrowLeft className="h-4 w-4" /> Back to AgriDirect
        </Link>
        <h1 className="text-3xl font-extrabold text-slate-900 mb-2">How AgriDirect Works</h1>
        <p className="text-slate-600 mb-8">DEMAND → CULTIVATION → PROFITABILITY → MATCHING → NEGOTIATION → QUALITY → LOGISTICS → DELIVERY → PAYMENT</p>
        <div className="space-y-4">
          {steps.map((s) => (
            <div key={s.step} className="rounded-2xl bg-white border border-slate-200 p-5 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-leaf mt-0.5 shrink-0" />
              <div>
                <h3 className="font-bold text-slate-900">{s.step}</h3>
                <p className="text-sm text-slate-600 mt-1">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
