'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  Building2,
  CreditCard,
  FileText,
  Film,
  Globe,
  HardDrive,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Palette,
  Settings,
  Shield,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { DashboardOverview } from '@/components/super-admin/DashboardOverview';
import {
  AdminUsersView,
  AuditLogsView,
  DomainsView,
  NotificationsView,
  PlatformSettingsView,
  TicketsView,
  WhiteLabelView,
} from '@/components/super-admin/GovernanceModules';
import {
  InstitutesView,
  PlansView,
  RevenueView,
  StorageView,
  SubscriptionsView,
  VideoUsageView,
} from '@/components/super-admin/OperationsModules';
import { getStoredToken, setStoredToken, superAdminApi } from '@/lib/super-admin-api';

type ModuleId =
  | 'dashboard'
  | 'institutes'
  | 'plans'
  | 'subscriptions'
  | 'revenue'
  | 'storage'
  | 'videos'
  | 'white-label'
  | 'domains'
  | 'tickets'
  | 'notifications'
  | 'admins'
  | 'audit-logs'
  | 'settings';

const NAV_ITEMS: Array<{ id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'institutes', label: 'Institute Management', icon: Building2 },
  { id: 'plans', label: 'Subscription Plans', icon: Layers },
  { id: 'subscriptions', label: 'Subscription Management', icon: CreditCard },
  { id: 'revenue', label: 'Revenue Analytics', icon: TrendingUp },
  { id: 'storage', label: 'Storage Management', icon: HardDrive },
  { id: 'videos', label: 'Video Usage', icon: Film },
  { id: 'white-label', label: 'White Label Management', icon: Palette },
  { id: 'domains', label: 'Domain Management', icon: Globe },
  { id: 'tickets', label: 'Support Tickets', icon: LifeBuoy },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'admins', label: 'Admin Users', icon: Users },
  { id: 'audit-logs', label: 'Audit Logs', icon: FileText },
  { id: 'settings', label: 'Platform Settings', icon: Settings },
];

export default function SuperAdminPage() {
  const router = useRouter();
  const [active, setActive] = useState<ModuleId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ready, setReady] = useState(false);

  const handleUnauthorized = useCallback(() => {
    setStoredToken(null);
    router.replace('/super-admin/login');
  }, [router]);

  useEffect(() => {
    if (!getStoredToken()) {
      router.replace('/super-admin/login');
      return;
    }
    setReady(true);
  }, [router]);

  async function handleLogout() {
    await superAdminApi.logout().catch(() => undefined);
    setStoredToken(null);
    router.push('/super-admin/login');
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        Verifying Super Admin session...
      </div>
    );
  }

  const activeItem = NAV_ITEMS.find((n) => n.id === active)!;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0F172A]">LMS SaaS</p>
              <p className="text-[11px] text-slate-500">Super Admin</p>
            </div>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === active;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActive(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 lg:hidden"
            >
              <Menu className="h-5 w-5 text-[#0F172A]" />
            </button>
            <h1 className="text-base font-bold text-[#0F172A] sm:text-lg">{activeItem.label}</h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Activity className="h-4 w-4 text-emerald-500" />
            <span>Live API Connected</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {active === 'dashboard' && <DashboardOverview onUnauthorized={handleUnauthorized} />}
          {active === 'institutes' && <InstitutesView onUnauthorized={handleUnauthorized} />}
          {active === 'plans' && <PlansView onUnauthorized={handleUnauthorized} />}
          {active === 'subscriptions' && <SubscriptionsView onUnauthorized={handleUnauthorized} />}
          {active === 'revenue' && <RevenueView onUnauthorized={handleUnauthorized} />}
          {active === 'storage' && <StorageView onUnauthorized={handleUnauthorized} />}
          {active === 'videos' && <VideoUsageView onUnauthorized={handleUnauthorized} />}
          {active === 'white-label' && <WhiteLabelView onUnauthorized={handleUnauthorized} />}
          {active === 'domains' && <DomainsView onUnauthorized={handleUnauthorized} />}
          {active === 'tickets' && <TicketsView onUnauthorized={handleUnauthorized} />}
          {active === 'notifications' && <NotificationsView onUnauthorized={handleUnauthorized} />}
          {active === 'admins' && <AdminUsersView onUnauthorized={handleUnauthorized} />}
          {active === 'audit-logs' && <AuditLogsView onUnauthorized={handleUnauthorized} />}
          {active === 'settings' && <PlatformSettingsView onUnauthorized={handleUnauthorized} />}
        </main>
      </div>
    </div>
  );
}

