'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import {
  getActiveInstituteSlug,
  getStudentToken,
  setStudentToken,
  STUDENT_AUTH_CHANGE_EVENT,
  studentApi,
} from '@/lib/student-api';

interface BrandingState {
  name: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string | null;
}

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/courses', label: 'Courses' },
  { href: '/learning', label: 'My Learning' },
  { href: '/my-courses', label: 'My Courses' },
  { href: '/live-classes', label: 'Live Classes' },
  { href: '/tests', label: 'Test Series' },
  { href: '/study-materials', label: 'Study Materials' },
  { href: '/ebooks', label: 'E-books' },
  { href: '/payments', label: 'Payments' },
  { href: '/profile', label: 'Profile' },
];

export function StudentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [branding, setBranding] = useState<BrandingState>({
    name: 'LMS Learning Portal',
    primaryColor: '#2563EB',
    secondaryColor: '#1E40AF',
  });

  useEffect(() => {
    const syncAuth = () => setIsLoggedIn(Boolean(getStudentToken()));
    syncAuth();
    window.addEventListener(STUDENT_AUTH_CHANGE_EVENT, syncAuth);
    window.addEventListener('storage', syncAuth);
    const slug = getActiveInstituteSlug();
    studentApi
      .getPublicCatalog(slug)
      .then((res) => {
        if (res.institute) {
          const wl = res.institute.whiteLabelSetting;
          setBranding({
            name: wl?.appName ?? res.institute.name,
            primaryColor: wl?.primaryColor ?? '#2563EB',
            secondaryColor: wl?.secondaryColor ?? '#1E40AF',
            logoUrl: wl?.logoUrl,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      window.removeEventListener(STUDENT_AUTH_CHANGE_EVENT, syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, [pathname]);

  // Enforce single-device session on web: kick out if session was revoked on another device
  useEffect(() => {
    if (!getStudentToken()) return;

    let active = true;
    const verifyActiveSession = () => {
      if (!active || !getStudentToken()) return;
      studentApi.getProfile().catch((err) => {
        if (!active) return;
        if (err instanceof Error && err.message === 'UNAUTHORIZED') {
          setStudentToken(null);
          setIsLoggedIn(false);
          router.replace('/login?reason=session_replaced');
        }
      });
    };

    const handleVisibility = () => {
      if (!document.hidden) verifyActiveSession();
    };

    window.addEventListener('focus', verifyActiveSession);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(verifyActiveSession, 5000);

    return () => {
      active = false;
      window.removeEventListener('focus', verifyActiveSession);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, [pathname, router]);

  async function handleLogout() {
    await studentApi.logout().catch(() => undefined);
    setStudentToken(null);
    setIsLoggedIn(false);
    router.push('/login');
  }

  return (
    <div
      className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]"
      style={
        {
          '--brand-primary': branding.primaryColor,
          '--brand-secondary': branding.secondaryColor,
        } as React.CSSProperties
      }
    >
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: branding.primaryColor }}
            >
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-[#0F172A]">
              {branding.name}
            </span>
          </Link>

          <nav className="hidden items-center gap-4 lg:flex">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`text-xs font-medium transition ${
                  pathname === l.href
                    ? 'font-semibold text-[var(--brand-primary)]'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={handleLogout}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/login"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: branding.primaryColor }}
                >
                  Register
                </Link>
              </div>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-lg border border-slate-200 p-1.5 lg:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {l.label}
                </Link>
              ))}
              {!isLoggedIn ? (
                <>
                  <Link href="/login" onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-1.5 text-xs font-medium text-[#2563EB]">Login</Link>
                  <Link href="/register" onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-1.5 text-xs font-medium text-[#2563EB]">Register</Link>
                </>
              ) : (
                <button type="button" onClick={handleLogout} className="rounded-lg px-2 py-1.5 text-left text-xs font-medium text-red-600">Logout</button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: branding.primaryColor }}
              >
                <GraduationCap className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-[#0F172A]">{branding.name}</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Structured video lectures, live interactive classes, test series, and curated study
              materials designed for top exam results.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Explore</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li><Link href="/courses" className="hover:text-[#0F172A]">All Courses</Link></li>
              <li><Link href="/live-classes" className="hover:text-[#0F172A]">Live Classes</Link></li>
              <li><Link href="/tests" className="hover:text-[#0F172A]">Test Series</Link></li>
              <li><Link href="/study-materials" className="hover:text-[#0F172A]">Study Materials</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Student Zone</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li><Link href="/learning" className="hover:text-[#0F172A]">My Learning</Link></li>
              <li><Link href="/my-courses" className="hover:text-[#0F172A]">My Courses</Link></li>
              <li><Link href="/ebooks" className="hover:text-[#0F172A]">E-books Library</Link></li>
              <li><Link href="/payments" className="hover:text-[#0F172A]">Payment History</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Get Started</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              {!isLoggedIn && (
                <>
                  <li><Link href="/login" className="hover:text-[#0F172A]">Student Login</Link></li>
                  <li><Link href="/register" className="hover:text-[#0F172A]">New Registration</Link></li>
                </>
              )}
              <li><Link href="/profile" className="hover:text-[#0F172A]">Profile &amp; Settings</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-[#F8FAFC]">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6">
            <span>© {new Date().getFullYear()} {branding.name}. All rights reserved.</span>
            <span>Powered by LMS SaaS Platform</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

