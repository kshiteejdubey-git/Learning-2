import { NextRequest, NextResponse } from 'next/server';
import { extractSubdomain } from '@lms/shared';

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/health).*)'],
};

export function middleware(request: NextRequest) {
  const host = request.headers.get('host') ?? '';
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'localhost:3000';
  const subdomain = extractSubdomain(host, rootDomain);

  const requestHeaders = new Headers(request.headers);

  if (subdomain) {
    requestHeaders.set('x-tenant-slug', subdomain);
  } else if (host && host !== rootDomain && host !== `www.${rootDomain}`) {
    // Custom white-label domain (e.g., classes.naushadchemistry.com)
    requestHeaders.set('x-custom-domain', host.split(':')[0].toLowerCase());
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

