'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { setStoredToken, superAdminApi } from '@/lib/super-admin-api';

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await superAdminApi.login(email, password);
      if (res.user.role !== 'SUPER_ADMIN') {
        setError('Access denied: Super Admin privileges are required.');
        setLoading(false);
        return;
      }
      setStoredToken(res.accessToken);
      router.push('/super-admin');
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
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">Super Admin Console</h1>
            <p className="text-xs text-slate-500">LMS SaaS Platform Control Plane</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-[#0F172A]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="superadmin@lmsplatform.local"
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
            {loading ? 'Signing in...' : 'Sign In to Super Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}

