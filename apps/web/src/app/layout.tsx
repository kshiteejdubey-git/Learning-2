import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LMS SaaS Platform',
  description: 'Multi-Tenant LMS SaaS & White-Label Learning Platform',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

