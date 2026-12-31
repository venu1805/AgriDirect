import React from 'react';
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accent = 'forest',
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: 'forest' | 'leaf' | 'earth' | 'amber';
}) {
  const accentMap = {
    forest: 'bg-forest-50 text-forest-600 border-forest-100',
    leaf: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    earth: 'bg-earth-pale text-earth border-amber-200/60',
    amber: 'bg-amber-50 text-amber-700 border-amber-200/60',
  };
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {icon && <div className={`rounded-xl p-2.5 border ${accentMap[accent]}`}>{icon}</div>}
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (['VERIFIED', 'APPROVED', 'ACCEPTED', 'DELIVERED', 'COMPLETED', 'PAID', 'RESCUED', 'TARGET_MET', 'FRESH', 'OPEN'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (['PENDING', 'NEGOTIATING', 'PREPARING', 'DISPATCHED', 'IN_TRANSIT', 'UNDER_REVIEW', 'PARTIAL', 'MODERATE'].includes(s)) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (['REJECTED', 'CANCELLED', 'FAILED', 'CRITICAL_24H', 'HIGH', 'FLAGGED'].includes(s)) {
    cls = 'bg-red-50 text-red-800 border-red-200';
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {s === 'VERIFIED' && <ShieldCheck className="h-3 w-3" />}
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function DemoBanner({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs font-medium text-amber-900">
      <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
      <span>{text}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
      <p className="text-base font-semibold text-slate-800">{title}</p>
      <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading AgriDirect data...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm font-medium text-slate-600">
      <Loader2 className="h-5 w-5 animate-spin text-forest" />
      <span>{label}</span>
    </div>
  );
}
