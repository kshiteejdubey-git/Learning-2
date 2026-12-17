'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { exportRowsToCsv, formatInrFromPaise } from '@/lib/export-csv';
import { instituteApi } from '@/lib/institute-admin-api';
import { EditModal } from './EditModal';

interface ViewProps {
  onUnauthorized: () => void;
}

export function TestsView({ onUnauthorized }: ViewProps) {
  const [tests, setTests] = useState<any[]>([]);
  const [editingTest, setEditingTest] = useState<any>(null);
  const [form, setForm] = useState({ title: '', durationMinutes: 60, totalMarks: 100, negativeMarking: 1 });
  const [activeTest, setActiveTest] = useState<any>(null);
  const [bankQuestions, setBankQuestions] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const load = useCallback(() => {
    instituteApi.listTests().then(setTests).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  async function openAttachModal(test: any) {
    setActiveTest(test);
    setSelectedIds([]);
    const [qs, subs] = await Promise.all([
      instituteApi.listQuestions(subjectFilter || undefined),
      instituteApi.listSubjects(),
    ]);
    setBankQuestions(qs);
    setSubjects(subs);
  }

  async function handleSubjectFilter(subId: string) {
    setSubjectFilter(subId);
    const qs = await instituteApi.listQuestions(subId || undefined);
    setBankQuestions(qs);
  }

  async function handleAttachSelected() {
    if (!activeTest || selectedIds.length === 0) return;
    await instituteApi.attachQuestionsToTest(activeTest.id, selectedIds);
    setActiveTest(null);
    load();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.createTest(form); setForm({ title: '', durationMinutes: 60, totalMarks: 100, negativeMarking: 1 }); load(); }} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <input required placeholder="Test Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input type="number" placeholder="Duration (min)" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input type="number" placeholder="Total Marks" value={form.totalMarks} onChange={(e) => setForm({ ...form, totalMarks: Number(e.target.value) })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Create Test</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {tests.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2.5 text-sm last:border-0">
            <div>
              <span className="font-medium">{t.title}</span>
              <p className="text-xs text-slate-500">
                {t.durationMinutes} min • {t.totalMarks} marks • {t._count?.questions ?? 0} questions • {t._count?.attempts ?? 0} attempts
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void openAttachModal(t)} className="rounded-lg bg-[#2563EB] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700">Add Questions</button>
              <button type="button" onClick={() => setEditingTest(t)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium">Edit</button>
              <button type="button" onClick={async () => { await instituteApi.deleteTest(t.id); load(); }} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
            </div>
          </div>
        ))}
      </div>

      {activeTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Attach Questions to: {activeTest.title}</h3>
                <p className="text-xs text-slate-500">Select questions from your Question Bank</p>
              </div>
              <button type="button" onClick={() => setActiveTest(null)} className="text-xs font-medium text-slate-500">Close</button>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <select value={subjectFilter} onChange={(e) => void handleSubjectFilter(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs">
                <option value="">All Subjects (Physics, Chemistry, etc.)</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
              <span className="text-xs text-slate-500">{selectedIds.length} selected</span>
            </div>

            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
              {bankQuestions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">No questions found. Create questions in the Question Bank tab first.</p>
              ) : (
                bankQuestions.map((q) => {
                  const checked = selectedIds.includes(q.id);
                  return (
                    <label key={q.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 text-xs hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedIds(checked ? selectedIds.filter((id) => id !== q.id) : [...selectedIds, q.id])
                        }
                      />
                      <div className="flex-1">
                        <p className="font-medium text-[#0F172A]">{q.promptText}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {q.subject?.title ?? 'General'} • {q.questionType} • {q.difficulty}
                        </p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveTest(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Cancel</button>
              <button type="button" disabled={selectedIds.length === 0} onClick={() => void handleAttachSelected()} className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                Attach {selectedIds.length} Question(s)
              </button>
            </div>
          </div>
        </div>
      )}

      {editingTest && (
        <EditModal
          title="Edit Test Series"
          fields={[
            { key: 'title', label: 'Test Title', value: editingTest.title },
            { key: 'durationMinutes', label: 'Duration (minutes)', type: 'number', value: editingTest.durationMinutes },
            { key: 'totalMarks', label: 'Total Marks', type: 'number', value: editingTest.totalMarks },
          ]}
          onClose={() => setEditingTest(null)}
          onSave={async (vals) => {
            await instituteApi.updateTest(editingTest.id, {
              title: vals.title,
              durationMinutes: Number(vals.durationMinutes),
              totalMarks: Number(vals.totalMarks),
            });
            load();
          }}
        />
      )}
    </div>
  );
}

export function QuestionsView({ onUnauthorized }: ViewProps) {
  const [questions, setQuestions] = useState<any[]>([]);
  const [editingQuestion, setEditingQuestion] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [filterSubject, setFilterSubject] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [questionType, setQuestionType] = useState<'SINGLE_MCQ' | 'MULTI_MCQ'>('SINGLE_MCQ');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [marks, setMarks] = useState(4);
  const [negativeMarks, setNegativeMarks] = useState(1);
  const [promptText, setPromptText] = useState('');
  const [options, setOptions] = useState([
    { label: 'A', optionText: '', isCorrect: true },
    { label: 'B', optionText: '', isCorrect: false },
    { label: 'C', optionText: '', isCorrect: false },
    { label: 'D', optionText: '', isCorrect: false },
  ]);

  const load = useCallback(() => {
    Promise.all([
      instituteApi.listQuestions(filterSubject || undefined),
      instituteApi.listSubjects(),
    ])
      .then(([qs, subs]) => {
        setQuestions(qs);
        setSubjects(subs);
      })
      .catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [filterSubject, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const validOptions = options.filter((o) => o.optionText.trim().length > 0);
    if (validOptions.length < 2) return;
    await instituteApi.createQuestion({
      subjectId: subjectId || undefined,
      questionType,
      difficulty,
      marks,
      negativeMarks,
      promptText,
      options: validOptions,
    });
    setPromptText('');
    setOptions([
      { label: 'A', optionText: '', isCorrect: true },
      { label: 'B', optionText: '', isCorrect: false },
      { label: 'C', optionText: '', isCorrect: false },
      { label: 'D', optionText: '', isCorrect: false },
    ]);
    load();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-[#0F172A]">Create Question</h3>
        <div className="grid gap-2 sm:grid-cols-5">
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs">
            <option value="">General / No Subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          <select value={questionType} onChange={(e) => setQuestionType(e.target.value as 'SINGLE_MCQ' | 'MULTI_MCQ')} className="h-9 rounded-lg border border-slate-200 px-3 text-xs">
            <option value="SINGLE_MCQ">Single Correct MCQ</option>
            <option value="MULTI_MCQ">Multiple Correct MCQ</option>
          </select>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')} className="h-9 rounded-lg border border-slate-200 px-3 text-xs">
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
          <input type="number" min={0} value={marks} onChange={(e) => setMarks(Number(e.target.value))} placeholder="Marks (+4)" className="h-9 rounded-lg border border-slate-200 px-3 text-xs" />
          <input type="number" min={0} value={negativeMarks} onChange={(e) => setNegativeMarks(Number(e.target.value))} placeholder="Negative (-1)" className="h-9 rounded-lg border border-slate-200 px-3 text-xs" />
        </div>

        <input required placeholder="Question Prompt (supports Physics / Chemistry / LaTeX)" value={promptText} onChange={(e) => setPromptText(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />

        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((opt, idx) => (
            <div key={opt.label} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5">
              <input
                type="checkbox"
                checked={opt.isCorrect}
                onChange={(e) => {
                  const next = [...options];
                  next[idx] = { ...opt, isCorrect: e.target.checked };
                  setOptions(next);
                }}
                title="Mark as correct answer"
              />
              <span className="text-xs font-bold text-slate-600">{opt.label}.</span>
              <input
                required={idx < 2}
                placeholder={`Option ${opt.label}${idx >= 2 ? ' (optional)' : ''}`}
                value={opt.optionText}
                onChange={(e) => {
                  const next = [...options];
                  next[idx] = { ...opt, optionText: e.target.value };
                  setOptions(next);
                }}
                className="h-7 flex-1 text-xs outline-none"
              />
            </div>
          ))}
        </div>

        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Add Question to Bank</button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-500">Question Bank ({questions.length})</h4>
          <select value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 text-xs">
            <option value="">All Subjects</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </div>
        {questions.map((q) => (
          <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2.5 text-sm last:border-0">
            <div>
              <span className="font-medium">{q.promptText}</span>
              <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-[#2563EB]">
                  {q.subject?.title ?? 'General'}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{q.questionType}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{q.difficulty}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditingQuestion(q)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium">Edit</button>
              <button type="button" onClick={async () => { await instituteApi.deleteQuestion(q.id); load(); }} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
            </div>
          </div>
        ))}
      </div>
      {editingQuestion && (
        <EditModal
          title="Edit Question"
          fields={[{ key: 'promptText', label: 'Question Prompt', value: editingQuestion.promptText }]}
          onClose={() => setEditingQuestion(null)}
          onSave={async (vals) => { await instituteApi.updateQuestion(editingQuestion.id, vals); load(); }}
        />
      )}
    </div>
  );
}

export function PaymentsView({ onUnauthorized }: ViewProps) {
  const [data, setData] = useState<{ totalRevenuePaise: number; payments: any[] }>({ totalRevenuePaise: 0, payments: [] });
  useEffect(() => { instituteApi.listPayments().then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()); }, [onUnauthorized]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-xs text-slate-500">Total Captured Student Revenue</p>
        <p className="mt-1 text-2xl font-bold text-[#2563EB]">{formatInrFromPaise(data.totalRevenuePaise)}</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {data.payments.length === 0 ? <p className="text-xs text-slate-400">No payments recorded yet.</p> : data.payments.map((p) => (
          <div key={p.id} className="flex justify-between border-b border-slate-100 py-2 text-sm last:border-0">
            <span>{p.order?.student?.user?.fullName ?? 'Student'} — {p.order?.course?.title ?? 'Course'}</span>
            <span className="font-semibold">{formatInrFromPaise(p.amountPaise)} ({p.status})</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CouponsView({ onUnauthorized }: ViewProps) {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [form, setForm] = useState({ code: '', discountType: 'PERCENTAGE', discountValue: 20 });
  const load = useCallback(() => { instituteApi.listCoupons().then(setCoupons).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()); }, [onUnauthorized]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.createCoupon(form); setForm({ code: '', discountType: 'PERCENTAGE', discountValue: 20 }); load(); }} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <input required placeholder="CODE (e.g. CHEM20)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input type="number" placeholder="Discount %" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Create Coupon</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {coupons.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2.5 text-sm last:border-0">
            <div>
              <code className="font-semibold">{c.code}</code>
              <span className="ml-2 text-xs text-slate-500">{c.discountValue}% off • Used {c.usedCount}</span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={async () => { await instituteApi.toggleCoupon(c.id, !c.isActive); load(); }} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium">{c.isActive ? 'Disable' : 'Enable'}</button>
              <button type="button" onClick={async () => { await instituteApi.deleteCoupon(c.id); load(); }} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NotificationsView({ onUnauthorized }: ViewProps) {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const load = useCallback(() => { instituteApi.listNotifications().then(setItems).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()); }, [onUnauthorized]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.sendNotification(title, body); setTitle(''); setBody(''); load(); }} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        <input required placeholder="Notification Title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
        <textarea required placeholder="Message to students & teachers..." value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-lg border border-slate-200 p-3 text-sm" rows={2} />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Send Notification</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {items.map((n) => (
          <div key={n.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0">
            <div><p className="font-medium">{n.title}</p><p className="text-xs text-slate-500">{n.body}</p></div>
            <button type="button" onClick={async () => { await instituteApi.deleteNotification(n.id); load(); }} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReportsView({ onUnauthorized }: ViewProps) {
  const [results, setResults] = useState<any[]>([]);
  useEffect(() => { instituteApi.listPerformanceReports().then(setResults).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()); }, [onUnauthorized]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Student Performance Report</h3>
        <button type="button" onClick={() => exportRowsToCsv('student-performance', ['Student', 'Test', 'Score', 'MaxScore', 'Rank'], results.map((r) => [r.student?.user?.fullName, r.test?.title, r.score, r.maxScore, r.rank]))} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">Export CSV</button>
      </div>
      {results.length === 0 ? <p className="text-xs text-slate-400">No test results recorded yet.</p> : results.map((r) => (
        <div key={r.id} className="flex justify-between border-b border-slate-100 py-2 text-sm last:border-0">
          <span>{r.student?.user?.fullName} — {r.test?.title}</span>
          <span className="font-semibold">{r.score}/{r.maxScore} {r.rank ? `(Rank #${r.rank})` : ''}</span>
        </div>
      ))}
    </div>
  );
}

export function BrandingView({ onUnauthorized }: ViewProps) {
  const [form, setForm] = useState<any>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { instituteApi.getBranding().then((b) => setForm(b ?? { appName: '', primaryColor: '#2563EB', secondaryColor: '#1E40AF', logoUrl: '', splashScreenUrl: '' })).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()); }, [onUnauthorized]);

  if (!form) return <div className="h-40 animate-pulse rounded-xl bg-white" />;

  return (
    <form onSubmit={async (e) => { e.preventDefault(); setSaved(false); const u = await instituteApi.updateBranding({ appName: form.appName, primaryColor: form.primaryColor, secondaryColor: form.secondaryColor, logoUrl: form.logoUrl || undefined, splashScreenUrl: form.splashScreenUrl || undefined }); setForm(u); setSaved(true); }} className="max-w-xl space-y-3 rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-base font-semibold">White-Label Branding Settings</h3>
      {saved && <p className="text-xs font-medium text-emerald-700">Branding updated.</p>}
      <input required placeholder="App / Institute Name" value={form.appName ?? ''} onChange={(e) => setForm({ ...form, appName: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input placeholder="Primary Color (#2563EB)" value={form.primaryColor ?? '#2563EB'} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input placeholder="Secondary Color (#1E40AF)" value={form.secondaryColor ?? '#1E40AF'} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
      </div>
      <input placeholder="Logo URL" value={form.logoUrl ?? ''} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
      <input placeholder="Splash Screen URL" value={form.splashScreenUrl ?? ''} onChange={(e) => setForm({ ...form, splashScreenUrl: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
      <button type="submit" className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Save Branding</button>
    </form>
  );
}

