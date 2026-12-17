'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  Film,
  FolderTree,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Tag,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  BrandingView,
  CouponsView,
  NotificationsView,
  PaymentsView,
  QuestionsView,
  ReportsView,
  TestsView,
} from '@/components/institute-admin/AssessmentsAndCommerce';
import {
  CategoriesView,
  ChaptersView,
  CoursesView,
  LiveClassesView,
  StudyMaterialsView,
  SubjectsView,
  VideosView,
} from '@/components/institute-admin/CurriculumAndMedia';
import {
  InstituteOverview,
  StudentsView,
  TeachersView,
} from '@/components/institute-admin/OverviewAndPeople';
import { getInstituteToken, instituteApi, setInstituteToken } from '@/lib/institute-admin-api';

type ModuleId =
  | 'overview'
  | 'students'
  | 'teachers'
  | 'courses'
  | 'categories'
  | 'subjects'
  | 'chapters'
  | 'videos'
  | 'live-classes'
  | 'tests'
  | 'questions'
  | 'pdf-notes'
  | 'ebooks'
  | 'payments'
  | 'coupons'
  | 'notifications'
  | 'reports'
  | 'branding';

const NAV_ITEMS: Array<{ id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'teachers', label: 'Teachers', icon: Users },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'subjects', label: 'Subjects', icon: Layers },
  { id: 'chapters', label: 'Chapters', icon: BookMarked },
  { id: 'videos', label: 'Video Lectures', icon: Film },
  { id: 'live-classes', label: 'Live Classes', icon: Video },
  { id: 'tests', label: 'Test Series', icon: ClipboardList },
  { id: 'questions', label: 'Question Bank', icon: HelpCircle },
  { id: 'pdf-notes', label: 'PDF Notes', icon: FileText },
  { id: 'ebooks', label: 'E-books', icon: BookOpen },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'branding', label: 'Branding Settings', icon: Palette },
];

export default function InstituteAdminPage() {
  const router = useRouter();
  const [active, setActive] = useState<ModuleId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [instituteName, setInstituteName] = useState('Institute Portal');

  const handleUnauthorized = useCallback(() => {
    setInstituteToken(null);
    router.replace('/institute-admin/login');
  }, [router]);

  useEffect(() => {
    if (!getInstituteToken()) {
      router.replace('/institute-admin/login');
      return;
    }
    instituteApi
      .getOverview()
      .then((res) => {
        if (res.institute?.name) setInstituteName(res.institute.name);
        setReady(true);
      })
      .catch(() => handleUnauthorized());
  }, [router, handleUnauthorized]);

  async function handleLogout() {
    await instituteApi.logout().catch(() => undefined);
    setInstituteToken(null);
    router.push('/institute-admin/login');
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        Loading Institute Dashboard...
      </div>
    );
  }

  const activeItem = NAV_ITEMS.find((n) => n.id === active)!;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0F172A]">{instituteName}</p>
              <p className="text-[11px] text-slate-500">Institute Admin</p>
            </div>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === active;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActive(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 lg:hidden"
            >
              <Menu className="h-5 w-5 text-[#0F172A]" />
            </button>
            <h1 className="text-base font-bold text-[#0F172A] sm:text-lg">{activeItem.label}</h1>
          </div>
          <span className="text-xs text-slate-500">{instituteName}</span>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {active === 'overview' && <InstituteOverview onUnauthorized={handleUnauthorized} />}
          {active === 'students' && <StudentsView onUnauthorized={handleUnauthorized} />}
          {active === 'teachers' && <TeachersView onUnauthorized={handleUnauthorized} />}
          {active === 'courses' && <CoursesView onUnauthorized={handleUnauthorized} />}
          {active === 'categories' && <CategoriesView onUnauthorized={handleUnauthorized} />}
          {active === 'subjects' && <SubjectsView onUnauthorized={handleUnauthorized} />}
          {active === 'chapters' && <ChaptersView onUnauthorized={handleUnauthorized} />}
          {active === 'videos' && <VideosView onUnauthorized={handleUnauthorized} />}
          {active === 'live-classes' && <LiveClassesView onUnauthorized={handleUnauthorized} />}
          {active === 'tests' && <TestsView onUnauthorized={handleUnauthorized} />}
          {active === 'questions' && <QuestionsView onUnauthorized={handleUnauthorized} />}
          {active === 'pdf-notes' && <StudyMaterialsView onUnauthorized={handleUnauthorized} materialType="PDF_NOTES" heading="PDF Notes" />}
          {active === 'ebooks' && <StudyMaterialsView onUnauthorized={handleUnauthorized} materialType="EBOOK" heading="E-book" />}
          {active === 'payments' && <PaymentsView onUnauthorized={handleUnauthorized} />}
          {active === 'coupons' && <CouponsView onUnauthorized={handleUnauthorized} />}
          {active === 'notifications' && <NotificationsView onUnauthorized={handleUnauthorized} />}
          {active === 'reports' && <ReportsView onUnauthorized={handleUnauthorized} />}
          {active === 'branding' && <BrandingView onUnauthorized={handleUnauthorized} />}
        </main>
      </div>
    </div>
  );
}

