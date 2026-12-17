'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, setStudentToken, studentApi } from '@/lib/student-api';

export default function StudentProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [fullName, setFullName] = useState('');
  const [targetExam, setTargetExam] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi
      .getProfile()
      .then((res) => {
        setProfile(res);
        setFullName(res.student?.user?.fullName ?? '');
        setTargetExam(res.student?.targetExam ?? '');
      })
      .catch(() => router.replace('/login'));
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    await studentApi.updateProfile({ fullName, targetExam });
    setSaved(true);
  }

  async function handleLogoutAll() {
    await studentApi.logoutAll().catch(() => undefined);
    setStudentToken(null);
    router.push('/login');
  }

  if (!profile) return <StudentShell><div className="h-48 animate-pulse rounded-xl bg-white" /></StudentShell>;

  return (
    <StudentShell>
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6">
          <h1 className="text-xl font-bold text-[#0F172A]">Student Profile</h1>
          {saved && <p className="mt-2 text-xs font-medium text-emerald-700">Profile updated.</p>}
          <div className="mt-4 space-y-3">
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
            <input disabled value={profile.student?.user?.email ?? ''} className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500" />
            <input value={targetExam} onChange={(e) => setTargetExam(e.target.value)} placeholder="Target Exam" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" className="rounded-lg px-4 py-2 text-xs font-semibold text-white" style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}>
              Save Profile
            </button>
            <button type="button" onClick={handleLogoutAll} className="rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-red-600">
              Logout All Devices
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-[#0F172A]">Notifications</h2>
          <div className="mt-3 space-y-2">
            {(profile.notifications ?? []).map((n: any) => (
              <div key={n.id} className="border-b border-slate-100 pb-2 text-xs last:border-0">
                <p className="font-semibold text-[#0F172A]">{n.title}</p>
                <p className="text-slate-500">{n.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </StudentShell>
  );
}

