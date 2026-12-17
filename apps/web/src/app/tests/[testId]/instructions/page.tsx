'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function TestInstructionsPage() {
  const params = useParams<{ testId: string }>();
  const router = useRouter();
  const [test, setTest] = useState<any>(null);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi.getTestDetails(params.testId).then(setTest).catch(() => router.replace('/tests'));
  }, [params.testId, router]);

  async function handleStart() {
    await studentApi.startTest(params.testId);
    router.push(`/tests/${params.testId}/attempt`);
  }

  if (!test) return <StudentShell><div className="h-48 animate-pulse rounded-xl bg-white" /></StudentShell>;

  return (
    <StudentShell>
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8">
        <h1 className="text-2xl font-bold text-[#0F172A]">{test.title}</h1>
        <p className="mt-1 text-xs text-slate-500">Please read the instructions carefully before starting</p>
        <ul className="mt-6 space-y-2 text-sm text-slate-700">
          <li>• Total Duration: <strong>{test.durationMinutes} minutes</strong></li>
          <li>• Total Questions: <strong>{test.questions?.length ?? 0}</strong></li>
          <li>• Total Marks: <strong>{test.totalMarks}</strong></li>
          <li>• Negative Marking: <strong>-{test.negativeMarking} per wrong answer</strong></li>
        </ul>
        <button
          type="button"
          onClick={handleStart}
          className="mt-6 h-10 rounded-xl px-6 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
        >
          I Understand, Begin Test →
        </button>
      </div>
    </StudentShell>
  );
}

