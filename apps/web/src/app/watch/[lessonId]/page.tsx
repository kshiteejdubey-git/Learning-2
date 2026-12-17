'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Play } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function VideoPlayerPage() {
  const params = useParams<{ lessonId: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi
      .watchLesson(params.lessonId)
      .then((res) => {
        setData(res);
        setCompleted(Boolean(res.progress?.completed));
      })
      .catch(() => router.replace('/learning'));
  }, [params.lessonId, router]);

  async function markComplete() {
    await studentApi.updateProgress(params.lessonId, data?.lesson?.video?.durationSeconds ?? 600, true);
    setCompleted(true);
  }

  if (!data) {
    return (
      <StudentShell>
        <div className="h-72 animate-pulse rounded-xl bg-white" />
      </StudentShell>
    );
  }

  const lesson = data.lesson;
  const video = lesson.video;

  return (
    <StudentShell>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="aspect-video w-full overflow-hidden rounded-2xl bg-slate-900">
            {video?.playbackUrl ? (
              <video controls className="h-full w-full" src={video.playbackUrl} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-white">
                <Play className="h-12 w-12 text-blue-400" />
                <p className="mt-2 text-sm font-medium">{lesson.title}</p>
                <p className="text-xs text-slate-400">
                  Bunny Stream ID: {video?.bunnyVideoId ?? 'Pending upload'}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h1 className="text-lg font-bold text-[#0F172A]">{lesson.title}</h1>
              <p className="text-xs text-slate-500">
                {lesson.chapter?.subject?.course?.title} • {lesson.chapter?.title}
              </p>
            </div>
            <button
              type="button"
              onClick={markComplete}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
                completed ? 'bg-emerald-50 text-emerald-700' : 'text-white'
              }`}
              style={!completed ? { backgroundColor: 'var(--brand-primary, #2563EB)' } : undefined}
            >
              <CheckCircle2 className="h-4 w-4" />
              {completed ? 'Completed' : 'Mark as Completed'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-bold text-[#0F172A]">Chapter Lessons</h2>
          <div className="mt-3 space-y-2">
            {(lesson.chapter?.lessons ?? []).map((item: any) => (
              <Link
                key={item.id}
                href={`/watch/${item.id}`}
                className={`block rounded-lg px-3 py-2 text-xs font-medium ${
                  item.id === lesson.id ? 'bg-blue-50 text-[var(--brand-primary)]' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.title}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </StudentShell>
  );
}

