'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, FileText, Lock } from 'lucide-react';
import { ProtectedPdfViewer } from '@/components/student/ProtectedPdfViewer';
import { StudentShell } from '@/components/student/StudentShell';
import { getStudentToken, studentApi } from '@/lib/student-api';

export default function StudyMaterialsPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [activeMaterial, setActiveMaterial] = useState<any>(null);
  const [watermarkText, setWatermarkText] = useState('Protected Portal View');

  useEffect(() => {
    if (!getStudentToken()) {
      router.replace('/login');
      return;
    }
    studentApi.getStudyMaterials('PDF_NOTES').then(setItems).catch(() => router.replace('/login'));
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
        <h1 className="text-2xl font-bold text-[#0F172A]">Study Materials &amp; PDF Notes</h1>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <Lock className="h-3.5 w-3.5" />
          In-Site Protected Viewing Only
        </span>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {items.map((m) => (
          <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-[var(--brand-primary)]" />
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">{m.title}</h2>
                <p className="text-xs text-slate-500">
                  {m.course?.title ?? 'General'} • {m.watermarkEnabled ? 'Watermarked PDF' : 'PDF'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveMaterial(m)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              <Eye className="h-3.5 w-3.5" />
              View PDF
            </button>
          </div>
        ))}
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

