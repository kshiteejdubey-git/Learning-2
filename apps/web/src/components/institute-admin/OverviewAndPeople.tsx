'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  IndianRupee,
  Plus,
  Trash2,
  Upload,
  Users,
  Video,
} from 'lucide-react';
import { formatInrFromPaise } from '@/lib/export-csv';
import { instituteApi } from '@/lib/institute-admin-api';
import { EditModal } from './EditModal';

interface ViewProps {
  onUnauthorized: () => void;
}

export function InstituteOverview({ onUnauthorized }: ViewProps) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    instituteApi.getOverview().then(setData).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized]);

  if (!data) return <div className="h-40 animate-pulse rounded-xl bg-white" />;

  const m = data.metrics;
  const cards = [
    { label: 'Total Students', value: m.studentsCount, icon: GraduationCap },
    { label: 'Total Teachers', value: m.teachersCount, icon: Users },
    { label: 'Courses', value: m.coursesCount, icon: BookOpen },
    { label: 'Total Revenue', value: formatInrFromPaise(m.totalRevenuePaise), icon: IndianRupee },
    { label: 'Active Enrollments', value: m.enrollmentsCount, icon: Users },
    { label: 'Upcoming Live Classes', value: m.upcomingLiveCount, icon: Video },
    { label: 'Test Series', value: m.testsCount, icon: ClipboardCheck },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{c.label}</span>
              <Icon className="h-4 w-4 text-[#2563EB]" />
            </div>
            <p className="mt-3 text-2xl font-bold text-[#0F172A]">{c.value}</p>
          </div>
        );
      })}
    </div>
  );
}

export function StudentsView({ onUnauthorized }: ViewProps) {
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', rollNumber: '', batchName: '' });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    instituteApi.listStudents(search).then(setStudents).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [search, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    try {
      if (editing) {
        await instituteApi.updateStudent(editing.id, form);
      } else {
        await instituteApi.createStudent(form);
      }
      setShowAdd(false);
      setEditing(null);
      setForm({ fullName: '', email: '', phone: '', rollNumber: '', batchName: '' });
      load();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to save student');
    }
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return;
    const rows = lines.slice(1).map((line) => {
      const [fullName, email, phone, rollNumber, batchName, targetExam] = line.split(',').map((s) => s?.trim());
      return { fullName, email: email || undefined, phone: phone || undefined, rollNumber: rollNumber || undefined, batchName: batchName || undefined, targetExam: targetExam || undefined };
    }).filter((r) => Boolean(r.fullName));

    if (rows.length > 0) {
      const res = await instituteApi.importStudentsCsv(rows);
      setStatusMsg(`Imported ${res.importedCount} student(s) from CSV.`);
      load();
    }
    e.target.value = '';
  }

  return (
    <div className="space-y-4">
      {statusMsg && <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-800">{statusMsg}</div>}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search students by name, email, roll..."
          className="h-9 w-64 rounded-lg border border-slate-200 px-3 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5 text-[#2563EB]" />
            Import CSV
            <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => { setEditing(null); setShowAdd(true); }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Student
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Roll No</th>
              <th className="px-4 py-3">Batch</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3"><p className="font-medium">{s.user?.fullName}</p><p className="text-xs text-slate-500">{s.user?.email ?? s.user?.phone}</p></td>
                <td className="px-4 py-3 text-xs">{s.rollNumber ?? '—'}</td>
                <td className="px-4 py-3 text-xs">{s.batchName ?? '—'}</td>
                <td className="px-4 py-3 flex gap-2">
                  <button type="button" onClick={() => { setEditing(s); setForm({ fullName: s.user?.fullName ?? '', email: s.user?.email ?? '', phone: s.user?.phone ?? '', rollNumber: s.rollNumber ?? '', batchName: s.batchName ?? '' }); setShowAdd(true); }} className="rounded border border-slate-200 px-2 py-1 text-xs">Edit</button>
                  <button type="button" onClick={async () => { await instituteApi.deleteStudent(s.id); load(); }} className="rounded border border-red-200 px-2 py-1 text-xs text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={handleSave} className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <h3 className="text-base font-bold">{editing ? 'Edit Student' : 'Add Student'}</h3>
            <div className="mt-4 space-y-3">
              <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
              {!editing && <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />}
              {!editing && <input placeholder="Phone (+91...)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />}
              <input placeholder="Roll Number" value={form.rollNumber} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
              <input placeholder="Batch Name" value={form.batchName} onChange={(e) => setForm({ ...form, batchName: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function TeachersView({ onUnauthorized }: ViewProps) {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const [form, setForm] = useState({ fullName: '', email: '', qualification: '', specialization: '' });

  const load = useCallback(() => {
    instituteApi.listTeachers().then(setTeachers).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await instituteApi.createTeacher(form);
    setForm({ fullName: '', email: '', qualification: '', specialization: '' });
    load();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold">Add Teacher</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input placeholder="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input placeholder="Specialization" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        </div>
        <button type="submit" className="mt-3 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Add Teacher</button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs uppercase text-slate-500">
            <tr><th className="px-4 py-3">Teacher</th><th className="px-4 py-3">Qualification</th><th className="px-4 py-3">Specialization</th><th className="px-4 py-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {teachers.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3"><p className="font-medium">{t.user?.fullName}</p><p className="text-xs text-slate-500">{t.user?.email}</p></td>
                <td className="px-4 py-3 text-xs">{t.qualification ?? '—'}</td>
                <td className="px-4 py-3 text-xs">{t.specialization ?? '—'}</td>
                <td className="px-4 py-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTeacher(t)}
                    className="rounded border border-slate-200 px-2 py-1 text-xs"
                  >
                    Edit
                  </button>
                  <button type="button" onClick={async () => { await instituteApi.deleteTeacher(t.id); load(); }} className="rounded border border-red-200 px-2 py-1 text-xs text-red-600">Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editingTeacher && (
        <EditModal
          title="Edit Teacher"
          fields={[
            { key: 'fullName', label: 'Full Name', value: editingTeacher.user?.fullName ?? '' },
            { key: 'qualification', label: 'Qualification', value: editingTeacher.qualification ?? '', required: false },
            { key: 'specialization', label: 'Specialization', value: editingTeacher.specialization ?? '', required: false },
          ]}
          onClose={() => setEditingTeacher(null)}
          onSave={async (vals) => {
            await instituteApi.updateTeacher(editingTeacher.id, vals);
            load();
          }}
        />
      )}
    </div>
  );
}

