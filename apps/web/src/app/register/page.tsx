'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StudentShell } from '@/components/student/StudentShell';
import { getActiveInstituteSlug, setStudentToken, studentApi } from '@/lib/student-api';

export default function StudentRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    targetExam: 'JEE Advanced',
    instituteSlug: getActiveInstituteSlug(),
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await studentApi.register(form);
      setStudentToken(res.accessToken);
      router.push('/learning');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <StudentShell>
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-[#0F172A]">Student Registration</h1>
        <p className="mt-1 text-xs text-slate-500">Join your institute&apos;s learning portal</p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          <input placeholder="Mobile Number (+91...)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          <input required type="password" minLength={8} placeholder="Password (min 8 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          <input placeholder="Target Exam (e.g. JEE / NEET)" value={form.targetExam} onChange={(e) => setForm({ ...form, targetExam: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          <input required placeholder="Institute Code" value={form.instituteSlug} onChange={(e) => setForm({ ...form, instituteSlug: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          <button
            type="submit"
            disabled={loading}
            className="h-10 w-full rounded-lg text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
          >
            {loading ? 'Creating Account...' : 'Create Student Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-[var(--brand-primary)]">
            Sign in
          </Link>
        </p>
      </div>
    </StudentShell>
  );
}

