'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function TestSeriesPage() {
  const router = useRouter();
  const [tests, setTests] = useState<any[]>([]);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi.listTests().then(setTests).catch(() => router.replace('/login'));
  }, [router]);

  return (
    <StudentShell>
      <h1 className="text-2xl font-bold text-[#0F172A]">Test Series</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tests.map((t) => (
          <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-[#0F172A]">{t.title}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {t.durationMinutes} mins • {t.totalMarks} marks • {t._count?.questions ?? 0} questions
            </p>
            <div className="mt-4 flex gap-2">
              <Link
                href={`/tests/${t.id}/instructions`}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
              >
                Start Test
              </Link>
              <Link href={`/tests/${t.id}/results`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">
                Results
              </Link>
            </div>
          </div>
        ))}
      </div>
    </StudentShell>
  );
}

