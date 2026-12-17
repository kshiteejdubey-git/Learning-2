'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, PlayCircle, Video } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, setStudentToken, studentApi } from '@/lib/student-api';

export default function MyLearningPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi
      .getMyLearning()
      .then(setData)
      .catch(() => {
        setStudentToken(null);
        router.replace('/login');
      });
  }, [router]);

  if (!data) {
    return (
      <StudentShell>
        <div className="h-48 animate-pulse rounded-xl bg-white" />
      </StudentShell>
    );
  }

  return (
    <StudentShell>
      <h1 className="text-2xl font-bold text-[#0F172A]">
        Welcome back, {data.student?.user?.fullName ?? 'Student'}
      </h1>
      <p className="mt-1 text-xs text-slate-500">Track your course progress, live sessions, and alerts</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-base font-bold text-[#0F172A]">Continue Learning</h2>
          {(data.courses ?? []).length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              You have not enrolled in any courses yet.{' '}
              <Link href="/courses" className="font-semibold text-[var(--brand-primary)]">
                Browse Courses →
              </Link>
            </div>
          ) : (
            data.courses.map((c: any) => (
              <div key={c.enrollmentId} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[#0F172A]">{c.title}</h3>
                  <span className="text-xs font-semibold text-[var(--brand-primary)]">
                    {c.progressPct}% Complete
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${c.progressPct}%`,
                      backgroundColor: 'var(--brand-primary, #2563EB)',
                    }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {c.completedLessons} / {c.totalLessons} lessons completed
                  </span>
                  {c.firstLessonId && (
                    <Link
                      href={`/watch/${c.firstLessonId}`}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)]"
                    >
                      <PlayCircle className="h-4 w-4" />
                      Resume
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <Video className="h-4 w-4 text-[var(--brand-primary)]" />
              Upcoming Live Classes
            </h3>
            <div className="mt-3 space-y-2">
              {(data.liveClasses ?? []).length === 0 ? (
                <p className="text-xs text-slate-400">No upcoming live classes.</p>
              ) : (
                data.liveClasses.map((lc: any) => (
                  <div key={lc.id} className="border-b border-slate-100 pb-2 text-xs last:border-0">
                    <p className="font-medium text-[#0F172A]">{lc.title}</p>
                    <p className="text-slate-500">{new Date(lc.scheduledAt).toLocaleString('en-IN')}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <Bell className="h-4 w-4 text-[var(--brand-primary)]" />
              Notifications
            </h3>
            <div className="mt-3 space-y-2">
              {(data.notifications ?? []).length === 0 ? (
                <p className="text-xs text-slate-400">No notifications yet.</p>
              ) : (
                data.notifications.map((n: any) => (
                  <div key={n.id} className="border-b border-slate-100 pb-2 text-xs last:border-0">
                    <p className="font-medium text-[#0F172A]">{n.title}</p>
                    <p className="text-slate-500">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}

