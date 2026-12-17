import { headers } from 'next/headers';

export interface ResolvedWebBranding {
  slug: string;
  name: string;
  planType: 'SAAS' | 'WHITE_LABEL';
  whiteLabelSetting?: {
    appName: string;
    primaryColor: string;
    secondaryColor: string;
    logoUrl?: string | null;
    faviconUrl?: string | null;
  } | null;
}

export async function getCurrentTenantBranding(): Promise<ResolvedWebBranding | null> {
  const headerList = await headers();
  const slug = headerList.get('x-tenant-slug');
  const customDomain = headerList.get('x-custom-domain');

  if (!slug && !customDomain) {
    return null;
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
  const query = slug ? `?slug=${encodeURIComponent(slug)}` : '';

  try {
    const res = await fetch(`${apiUrl}/tenancy/public/resolve${query}`, {
      headers: customDomain ? { host: customDomain } : undefined,
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return (await res.json()) as ResolvedWebBranding;
  } catch {
    return null;
  }
}

