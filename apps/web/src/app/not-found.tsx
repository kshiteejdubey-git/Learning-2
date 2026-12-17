import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-[#0F172A]">
      <h1 className="text-3xl font-bold">404 — Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-500">
        The requested resource does not exist on this portal.
      </p>
      <Link
        href="/"
        className="mt-5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
      >
        Return Home
      </Link>
    </main>
  );
}

