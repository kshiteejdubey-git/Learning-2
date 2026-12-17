'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { exportRowsToCsv, formatBytes, formatInrFromPaise } from '@/lib/export-csv';
import { PaginatedResponse, superAdminApi } from '@/lib/super-admin-api';
import { RevenueByTierChart } from './Charts';
import { DataTable } from './DataTable';

interface ModuleProps {
  onUnauthorized: () => void;
}

export function InstitutesView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', email: '', planType: 'SAAS' });
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    superAdminApi
      .listInstitutes({ page, pageSize: 10, search, status })
      .then(setData)
      .catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized())
      .finally(() => setLoading(false));
  }, [page, search, status, onUnauthorized]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    try {
      await superAdminApi.createInstitute(form);
      setShowModal(false);
      setForm({ name: '', slug: '', email: '', planType: 'SAAS' });
      load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create institute');
    }
  }

  async function toggleStatus(row: any) {
    setActionError(null);
    try {
      const nextStatus = row.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
      await superAdminApi.updateInstituteStatus(row.id, nextStatus);
      load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  return (
    <>
      {actionError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {actionError}
        </div>
      )}
      <DataTable
        title="Institute Management"
        rows={data.items}
        total={data.total}
        page={data.page}
        pageSize={data.pageSize}
        totalPages={data.totalPages}
        loading={loading}
        search={search}
        searchPlaceholder="Search institute name or slug..."
        filterValue={status}
        filterOptions={[
          { label: 'All Statuses', value: '' },
          { label: 'Active', value: 'ACTIVE' },
          { label: 'Trial', value: 'TRIAL' },
          { label: 'Suspended', value: 'SUSPENDED' },
        ]}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        onFilterChange={(v) => { setStatus(v); setPage(1); }}
        onPageChange={setPage}
        onExportCsv={() =>
          exportRowsToCsv(
            'institutes',
            ['Name', 'Slug', 'Email', 'Plan', 'Status', 'Students', 'Courses'],
            data.items.map((r) => [r.name, r.slug, r.email, r.planType, r.status, r._count?.students ?? 0, r._count?.courses ?? 0]),
          )
        }
        headerAction={
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Onboard Institute
          </button>
        }
        columns={[
          { key: 'name', header: 'Institute', render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-slate-500">{r.slug}</p></div> },
          { key: 'plan', header: 'Model', render: (r) => <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#2563EB]">{r.planType}</span> },
          { key: 'students', header: 'Students', render: (r) => r._count?.students ?? 0 },
          { key: 'courses', header: 'Courses', render: (r) => r._count?.courses ?? 0 },
          {
            key: 'status',
            header: 'Status',
            render: (r) => (
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : r.status === 'SUSPENDED' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                {r.status}
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
              <button
                type="button"
                onClick={() => toggleStatus(r)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
              >
                {r.status === 'SUSPENDED' ? 'Activate' : 'Suspend'}
              </button>
            ),
          },
        ]}
      />

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <h3 className="text-base font-bold text-[#0F172A]">Onboard New Institute</h3>
            <div className="mt-4 space-y-3">
              <input required placeholder="Institute Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
              <input required placeholder="Slug (e.g. naushad-chemistry)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
              <input required type="email" placeholder="Admin Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
              <select value={form.planType} onChange={(e) => setForm({ ...form, planType: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm">
                <option value="SAAS">SaaS Model</option>
                <option value="WHITE_LABEL">White Label Model</option>
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Create</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export function PlansView({ onUnauthorized }: ModuleProps) {
  const [plans, setPlans] = useState<any[]>([]);
  const [form, setForm] = useState({
    tier: 'STARTER',
    name: 'Starter SaaS',
    monthlyPricePaise: 299900,
    yearlyPricePaise: 2999000,
    maxStudents: 500,
    maxStorageGb: 50,
    whiteLabelIncluded: false,
  });

  const load = useCallback(() => {
    superAdminApi.listPlans().then(setPlans).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await superAdminApi.upsertPlan(form);
    load();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#2563EB]">{p.tier}</span>
            <h3 className="mt-2 text-lg font-bold text-[#0F172A]">{p.name}</h3>
            <p className="mt-1 text-2xl font-bold text-[#2563EB]">{formatInrFromPaise(p.monthlyPricePaise)}<span className="text-xs font-normal text-slate-500">/mo</span></p>
            <ul className="mt-3 space-y-1 text-xs text-slate-600">
              <li>Max Students: {p.maxStudents.toLocaleString('en-IN')}</li>
              <li>Storage Quota: {p.maxStorageGb} GB</li>
              <li>White Label: {p.whiteLabelIncluded ? 'Included' : 'No'}</li>
            </ul>
          </div>
        ))}
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-[#0F172A]">Create / Update Subscription Plan</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm">
            <option value="STARTER">STARTER</option>
            <option value="GROWTH">GROWTH</option>
            <option value="WHITE_LABEL_PRO">WHITE_LABEL_PRO</option>
          </select>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Plan Name" className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input type="number" value={form.monthlyPricePaise} onChange={(e) => setForm({ ...form, monthlyPricePaise: Number(e.target.value) })} placeholder="Monthly Price (Paise)" className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input type="number" value={form.maxStudents} onChange={(e) => setForm({ ...form, maxStudents: Number(e.target.value) })} placeholder="Max Students" className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input type="number" value={form.maxStorageGb} onChange={(e) => setForm({ ...form, maxStorageGb: Number(e.target.value) })} placeholder="Max Storage GB" className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <label className="flex items-center gap-2 text-xs text-[#0F172A]">
            <input type="checkbox" checked={form.whiteLabelIncluded} onChange={(e) => setForm({ ...form, whiteLabelIncluded: e.target.checked })} />
            Include White Label
          </label>
        </div>
        <button type="submit" className="mt-4 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Save Plan</button>
      </form>
    </div>
  );
}

export function SubscriptionsView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    superAdminApi.listSubscriptions({ page, pageSize: 10, search, status }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, status, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  return (
    <DataTable
      title="Subscription Management"
      rows={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      totalPages={data.totalPages}
      loading={loading}
      search={search}
      filterValue={status}
      filterOptions={[
        { label: 'All Statuses', value: '' },
        { label: 'Active', value: 'ACTIVE' },
        { label: 'Trialing', value: 'TRIALING' },
        { label: 'Past Due', value: 'PAST_DUE' },
        { label: 'Cancelled', value: 'CANCELLED' },
      ]}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      onFilterChange={(v) => { setStatus(v); setPage(1); }}
      onPageChange={setPage}
      onExportCsv={() =>
        exportRowsToCsv(
          'subscriptions',
          ['Institute', 'Plan Tier', 'Cycle', 'Amount (INR)', 'Status'],
          data.items.map((r) => [r.institute?.name, r.planTier, r.billingCycle, r.amountPaise / 100, r.status]),
        )
      }
      columns={[
        { key: 'institute', header: 'Institute', render: (r) => r.institute?.name ?? '—' },
        { key: 'tier', header: 'Tier', render: (r) => r.planTier },
        { key: 'cycle', header: 'Cycle', render: (r) => r.billingCycle },
        { key: 'amount', header: 'Amount', render: (r) => formatInrFromPaise(r.amountPaise) },
        { key: 'status', header: 'Status', render: (r) => <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">{r.status}</span> },
      ]}
    />
  );
}

export function RevenueView({ onUnauthorized }: ModuleProps) {
  const [rev, setRev] = useState<any>(null);

  useEffect(() => {
    superAdminApi.getRevenue().then(setRev).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized]);

  if (!rev) return <div className="h-48 animate-pulse rounded-xl bg-white" />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Monthly Recurring Revenue (MRR)</p>
          <p className="mt-2 text-3xl font-bold text-[#2563EB]">{formatInrFromPaise(rev.totalMrrPaise)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Annual Run Rate (ARR)</p>
          <p className="mt-2 text-3xl font-bold text-[#0F172A]">{formatInrFromPaise(rev.totalArrPaise)}</p>
        </div>
      </div>
      <RevenueByTierChart byTier={rev.byTier} />
    </div>
  );
}

export function StorageView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    superAdminApi.getStorage({ page, pageSize: 10, search }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, onUnauthorized]);

  return (
    <DataTable
      title="Storage Management (AWS S3)"
      rows={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      totalPages={data.totalPages}
      loading={loading}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      onPageChange={setPage}
      columns={[
        { key: 'name', header: 'Institute', render: (r) => r.name },
        { key: 'files', header: 'Files', render: (r) => r.filesCount },
        { key: 'used', header: 'Used Storage', render: (r) => formatBytes(r.usedBytes) },
        { key: 'quota', header: 'Plan Quota', render: (r) => `${r.quotaGb} GB` },
      ]}
    />
  );
}

export function VideoUsageView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    superAdminApi.getVideos({ page, pageSize: 10, search }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, onUnauthorized]);

  return (
    <DataTable
      title="Video Usage (Bunny Stream)"
      rows={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      totalPages={data.totalPages}
      loading={loading}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      onPageChange={setPage}
      columns={[
        { key: 'name', header: 'Institute', render: (r) => r.name },
        { key: 'total', header: 'Videos', render: (r) => r.videoCount },
        { key: 'ready', header: 'Transcoded Ready', render: (r) => r.readyCount },
        { key: 'duration', header: 'Total Duration', render: (r) => `${(r.totalDurationSeconds / 3600).toFixed(1)} hrs` },
      ]}
    />
  );
}

