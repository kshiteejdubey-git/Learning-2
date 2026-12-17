'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  PlayCircle,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { formatInrFromPaise } from '@/lib/export-csv';
import { getActiveInstituteSlug, getStudentToken, studentApi } from '@/lib/student-api';

const HIGHLIGHTS = [
  {
    title: 'HD Recorded Lectures',
    desc: 'Concept-first video lessons with adaptive streaming and chapter-wise progress tracking.',
    icon: PlayCircle,
  },
  {
    title: 'Live Interactive Classes',
    desc: 'Real-time doubt solving sessions with instant recordings published to your course.',
    icon: Video,
  },
  {
    title: 'Smart Test Series',
    desc: 'Timed mock tests with negative marking, instant scorecards, and percentile ranking.',
    icon: ClipboardCheck,
  },
  {
    title: 'PDF Notes & E-books',
    desc: 'Downloadable handwritten notes, DPPs, and curated e-books for quick revision.',
    icon: FileText,
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Choose Your Target Batch',
    desc: 'Browse structured courses curated by experienced faculty for JEE, NEET, and Board exams.',
  },
  {
    step: '02',
    title: 'Learn Live & On-Demand',
    desc: 'Attend live classes, revise with HD recorded lectures, and download chapter PDF notes.',
  },
  {
    step: '03',
    title: 'Practice & Track Rank',
    desc: 'Attempt topic-wise test series, analyze accuracy, and climb the institute leaderboard.',
  },
];

export default function StudentHomePage() {
  const [catalog, setCatalog] = useState<any>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(Boolean(getStudentToken()));
    studentApi
      .getPublicCatalog(getActiveInstituteSlug())
      .then(setCatalog)
      .catch(() => setCatalog({ institute: null, courses: [] }));
  }, []);

  const instName =
    catalog?.institute?.whiteLabelSetting?.appName ??
    catalog?.institute?.name ??
    'Naushad Chemistry Classes';

  return (
    <StudentShell>
      {/* 1. Hero Banner Section */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
              <Sparkles className="h-3.5 w-3.5" />
              Official Learning Portal
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl sm:leading-tight">
              Master Your Exams with{' '}
              <span style={{ color: 'var(--brand-primary, #2563EB)' }}>{instName}</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Learn from structured video lectures, live interactive classes, exam-grade test
              series, and handwritten PDF notes — all in one unified learning experience.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
              >
                Explore Courses
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!isLoggedIn && (
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-[#0F172A] hover:bg-slate-50"
                >
                  Create Free Account
                </Link>
              )}
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-slate-100 pt-6">
              <div>
                <p className="text-xl font-bold text-[#0F172A]">100%</p>
                <p className="text-xs text-slate-500">Concept Clarity</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[#0F172A]">Live + HD</p>
                <p className="text-xs text-slate-500">Video Lectures</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[#0F172A]">24/7</p>
                <p className="text-xs text-slate-500">Test &amp; Notes Access</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-[#F8FAFC] shadow-inner">
              <img
                src="/images/hero-banner.jpg"
                alt={`${instName} Learning Platform Banner`}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Platform Highlights */}
      <section className="mt-12">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#0F172A]">Everything You Need to Crack Top Ranks</h2>
          <p className="mt-1 text-sm text-slate-500">
            Built for focused preparation with zero distractions
          </p>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200"
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-[#0F172A]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Featured Courses */}
      <section className="mt-14">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Featured Courses</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Enroll in live &amp; recorded batches curated by {instName}
            </p>
          </div>
          <Link
            href="/courses"
            className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            View all courses →
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(catalog?.courses ?? []).length === 0 ? (
            <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Published courses will appear here once added in Institute Admin.
            </div>
          ) : (
            (catalog?.courses ?? []).slice(0, 6).map((course: any) => (
              <Link
                key={course.id}
                href={`/courses/${course.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                      {course.category?.name ?? 'Course'}
                    </span>
                    <BookOpen className="h-4 w-4 text-[var(--brand-primary)]" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#0F172A] group-hover:text-[var(--brand-primary)]">
                    {course.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {course.description ?? 'Complete batch with video lectures, notes, and tests.'}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-bold text-[var(--brand-primary)]">
                        {formatInrFromPaise(course.discountPriceInPaise ?? course.priceInPaise)}
                      </span>
                      {course.discountPriceInPaise && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatInrFromPaise(course.priceInPaise)}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#0F172A]">Enroll Now →</span>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* 4. 3-Step Learning Journey */}
      <section className="mt-14 rounded-3xl border border-slate-200 bg-white p-8 sm:p-10">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#0F172A]">How Your Learning Journey Works</h2>
          <p className="mt-1 text-sm text-slate-500">Start learning in under 2 minutes</p>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.step} className="rounded-2xl border border-slate-100 bg-[#F8FAFC] p-6">
              <span
                className="inline-block rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--brand-primary, #2563EB)' }}
              >
                STEP {s.step}
              </span>
              <h3 className="mt-3 text-base font-bold text-[#0F172A]">{s.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Bottom CTA Banner */}
      <section
        className="mt-14 rounded-3xl p-8 text-white shadow-sm sm:p-12"
        style={{
          background:
            'linear-gradient(135deg, var(--brand-primary, #2563EB) 0%, var(--brand-secondary, #1E40AF) 100%)',
        }}
      >
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/80">
              <Award className="h-4 w-4" />
              Start Your Preparation Today
            </div>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
              Ready to learn with {instName}?
            </h2>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-white/90">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Instant Course Access
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> Faculty Doubt Support
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/courses"
              className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#0F172A] shadow-sm hover:bg-slate-100"
            >
              Browse Courses
            </Link>
            {!isLoggedIn && (
              <Link
                href="/login"
                className="rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Student Login
              </Link>
            )}
          </div>
        </div>
      </section>
    </StudentShell>
  );
}
