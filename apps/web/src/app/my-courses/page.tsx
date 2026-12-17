'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function MyCoursesPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<any[] | null>(null);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi
      .getMyLearning()
      .then((res) => setCourses(res.courses ?? []))
      .catch(() => router.replace('/login'));
  }, [router]);

  return (
    <StudentShell>
      <h1 className="text-2xl font-bold text-[#0F172A]">My Courses</h1>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(courses ?? []).map((c) => (
          <div key={c.enrollmentId} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-[#0F172A]">{c.title}</h2>
            <p className="mt-1 text-xs text-slate-500">Progress: {c.progressPct}%</p>
            <div className="mt-4 flex gap-2">
              {c.firstLessonId && (
                <Link
                  href={`/watch/${c.firstLessonId}`}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
                >
                  Open Player
                </Link>
              )}
              <Link href={`/courses/${c.slug}`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">
                Curriculum
              </Link>
            </div>
          </div>
        ))}
      </div>
    </StudentShell>
  );
}

