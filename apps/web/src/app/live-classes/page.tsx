'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlayCircle, Video } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function LiveClassesPage() {
  const router = useRouter();
  const [classes, setClasses] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeJoin, setActiveJoin] = useState<any>(null);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi.getLiveClasses().then(setClasses).catch(() => router.replace('/login'));
  }, [router]);

  async function handleJoinOrWatch(id: string) {
    setError(null);
    try {
      const res = await studentApi.joinLiveClass(id);
      setActiveJoin(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join live class');
    }
  }

  return (
    <StudentShell>
      <h1 className="text-2xl font-bold text-[#0F172A]">Live Classes &amp; Recordings</h1>
      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {activeJoin && (
        <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
          <p className="font-bold">Attendance Recorded for: {activeJoin.title}</p>
          {activeJoin.recordingUrl && (
            <video controls className="mt-3 aspect-video w-full max-w-2xl rounded-xl bg-slate-950" src={activeJoin.recordingUrl} />
          )}
          <div className="mt-2 flex flex-wrap gap-3">
            {activeJoin.joinUrl && (
              <a href={activeJoin.joinUrl} target="_blank" rel="noreferrer" className="font-semibold underline">
                Open Live Room →
              </a>
            )}
            {activeJoin.recordingUrl && (
              <a href={activeJoin.recordingUrl} target="_blank" rel="noreferrer" className="font-semibold underline">
                Open Recording Stream →
              </a>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {classes.length === 0 ? (
          <p className="text-sm text-slate-500">No live classes scheduled yet.</p>
        ) : (
          classes.map((lc) => (
            <div key={lc.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5">
              <div>
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)]">
                  {lc.provider} • {lc.status}
                </span>
                <h2 className="mt-2 font-bold text-[#0F172A]">{lc.title}</h2>
                <p className="text-xs text-slate-500">
                  {lc.course?.title} • {new Date(lc.scheduledAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleJoinOrWatch(lc.id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
              >
                {lc.recordingVideoId ? <PlayCircle className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                {lc.recordingVideoId ? 'Watch Recording' : 'Join Class'}
              </button>
            </div>
          ))
        )}
      </div>
    </StudentShell>
  );
}
