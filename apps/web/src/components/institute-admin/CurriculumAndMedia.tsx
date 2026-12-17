'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { formatInrFromPaise } from '@/lib/export-csv';
import { instituteApi } from '@/lib/institute-admin-api';
import { EditModal } from './EditModal';
import { LiveRecorderStudio } from './LiveRecorderStudio';

interface ViewProps {
  onUnauthorized: () => void;
}

export function CoursesView({ onUnauthorized }: ViewProps) {
  const [courses, setCourses] = useState<any[]>([]);
  const [editingCourse, setEditingCourse] = useState<any>(null);
  const [form, setForm] = useState({ title: '', slug: '', priceInPaise: 299900, isPublished: true });

  const load = useCallback(() => {
    instituteApi.listCourses().then(setCourses).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await instituteApi.createCourse(form);
    setForm({ title: '', slug: '', priceInPaise: 299900, isPublished: true });
    load();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold">Create Course</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <input required placeholder="Course Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input required placeholder="Slug (e.g. organic-chem)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
          <input type="number" placeholder="Price (Paise)" value={form.priceInPaise} onChange={(e) => setForm({ ...form, priceInPaise: Number(e.target.value) })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        </div>
        <button type="submit" className="mt-3 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">Create Course</button>
      </form>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {courses.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-semibold text-[#0F172A]">{c.title}</h4>
              <button
                type="button"
                onClick={async () => { await instituteApi.toggleCoursePublish(c.id, !c.isPublished); load(); }}
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
              >
                {c.isPublished ? 'Published' : 'Draft'}
              </button>
            </div>
            <p className="mt-2 text-lg font-bold text-[#2563EB]">{formatInrFromPaise(c.priceInPaise)}</p>
            <p className="mt-1 text-xs text-slate-500">{c._count?.enrollments ?? 0} enrollments • {c._count?.subjects ?? 0} subjects</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setEditingCourse(c)}
                className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={async () => { await instituteApi.deleteCourse(c.id); load(); }}
                className="rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
      {editingCourse && (
        <EditModal
          title="Edit Course"
          fields={[
            { key: 'title', label: 'Course Title', value: editingCourse.title },
            { key: 'priceInPaise', label: 'Price (Paise)', type: 'number', value: editingCourse.priceInPaise },
          ]}
          onClose={() => setEditingCourse(null)}
          onSave={async (vals) => {
            await instituteApi.updateCourse(editingCourse.id, {
              title: vals.title,
              priceInPaise: Number(vals.priceInPaise),
            });
            load();
          }}
        />
      )}
    </div>
  );
}

export function CategoriesView({ onUnauthorized }: ViewProps) {
  const [items, setItems] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', slug: '' });
  const load = useCallback(() => { instituteApi.listCategories().then(setItems).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized()); }, [onUnauthorized]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.createCategory(form); setForm({ name: '', slug: '' }); load(); }} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <input required placeholder="Category Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input required placeholder="Slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Add Category</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {items.map((c) => (
          <div key={c.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0">
            <span>{c.name} <span className="text-xs text-slate-400">({c.slug})</span></span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(c)} className="rounded border border-slate-200 px-2 py-1 text-xs">Edit</button>
              <button type="button" onClick={async () => { await instituteApi.deleteCategory(c.id); load(); }} className="rounded border border-red-200 px-2 py-1 text-xs text-red-600">Delete</button>
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <EditModal
          title="Edit Category"
          fields={[{ key: 'name', label: 'Category Name', value: editing.name }]}
          onClose={() => setEditing(null)}
          onSave={async (vals) => { await instituteApi.updateCategory(editing.id, vals); load(); }}
        />
      )}
    </div>
  );
}

export function SubjectsView({ onUnauthorized }: ViewProps) {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ courseId: '', title: '' });
  const load = useCallback(() => {
    Promise.all([instituteApi.listSubjects(), instituteApi.listCourses()]).then(([s, c]) => { setSubjects(s); setCourses(c); if (c[0] && !form.courseId) setForm((f) => ({ ...f, courseId: c[0].id })); }).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized, form.courseId]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.createSubject(form); setForm((f) => ({ ...f, title: '' })); load(); }} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <select required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm">
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <input required placeholder="Subject Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Add Subject</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {subjects.map((s) => (
          <div key={s.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0">
            <span>{s.title} <span className="text-xs text-slate-400">• {s.course?.title}</span></span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(s)} className="rounded border border-slate-200 px-2 py-1 text-xs">Edit</button>
              <button type="button" onClick={async () => { await instituteApi.deleteSubject(s.id); load(); }} className="rounded border border-red-200 px-2 py-1 text-xs text-red-600">Delete</button>
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <EditModal
          title="Edit Subject"
          fields={[{ key: 'title', label: 'Subject Title', value: editing.title }]}
          onClose={() => setEditing(null)}
          onSave={async (vals) => { await instituteApi.updateSubject(editing.id, vals); load(); }}
        />
      )}
    </div>
  );
}

export function ChaptersView({ onUnauthorized }: ViewProps) {
  const [chapters, setChapters] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ subjectId: '', title: '' });
  const load = useCallback(() => {
    Promise.all([instituteApi.listChapters(), instituteApi.listSubjects()]).then(([ch, s]) => { setChapters(ch); setSubjects(s); if (s[0] && !form.subjectId) setForm((f) => ({ ...f, subjectId: s[0].id })); }).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized, form.subjectId]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.createChapter(form); setForm((f) => ({ ...f, title: '' })); load(); }} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <select required value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm">
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <input required placeholder="Chapter Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Add Chapter</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {chapters.map((c) => (
          <div key={c.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0">
            <span>{c.title} <span className="text-xs text-slate-400">• {c.subject?.title}</span></span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(c)} className="rounded border border-slate-200 px-2 py-1 text-xs">Edit</button>
              <button type="button" onClick={async () => { await instituteApi.deleteChapter(c.id); load(); }} className="rounded border border-red-200 px-2 py-1 text-xs text-red-600">Delete</button>
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <EditModal
          title="Edit Chapter"
          fields={[{ key: 'title', label: 'Chapter Title', value: editing.title }]}
          onClose={() => setEditing(null)}
          onSave={async (vals) => { await instituteApi.updateChapter(editing.id, vals); load(); }}
        />
      )}
    </div>
  );
}

export function VideosView({ onUnauthorized }: ViewProps) {
  const [videos, setVideos] = useState<any[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [activeVideo, setActiveVideo] = useState<any>(null);
  const [form, setForm] = useState({ chapterId: '', title: '', bunnyVideoId: '', bunnyLibraryId: 'lib-1', durationSeconds: 1800 });
  const load = useCallback(() => {
    Promise.all([instituteApi.listVideos(), instituteApi.listChapters()]).then(([v, ch]) => { setVideos(v); setChapters(ch); if (ch[0] && !form.chapterId) setForm((f) => ({ ...f, chapterId: ch[0].id })); }).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized, form.chapterId]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.createVideo(form); setForm((f) => ({ ...f, title: '', bunnyVideoId: '' })); load(); }} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <select required value={form.chapterId} onChange={(e) => setForm({ ...form, chapterId: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm">
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <input required placeholder="Lecture Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input required placeholder="Bunny Video ID" value={form.bunnyVideoId} onChange={(e) => setForm({ ...form, bunnyVideoId: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Add Video Lecture</button>
      </form>

      {activeVideo && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#0F172A]">{activeVideo.lesson?.title}</h4>
            <button type="button" onClick={() => setActiveVideo(null)} className="text-xs text-slate-500 hover:text-slate-800">Close Player</button>
          </div>
          {activeVideo.playbackUrl ? (
            <video key={activeVideo.id} src={activeVideo.playbackUrl} controls autoPlay playsInline className="aspect-video w-full max-w-2xl rounded-xl bg-slate-950" />
          ) : (
            <p className="text-xs text-slate-500">No playback URL available for this video ({activeVideo.bunnyVideoId}).</p>
          )}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {videos.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2.5 text-sm last:border-0">
            <div>
              <span className="font-medium text-[#0F172A]">{v.lesson?.title}</span>
              <p className="text-xs text-slate-500">
                {v.bunnyVideoId} • {v.durationSeconds}s • {v.status}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {v.playbackUrl && (
                <button
                  type="button"
                  onClick={() => setActiveVideo(v)}
                  className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Watch Video
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  await instituteApi.deleteVideo(v.id);
                  if (activeVideo?.id === v.id) setActiveVideo(null);
                  load();
                }}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LiveClassesView({ onUnauthorized }: ViewProps) {
  const [classes, setClasses] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [studioClass, setStudioClass] = useState<any>(null);
  const [form, setForm] = useState({ courseId: '', title: '', provider: 'LIVEKIT', scheduledAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16), durationMinutes: 60 });
  const load = useCallback(() => {
    Promise.all([instituteApi.listLiveClasses(), instituteApi.listCourses()]).then(([l, c]) => { setClasses(l); setCourses(c); if (c[0] && !form.courseId) setForm((f) => ({ ...f, courseId: c[0].id })); }).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [onUnauthorized, form.courseId]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.scheduleLiveClass({ ...form, scheduledAt: new Date(form.scheduledAt).toISOString() }); setForm((f) => ({ ...f, title: '' })); load(); }} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <select required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm">
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <input required placeholder="Session Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Schedule Live Class</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {classes.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-3 text-sm last:border-0">
            <div>
              <span className="font-medium">{l.title} ({l.provider})</span>
              <p className="text-xs text-slate-500">
                {new Date(l.scheduledAt).toLocaleString('en-IN')} • {l.recordingVideoId ? 'Recording Published' : l.status}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStudioClass(l)}
                className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Open Studio &amp; Record
              </button>
              <button
                type="button"
                onClick={async () => {
                  await instituteApi.deleteLiveClass(l.id);
                  load();
                }}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
      {studioClass && (
        <LiveRecorderStudio
          liveClass={studioClass}
          onClose={() => setStudioClass(null)}
          onPublished={load}
        />
      )}
    </div>
  );
}

export function StudyMaterialsView({ onUnauthorized, materialType, heading }: ViewProps & { materialType: 'PDF_NOTES' | 'EBOOK'; heading: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ title: '', s3Key: '' });
  const load = useCallback(() => {
    instituteApi.listStudyMaterials(materialType).then(setItems).catch((e: Error) => e.message === 'UNAUTHORIZED' && onUnauthorized());
  }, [materialType, onUnauthorized]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <form onSubmit={async (e) => { e.preventDefault(); await instituteApi.createStudyMaterial({ ...form, materialType }); setForm({ title: '', s3Key: '' }); load(); }} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <input required placeholder={`${heading} Title`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
        <input required placeholder="S3 Key (e.g. notes/goc.pdf)" value={form.s3Key} onChange={(e) => setForm({ ...form, s3Key: e.target.value })} className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-[#2563EB] px-4 text-xs font-semibold text-white">Upload {heading}</button>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {items.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2.5 text-sm last:border-0">
            <div>
              <span className="font-medium">{m.title}</span>
              <p className="text-xs text-slate-500">{m.s3Key}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(m)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium">Edit</button>
              <button type="button" onClick={async () => { await instituteApi.deleteStudyMaterial(m.id); load(); }} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <EditModal
          title={`Edit ${heading}`}
          fields={[
            { key: 'title', label: 'Title', value: editing.title },
            { key: 's3Key', label: 'S3 Key', value: editing.s3Key },
          ]}
          onClose={() => setEditing(null)}
          onSave={async (vals) => { await instituteApi.updateStudyMaterial(editing.id, vals); load(); }}
        />
      )}
    </div>
  );
}

