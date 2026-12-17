'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import { formatInrFromPaise } from '@/lib/export-csv';
import { getActiveInstituteSlug, studentApi } from '@/lib/student-api';

export default function CoursesCatalogPage() {
  const [catalog, setCatalog] = useState<any>({ categories: [], courses: [] });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    studentApi
      .getPublicCatalog(getActiveInstituteSlug(), search, category)
      .then(setCatalog)
      .catch(() => undefined);
  }, [search, category]);

  return (
    <StudentShell>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Courses</h1>
          <p className="text-xs text-slate-500">Browse all published courses from your institute</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses..."
              className="h-9 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All Categories</option>
            {(catalog.categories ?? []).map((cat: any) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(catalog.courses ?? []).map((c: any) => (
          <Link
            key={c.id}
            href={`/courses/${c.slug}`}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300"
          >
            <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)]">
              {c.category?.name ?? 'Program'}
            </span>
            <h2 className="mt-2 text-base font-bold text-[#0F172A]">{c.title}</h2>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{c.description}</p>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-base font-bold text-[var(--brand-primary)]">
                {formatInrFromPaise(c.discountPriceInPaise ?? c.priceInPaise)}
              </span>
              <span className="text-xs text-slate-500">{c._count?.subjects ?? 0} subjects</span>
            </div>
          </Link>
        ))}
      </div>
    </StudentShell>
  );
}

