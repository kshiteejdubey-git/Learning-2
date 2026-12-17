'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { exportRowsToCsv } from '@/lib/export-csv';
import { PaginatedResponse, superAdminApi } from '@/lib/super-admin-api';
import { DataTable } from './DataTable';

interface ModuleProps {
  onUnauthorized: () => void;
}

export function WhiteLabelView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    superAdminApi.listWhiteLabel({ page, pageSize: 10, search }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  return (
    <DataTable
      title="White Label Management"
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
        { key: 'inst', header: 'Institute', render: (r) => r.institute?.name ?? '—' },
        { key: 'app', header: 'App Name', render: (r) => r.appName },
        { key: 'pkg', header: 'Android Package', render: (r) => <code className="text-xs">{r.androidPackageId ?? 'Not Set'}</code> },
        {
          key: 'color',
          header: 'Theme',
          render: (r) => (
            <span className="inline-flex items-center gap-1.5 text-xs">
              <span className="h-3.5 w-3.5 rounded-full border border-slate-200" style={{ backgroundColor: r.primaryColor }} />
              {r.primaryColor}
            </span>
          ),
        },
        {
          key: 'pub',
          header: 'Published',
          render: (r) => (
            <button
              type="button"
              onClick={async () => { await superAdminApi.toggleWhiteLabel(r.id, !r.isPublished); load(); }}
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
            >
              {r.isPublished ? 'Published' : 'Draft'}
            </button>
          ),
        },
      ]}
    />
  );
}

export function DomainsView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    superAdminApi.listDomains({ page, pageSize: 10, search, status }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, status, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  return (
    <DataTable
      title="Domain Management"
      rows={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      totalPages={data.totalPages}
      loading={loading}
      search={search}
      filterValue={status}
      filterOptions={[
        { label: 'All SSL Status', value: '' },
        { label: 'Active', value: 'ACTIVE' },
        { label: 'Pending', value: 'PENDING' },
        { label: 'Failed', value: 'FAILED' },
      ]}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      onFilterChange={(v) => { setStatus(v); setPage(1); }}
      onPageChange={setPage}
      columns={[
        { key: 'host', header: 'Hostname', render: (r) => <code className="text-xs font-medium">{r.hostname}</code> },
        { key: 'inst', header: 'Institute', render: (r) => r.institute?.name ?? '—' },
        { key: 'ssl', header: 'SSL Status', render: (r) => <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">{r.sslStatus}</span> },
        {
          key: 'act',
          header: 'Verify SSL',
          render: (r) =>
            r.sslStatus !== 'ACTIVE' ? (
              <button
                type="button"
                onClick={async () => { await superAdminApi.updateDomainStatus(r.id, 'ACTIVE'); load(); }}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
              >
                Mark Active
              </button>
            ) : (
              <span className="text-xs text-emerald-600">Verified</span>
            ),
        },
      ]}
    />
  );
}

export function TicketsView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    superAdminApi.listTickets({ page, pageSize: 10, search, status }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, status, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  return (
    <DataTable
      title="Support Tickets"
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
        { label: 'Open', value: 'OPEN' },
        { label: 'In Progress', value: 'IN_PROGRESS' },
        { label: 'Resolved', value: 'RESOLVED' },
        { label: 'Closed', value: 'CLOSED' },
      ]}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      onFilterChange={(v) => { setStatus(v); setPage(1); }}
      onPageChange={setPage}
      columns={[
        { key: 'subj', header: 'Subject', render: (r) => <span className="font-medium">{r.subject}</span> },
        { key: 'inst', header: 'Institute', render: (r) => r.institute?.name ?? '—' },
        { key: 'prio', header: 'Priority', render: (r) => r.priority },
        {
          key: 'status',
          header: 'Status',
          render: (r) => (
            <select
              value={r.status}
              onChange={async (e) => { await superAdminApi.updateTicket(r.id, { status: e.target.value }); load(); }}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="OPEN">OPEN</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          ),
        },
      ]}
    />
  );
}

export function NotificationsView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sentMsg, setSentMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    superAdminApi.listNotifications({ page, pageSize: 10 }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [page, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  async function handleBroadcast(e: React.FormEvent) {
    e.preventDefault();
    const res = await superAdminApi.broadcastNotification(title, body);
    setSentMsg(`Broadcast delivered to ${res.sentCount} institute admin(s).`);
    setTitle('');
    setBody('');
    load();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleBroadcast} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-[#0F172A]">Broadcast Platform Announcement</h3>
        {sentMsg && <p className="mt-2 text-xs font-medium text-emerald-700">{sentMsg}</p>}
        <div className="mt-3 space-y-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement Title" className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          <textarea required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message to all institute owners and admins..." rows={3} className="w-full rounded-lg border border-slate-200 p-3 text-sm" />
        </div>
        <button type="submit" className="mt-3 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Send Broadcast</button>
      </form>

      <DataTable
        title="Notification History"
        rows={data.items}
        total={data.total}
        page={data.page}
        pageSize={data.pageSize}
        totalPages={data.totalPages}
        onPageChange={setPage}
        columns={[
          { key: 'title', header: 'Title', render: (r) => r.title },
          { key: 'inst', header: 'Institute', render: (r) => r.institute?.name ?? '—' },
          { key: 'user', header: 'Recipient', render: (r) => r.user?.email ?? r.user?.fullName ?? '—' },
          { key: 'channel', header: 'Channel', render: (r) => r.channel },
        ]}
      />
    </div>
  );
}

export function AdminUsersView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    superAdminApi.listAdmins({ page, pageSize: 10, search, filter: role }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, role, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  return (
    <DataTable
      title="Admin Users"
      rows={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      totalPages={data.totalPages}
      loading={loading}
      search={search}
      filterValue={role}
      filterOptions={[
        { label: 'All Admin Roles', value: '' },
        { label: 'Super Admin', value: 'super_admin' },
        { label: 'Institute Owner', value: 'institute_owner' },
        { label: 'Institute Admin', value: 'institute_admin' },
      ]}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      onFilterChange={(v) => { setRole(v); setPage(1); }}
      onPageChange={setPage}
      columns={[
        { key: 'name', header: 'Name', render: (r) => <div><p className="font-medium">{r.fullName}</p><p className="text-xs text-slate-500">{r.email}</p></div> },
        { key: 'role', header: 'Role', render: (r) => r.role?.name },
        { key: 'inst', header: 'Institute', render: (r) => r.institute?.name ?? 'Platform' },
        { key: 'status', header: 'Status', render: (r) => r.isSuspended ? <span className="text-xs font-semibold text-red-600">Suspended</span> : <span className="text-xs font-semibold text-emerald-600">Active</span> },
        {
          key: 'act',
          header: 'Action',
          render: (r) =>
            r.role?.slug !== 'super_admin' && (
              <button
                type="button"
                onClick={async () => { await superAdminApi.toggleUserSuspension(r.id, !r.isSuspended); load(); }}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
              >
                {r.isSuspended ? 'Unsuspend' : 'Suspend'}
              </button>
            ),
        },
      ]}
    />
  );
}

export function AuditLogsView({ onUnauthorized }: ModuleProps) {
  const [data, setData] = useState<PaginatedResponse<any>>({ items: [], total: 0, page: 1, pageSize: 15, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    superAdminApi.listAuditLogs({ page, pageSize: 15, search }).then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()).finally(() => setLoading(false));
  }, [page, search, onUnauthorized]);

  return (
    <DataTable
      title="Audit Logs"
      rows={data.items}
      total={data.total}
      page={data.page}
      pageSize={data.pageSize}
      totalPages={data.totalPages}
      loading={loading}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      onPageChange={setPage}
      onExportCsv={() =>
        exportRowsToCsv(
          'audit-logs',
          ['Timestamp', 'Action', 'Entity', 'Institute', 'Actor'],
          data.items.map((r) => [r.createdAt, r.action, r.entityType, r.institute?.name ?? 'Platform', r.actor?.email ?? 'System']),
        )
      }
      columns={[
        { key: 'time', header: 'Time', render: (r) => new Date(r.createdAt).toLocaleString('en-IN') },
        { key: 'action', header: 'Action', render: (r) => <span className="font-semibold">{r.action}</span> },
        { key: 'entity', header: 'Entity', render: (r) => r.entityType },
        { key: 'inst', header: 'Institute', render: (r) => r.institute?.name ?? 'Platform' },
        { key: 'actor', header: 'Actor', render: (r) => r.actor?.email ?? 'System' },
      ]}
    />
  );
}

export function PlatformSettingsView({ onUnauthorized }: ModuleProps) {
  const [form, setForm] = useState<any>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    superAdminApi.getSettings().then(setForm).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized]);

  if (!form) return <div className="h-48 animate-pulse rounded-xl bg-white" />;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    const updated = await superAdminApi.updateSettings({
      platformName: form.platformName,
      supportEmail: form.supportEmail,
      defaultTrialDays: Number(form.defaultTrialDays),
      maxVideoUploadMb: Number(form.maxVideoUploadMb),
      maintenanceMode: Boolean(form.maintenanceMode),
      allowSelfRegistration: Boolean(form.allowSelfRegistration),
    });
    setForm(updated);
    setSaved(true);
  }

  return (
    <form onSubmit={handleSave} className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-base font-semibold text-[#0F172A]">Platform Settings</h2>
      {saved && <p className="mt-2 text-xs font-medium text-emerald-700">Settings saved to database.</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Platform Name</label>
          <input value={form.platformName} onChange={(e) => setForm({ ...form, platformName: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Support Email</label>
          <input type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Default Trial Days</label>
          <input type="number" value={form.defaultTrialDays} onChange={(e) => setForm({ ...form, defaultTrialDays: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Max Video Upload (MB)</label>
          <input type="number" value={form.maxVideoUploadMb} onChange={(e) => setForm({ ...form, maxVideoUploadMb: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-6 text-xs text-[#0F172A]">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.maintenanceMode} onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })} />
          Maintenance Mode
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.allowSelfRegistration} onChange={(e) => setForm({ ...form, allowSelfRegistration: e.target.checked })} />
          Allow Institute Self-Registration
        </label>
      </div>
      <button type="submit" className="mt-5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Save Settings</button>
    </form>
  );
}

