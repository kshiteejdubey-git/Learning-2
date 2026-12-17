'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function TestAttemptPage() {
  const params = useParams<{ testId: string }>();
  const router = useRouter();
  const [test, setTest] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi
      .startTest(params.testId)
      .then((res) => {
        setTest(res.test);
        setQuestions(res.questions ?? []);
        setSecondsLeft((res.test?.durationMinutes ?? 30) * 60);
      })
      .catch(() => router.replace('/tests'));
  }, [params.testId, router]);

  const handleSubmit = useCallback(
    async (isAuto = false) => {
      if (submitting) return;
      setSubmitting(true);
      await studentApi.submitTest(params.testId, answers, isAuto);
      router.push(`/tests/${params.testId}/results`);
    },
    [params.testId, answers, router, submitting],
  );

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft <= 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void handleSubmit(true);
      return;
    }
    const timer = setInterval(() => setSecondsLeft((s) => (s !== null ? Math.max(0, s - 1) : 0)), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, handleSubmit]);

  function toggleOption(questionId: string, optionId: string, isMulti: boolean) {
    const current = answers[questionId] ?? [];
    if (!isMulti) {
      setAnswers({ ...answers, [questionId]: [optionId] });
      return;
    }
    const next = current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];
    setAnswers({ ...answers, [questionId]: next });
  }

  if (!test) return <StudentShell><div className="h-64 animate-pulse rounded-xl bg-white" /></StudentShell>;

  const current = questions[idx];
  const isMulti = current?.questionType === 'MULTI_MCQ';
  const mins = Math.floor((secondsLeft ?? 0) / 60);
  const secs = String((secondsLeft ?? 0) % 60).padStart(2, '0');

  return (
    <StudentShell>
      <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div>
          <h1 className="text-base font-bold text-[#0F172A]">{test.title}</h1>
          {test.randomizeQuestions && (
            <span className="text-[11px] text-slate-500">Randomized question order active</span>
          )}
        </div>
        <span className="rounded-lg bg-blue-50 px-3 py-1 text-sm font-bold text-[var(--brand-primary)]">
          Time Left: {mins}:{secs}
        </span>
      </div>

      {current ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Question {idx + 1} of {questions.length}</span>
              <span>{isMulti ? 'Multiple Correct Answers' : 'Single Choice'}</span>
            </div>
            <p className="mt-2 text-base font-medium text-[#0F172A]">{current.promptText}</p>
            <div className="mt-4 space-y-2">
              {(current.options ?? []).map((opt: any) => {
                const selected = (answers[current.id] ?? []).includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleOption(current.id, opt.id, isMulti)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left text-sm ${
                      selected ? 'border-[var(--brand-primary)] bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-bold">{opt.label}.</span>
                    <span>{opt.optionText}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex justify-between">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => setIdx(idx - 1)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium disabled:opacity-40"
              >
                Previous
              </button>
              {idx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setIdx(idx + 1)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
                >
                  Save &amp; Next
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit(false)}
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white"
                >
                  {submitting ? 'Submitting...' : 'Submit Test'}
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-bold uppercase text-slate-500">Question Palette</h2>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {questions.map((q: any, qIdx: number) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setIdx(qIdx)}
                  className={`h-9 rounded-lg text-xs font-semibold ${
                    qIdx === idx
                      ? 'text-white'
                      : (answers[q.id]?.length ?? 0) > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                  style={qIdx === idx ? { backgroundColor: 'var(--brand-primary, #2563EB)' } : undefined}
                >
                  {qIdx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          No questions have been added to this test yet.
        </div>
      )}
    </StudentShell>
  );
}
