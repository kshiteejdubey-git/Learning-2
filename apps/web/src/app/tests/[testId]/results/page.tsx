'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Trophy } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function TestResultsPage() {
  const params = useParams<{ testId: string }>();
  const router = useRouter();
  const [results, setResults] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    Promise.all([
      studentApi.getTestResults(params.testId),
      studentApi.getTestAnalytics(params.testId),
    ])
      .then(([res, ana]) => {
        setResults(res);
        setAnalytics(ana);
      })
      .catch(() => router.replace('/tests'));
  }, [params.testId, router]);

  return (
    <StudentShell>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#0F172A]">Test Results &amp; Ranking</h1>
        <Link href="/tests" className="text-xs font-semibold text-[var(--brand-primary)]">
          Back to Test Series →
        </Link>
      </div>

      {analytics && (
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total Attempts</p>
            <p className="mt-1 text-xl font-bold text-[#0F172A]">{analytics.totalAttempts}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Average Score</p>
            <p className="mt-1 text-xl font-bold text-[#0F172A]">{analytics.averageScore}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Topper Score</p>
            <p className="mt-1 text-xl font-bold text-[var(--brand-primary)]">{analytics.highestScore}</p>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {results.length === 0 ? (
          <p className="text-sm text-slate-500">No attempts submitted for this test yet.</p>
        ) : (
          results.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A]">{r.test?.title}</h2>
                  <p className="text-xs text-slate-500">
                    Submitted on {new Date(r.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-[var(--brand-primary)]">
                    {r.score} / {r.maxScore}
                  </p>
                  {r.rank && (
                    <p className="text-xs font-semibold text-emerald-600">
                      Rank #{r.rank} {r.percentile !== null ? `• ${r.percentile}%ile` : ''}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded-lg bg-emerald-50 p-3 text-emerald-700">Correct: <strong>{r.correctCount}</strong></div>
                <div className="rounded-lg bg-red-50 p-3 text-red-700">Incorrect: <strong>{r.incorrectCount}</strong></div>
                <div className="rounded-lg bg-slate-100 p-3 text-slate-700">Unanswered: <strong>{r.unansweredCount}</strong></div>
              </div>
            </div>
          ))
        )}
      </div>

      {analytics?.leaderboard?.length > 0 && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <Trophy className="h-4 w-4 text-amber-500" />
            Institute Leaderboard
          </h3>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {analytics.leaderboard.slice(0, 10).map((entry: any) => (
              <div key={entry.id} className="flex items-center justify-between py-2">
                <span>
                  <strong>#{entry.rank}</strong> {entry.student?.user?.fullName ?? 'Student'}
                </span>
                <span className="font-semibold text-[#0F172A]">{entry.score} pts</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </StudentShell>
  );
}
