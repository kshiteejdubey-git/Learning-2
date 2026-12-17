'use client';

import React from 'react';
import { formatInrFromPaise } from '@/lib/export-csv';

interface PlanBarChartProps {
  distribution: Record<string, number>;
}

export function PlanDistributionChart({ distribution }: PlanBarChartProps) {
  const entries = Object.entries(distribution);
  const max = Math.max(1, ...entries.map(([, v]) => v));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-[#0F172A]">Active Subscriptions by Plan Tier</h3>
      <p className="mt-0.5 text-xs text-slate-500">Live distribution from PostgreSQL</p>
      <div className="mt-5 space-y-4">
        {entries.map(([tier, count]) => {
          const pct = Math.round((count / max) * 100);
          return (
            <div key={tier}>
              <div className="mb-1 flex items-center justify-between text-xs font-medium text-[#0F172A]">
                <span>{tier.replace(/_/g, ' ')}</span>
                <span className="text-slate-600">{count} active</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface RevenueTierChartProps {
  byTier: Record<string, { count: number; mrrPaise: number }>;
}

export function RevenueByTierChart({ byTier }: RevenueTierChartProps) {
  const entries = Object.entries(byTier);
  const maxMrr = Math.max(1, ...entries.map(([, v]) => v.mrrPaise));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-[#0F172A]">Monthly Recurring Revenue (MRR) by Tier</h3>
      <p className="mt-0.5 text-xs text-slate-500">Calculated from active institute subscriptions</p>
      {entries.length === 0 ? (
        <p className="mt-6 text-xs text-slate-400">No active subscription revenue yet.</p>
      ) : (
        <div className="mt-5 flex h-44 items-end gap-6 border-b border-slate-200 pb-2">
          {entries.map(([tier, info]) => {
            const heightPct = Math.max(12, Math.round((info.mrrPaise / maxMrr) * 100));
            return (
              <div key={tier} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[11px] font-semibold text-[#0F172A]">
                  {formatInrFromPaise(info.mrrPaise)}
                </span>
                <div className="flex h-28 w-full max-w-[72px] items-end rounded-t-lg bg-blue-50">
                  <div
                    className="w-full rounded-t-lg bg-[#2563EB] transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-center text-[11px] font-medium text-slate-600">
                  {tier.replace(/_/g, ' ')}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

