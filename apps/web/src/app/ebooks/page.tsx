'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Eye, Lock } from 'lucide-react';
import { ProtectedPdfViewer } from '@/components/student/ProtectedPdfViewer';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function EbooksPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [activeMaterial, setActiveMaterial] = useState<any>(null);
  const [watermarkText, setWatermarkText] = useState('Protected Portal View');

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi.getStudyMaterials('EBOOK').then(setItems).catch(() => router.replace('/login'));
    studentApi
      .getProfile()
      .then((res) => {
        const user = res?.student?.user;
        if (user) {
          setWatermarkText(`${user.fullName} • ${user.email ?? user.phone ?? user.id}`);
        }
      })
      .catch(() => undefined);
  }, [router]);

  return (
    <StudentShell>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-[#0F172A]">E-books</h1>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <Lock className="h-3.5 w-3.5" />
          In-Site Protected Viewing Only
        </span>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">No E-books published yet.</p>
        ) : (
          items.map((m) => (
            <div key={m.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
              <div>
                <BookOpen className="h-6 w-6 text-[var(--brand-primary)]" />
                <h2 className="mt-3 font-bold text-[#0F172A]">{m.title}</h2>
                <p className="mt-1 text-xs text-slate-500">{m.course?.title ?? 'Institute Library'}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveMaterial(m)}
                className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
              >
                <Eye className="h-3.5 w-3.5" />
                Read E-book
              </button>
            </div>
          ))
        )}
      </div>

      {activeMaterial && (
        <ProtectedPdfViewer
          materialId={activeMaterial.id}
          title={activeMaterial.title}
          watermarkEnabled={Boolean(activeMaterial.watermarkEnabled)}
          watermarkText={watermarkText}
          onClose={() => setActiveMaterial(null)}
          onUnauthorized={() => router.replace('/login')}
        />
      )}
    </StudentShell>
  );
}

