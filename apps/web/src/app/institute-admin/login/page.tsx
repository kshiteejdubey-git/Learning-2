'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2 } from 'lucide-react';
import { instituteApi, setInstituteToken } from '@/lib/institute-admin-api';

export default function InstituteAdminLoginPage() {
  const router = useRouter();
  const [instituteSlug, setInstituteSlug] = useState('naushad-chemistry');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await instituteApi.login(email, password, instituteSlug);
      if (res.user.role !== 'INSTITUTE_OWNER' && res.user.role !== 'INSTITUTE_ADMIN') {
        setError('Access denied: Institute Owner or Admin role required.');
        setLoading(false);
        return;
      }
      setInstituteToken(res.accessToken);
      router.push('/institute-admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">Institute Admin Portal</h1>
            <p className="text-xs text-slate-500">Sign in to manage your coaching institute</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Institute Code (Slug)</label>
            <input
              required
              value={instituteSlug}
              onChange={(e) => setInstituteSlug(e.target.value)}
              placeholder="naushad-chemistry"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@naushadchemistry.local"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-10 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In to Institute'}
          </button>
        </form>
      </div>
    </div>
  );
}

