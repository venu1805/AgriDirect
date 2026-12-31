import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Store, Wallet, ClipboardList } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/UI';

export function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string; role: string; isVerified: boolean; isActive: boolean }>>([]);

  const load = async () => {
    const d = await apiFetch<{ users: typeof users }>('/admin/users');
    setUsers(d.users);
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleActive = async (id: string, current: boolean) => {
    await apiFetch(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: !current }) });
    showToast('User account status updated');
    void load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><Users className="h-6 w-6 text-forest" /> User Management</h1>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Role</th><th className="p-4">KYC</th><th className="p-4">Status</th><th className="p-4">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-4 font-bold">{u.name}</td>
                <td className="p-4 text-xs">{u.email}</td>
                <td className="p-4"><StatusBadge status={u.role} /></td>
                <td className="p-4"><StatusBadge status={u.isVerified ? 'VERIFIED' : 'PENDING'} /></td>
                <td className="p-4"><StatusBadge status={u.isActive ? 'APPROVED' : 'SUSPENDED'} /></td>
                <td className="p-4">
                  <button onClick={() => void toggleActive(u.id, u.isActive)} className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold">
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminVerificationsPage() {
  const { showToast } = useToast();
  const [verifications, setVerifications] = useState<Array<{
    id: string;
    userRole: string;
    documentType: string;
    status: string;
    targetUser: { name: string; email: string };
  }>>([]);

  const load = async () => {
    const d = await apiFetch<{ verifications: typeof verifications }>('/admin/verifications');
    setVerifications(d.verifications);
  };

  useEffect(() => {
    void load();
  }, []);

  const review = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    await apiFetch(`/admin/verifications/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    showToast(`Verification ${status.toLowerCase()}!`);
    void load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-forest" /> Verification Management</h1>
      <div className="space-y-3">
        {verifications.map((v) => (
          <div key={v.id} className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-bold text-slate-900">{v.targetUser.name} ({v.userRole})</p>
              <p className="text-xs text-slate-500">{v.targetUser.email} • Document: {v.documentType}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={v.status} />
              {v.status === 'PENDING' && (
                <>
                  <button onClick={() => void review(v.id, 'APPROVED')} className="rounded-lg bg-forest text-white px-3 py-1.5 text-xs font-bold">Approve</button>
                  <button onClick={() => void review(v.id, 'REJECTED')} className="rounded-lg border border-red-200 text-red-700 px-3 py-1.5 text-xs font-bold">Reject</button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Array<{ id: string; name: string; category: string; askingPricePerKg: number; moderationStatus: string; farmer: { farmName: string } }>>([]);

  const load = async () => {
    const d = await apiFetch<{ products: typeof products }>('/admin/products');
    setProducts(d.products);
  };

  useEffect(() => {
    void load();
  }, []);

  const moderate = async (id: string, moderationStatus: string) => {
    await apiFetch(`/admin/products/${id}/moderation`, { method: 'PATCH', body: JSON.stringify({ moderationStatus }) });
    showToast(`Product marked ${moderationStatus}`);
    void load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><Store className="h-6 w-6 text-forest" /> Product Moderation</h1>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr><th className="p-4">Product</th><th className="p-4">Farm</th><th className="p-4">Price</th><th className="p-4">Status</th><th className="p-4">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="p-4 font-bold">{p.name} ({p.category})</td>
                <td className="p-4">{p.farmer.farmName}</td>
                <td className="p-4">₹{p.askingPricePerKg}/kg</td>
                <td className="p-4"><StatusBadge status={p.moderationStatus} /></td>
                <td className="p-4 flex gap-2">
                  <button onClick={() => void moderate(p.id, 'APPROVED')} className="rounded bg-forest text-white px-2.5 py-1 text-xs font-bold">Approve</button>
                  <button onClick={() => void moderate(p.id, 'FLAGGED')} className="rounded border border-amber-300 text-amber-800 px-2.5 py-1 text-xs font-bold">Flag</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminTransactionsPage() {
  const [orders, setOrders] = useState<Array<{ id: string; orderNumber: string; totalValue: number; status: string; farmer: { farmName: string }; buyer: { companyName: string } }>>([]);

  useEffect(() => {
    apiFetch<{ orders: typeof orders }>('/admin/transactions').then((d) => setOrders(d.orders));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><Wallet className="h-6 w-6 text-forest" /> Transaction Monitoring</h1>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr><th className="p-4">Order #</th><th className="p-4">Farmer</th><th className="p-4">Buyer</th><th className="p-4">Value</th><th className="p-4">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="p-4 font-bold text-forest">{o.orderNumber}</td>
                <td className="p-4">{o.farmer.farmName}</td>
                <td className="p-4">{o.buyer.companyName}</td>
                <td className="p-4 font-bold">{formatINR(o.totalValue)}</td>
                <td className="p-4"><StatusBadge status={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<Array<{ id: string; action: string; entityType: string; entityId?: string; createdAt: string; actor?: { name: string; role: string } }>>([]);

  useEffect(() => {
    apiFetch<{ logs: typeof logs }>('/admin/audit-logs').then((d) => setLogs(d.logs));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2"><ClipboardList className="h-6 w-6 text-forest" /> Platform Audit Logs</h1>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
            <tr><th className="p-3">Timestamp</th><th className="p-3">Actor</th><th className="p-3">Action</th><th className="p-3">Entity</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="p-3 font-semibold">{l.actor?.name || 'System'} ({l.actor?.role || 'CORE'})</td>
                <td className="p-3 font-bold text-forest">{l.action}</td>
                <td className="p-3">{l.entityType} {l.entityId ? `#${l.entityId.slice(-6)}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
