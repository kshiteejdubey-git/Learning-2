'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StudentShell } from '@/components/student/StudentShell';
import { getActiveInstituteSlug, setStudentToken, studentApi } from '@/lib/student-api';

export default function StudentLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'email' | 'otp'>('email');
  const [instituteSlug, setInstituteSlug] = useState(getActiveInstituteSlug);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const reason = new URLSearchParams(window.location.search).get('reason');
      if (reason === 'session_replaced') {
        setError('You were signed out because your account was logged in on another device.');
      }
    }
  }, []);

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await studentApi.loginEmail(email, password, instituteSlug);
      setStudentToken(res.accessToken);
      router.push('/learning');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpFlow(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!otpSent) {
        await studentApi.requestOtp(phone, instituteSlug);
        setOtpSent(true);
      } else {
        const res = await studentApi.verifyOtp(phone, otp, instituteSlug);
        setStudentToken(res.accessToken);
        router.push('/learning');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <StudentShell>
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-[#0F172A]">Student Login</h1>
        <p className="mt-1 text-xs text-slate-500">Access your courses, live classes, and tests</p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('email')}
            className={`rounded-md py-1.5 ${mode === 'email' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'}`}
          >
            Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => setMode('otp')}
            className={`rounded-md py-1.5 ${mode === 'otp' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'}`}
          >
            Mobile OTP
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-4">
          <label className="mb-1 block text-xs font-medium">Institute Code</label>
          <input
            value={instituteSlug}
            onChange={(e) => setInstituteSlug(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
          />
        </div>

        {mode === 'email' ? (
          <form onSubmit={handleEmailLogin} className="mt-4 space-y-3">
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
            <input
              type="password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="h-10 w-full rounded-lg text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtpFlow} className="mt-4 space-y-3">
            <input
              required
              placeholder="Mobile (+919876500002)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
            {otpSent && (
              <input
                required
                placeholder="6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
              />
            )}
            <button
              type="submit"
              disabled={loading}
              className="h-10 w-full rounded-lg text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
            >
              {otpSent ? 'Verify OTP & Login' : 'Send OTP'}
            </button>
          </form>
        )}

        <p className="mt-4 text-center text-xs text-slate-500">
          New student?{' '}
          <Link href="/register" className="font-semibold text-[var(--brand-primary)]">
            Create an account
          </Link>
        </p>
      </div>
    </StudentShell>
  );
}

