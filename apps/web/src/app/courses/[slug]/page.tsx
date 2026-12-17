'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Lock, PlayCircle } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { formatInrFromPaise } from '@/lib/export-csv';
import { getActiveInstituteSlug, getStudentToken, studentApi } from '@/lib/student-api';

export default function CourseDetailsPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<any>(null);
  const [couponCode, setCouponCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    studentApi
      .getCourseDetails(params.slug, getActiveInstituteSlug())
      .then((res) => setCourse(res.course))
      .catch(() => undefined);
  }, [params.slug]);

  async function handleEnroll() {
    if (!getStudentToken()) {
      router.push('/login');
      return;
    }
    setEnrolling(true);
    setMessage(null);
    try {
      const res = await studentApi.enrollCourse(course.id, couponCode || undefined);
      setMessage(
        res.alreadyEnrolled
          ? 'You are already enrolled in this course!'
          : 'Enrolled successfully! Redirecting to My Learning...',
      );
      setTimeout(() => router.push('/learning'), 1000);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Enrollment failed');
    } finally {
      setEnrolling(false);
    }
  }

  if (!course) {
    return (
      <StudentShell>
        <div className="h-48 animate-pulse rounded-xl bg-white" />
      </StudentShell>
    );
  }

  return (
    <StudentShell>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <span className="rounded bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[var(--brand-primary)]">
              {course.category?.name ?? 'Course'}
            </span>
            <h1 className="mt-3 text-2xl font-bold text-[#0F172A]">{course.title}</h1>
            <p className="mt-2 text-sm text-slate-600">{course.description}</p>
            {course.teacher?.user?.fullName && (
              <p className="mt-3 text-xs font-medium text-slate-500">
                Instructor: {course.teacher.user.fullName}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#0F172A]">Course Curriculum</h2>
            <div className="mt-4 space-y-4">
              {(course.subjects ?? []).map((subj: any) => (
                <div key={subj.id} className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4">
                  <h3 className="text-sm font-bold text-[#0F172A]">{subj.title}</h3>
                  <div className="mt-2 space-y-2">
                    {(subj.chapters ?? []).map((ch: any) => (
                      <div key={ch.id} className="pl-2">
                        <p className="text-xs font-semibold text-slate-700">{ch.title}</p>
                        <ul className="mt-1 space-y-1">
                          {(ch.lessons ?? []).map((l: any) => (
                            <li key={l.id} className="flex items-center justify-between text-xs text-slate-600">
                              <span className="flex items-center gap-1.5">
                                {l.isFreePreview ? (
                                  <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                                )}
                                {l.title}
                              </span>
                              {l.isFreePreview && (
                                <Link href={`/watch/${l.id}`} className="font-semibold text-[var(--brand-primary)]">
                                  Free Preview
                                </Link>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs text-slate-500">Course Fee</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#0F172A]">
              {formatInrFromPaise(course.discountPriceInPaise ?? course.priceInPaise)}
            </span>
            {course.discountPriceInPaise && (
              <span className="text-sm text-slate-400 line-through">
                {formatInrFromPaise(course.priceInPaise)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">Validity: {course.validityDays} days</p>

          <div className="mt-4">
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Have a coupon? (e.g. NAUSHAD20)"
              className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs"
            />
          </div>

          {message && (
            <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <button
            type="button"
            disabled={enrolling}
            onClick={handleEnroll}
            className="mt-4 h-11 w-full rounded-xl text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
            style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
          >
            {enrolling ? 'Processing...' : 'Purchase & Enroll Now'}
          </button>
        </div>
      </div>
    </StudentShell>
  );
}

