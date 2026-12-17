'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  HardDrive,
  IndianRupee,
  PauseCircle,
  TrendingUp,
} from 'lucide-react';
import { formatBytes, formatInrFromPaise } from '@/lib/export-csv';
import { DashboardOverview as DashboardData, superAdminApi } from '@/lib/super-admin-api';
import { PlanDistributionChart } from './Charts';

interface Props {
  onUnauthorized: () => void;
}

export function DashboardOverview({ onUnauthorized }: Props) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    superAdminApi
      .getDashboard()
      .then(setData)
      .catch((err: Error) => {
        if (err.message === 'UNAUTHORIZED') onUnauthorized();
        else setError(err.message);
      });
  }, [onUnauthorized]);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Failed to load dashboard metrics: {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
    );
  }

  const m = data.metrics;
  const kpis = [
    { label: 'Total Institutes', value: m.totalInstitutes, icon: Building2, tone: 'text-[#2563EB] bg-blue-50' },
    { label: 'Active Institutes', value: m.activeInstitutes, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
    { label: 'Suspended Institutes', value: m.suspendedInstitutes, icon: PauseCircle, tone: 'text-amber-600 bg-amber-50' },
    { label: 'Total Students', value: m.totalStudents.toLocaleString('en-IN'), icon: GraduationCap, tone: 'text-[#2563EB] bg-blue-50' },
    { label: 'Monthly Revenue', value: formatInrFromPaise(m.monthlyRevenuePaise), icon: IndianRupee, tone: 'text-[#2563EB] bg-blue-50' },
    { label: 'Annual Revenue', value: formatInrFromPaise(m.annualRevenuePaise), icon: TrendingUp, tone: 'text-emerald-600 bg-emerald-50' },
    { label: 'Active Subscriptions', value: m.activeSubscriptions, icon: CreditCard, tone: 'text-[#2563EB] bg-blue-50' },
    { label: 'Storage Usage', value: formatBytes(m.storageUsageBytes), icon: HardDrive, tone: 'text-slate-700 bg-slate-100' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-[#0F172A]">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PlanDistributionChart distribution={data.planDistribution} />

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#0F172A]">Recent Platform Audit Activity</h3>
          <p className="mt-0.5 text-xs text-slate-500">Latest immutable security &amp; tenant events</p>
          <div className="mt-4 divide-y divide-slate-100">
            {data.recentAuditLogs.length === 0 ? (
              <p className="py-6 text-xs text-slate-400">No recent audit events recorded.</p>
            ) : (
              data.recentAuditLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-[#0F172A]">{log.action}</span>
                    <span className="ml-2 text-slate-500">
                      {log.institute?.name ?? 'Platform'} ({log.entityType})
                    </span>
                  </div>
                  <span className="text-slate-400">
                    {new Date(log.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

