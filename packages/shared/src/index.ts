import { ApiResponse } from '@lms/types';

export function buildApiResponse<T>(
  data: T,
  message?: string,
  requestId?: string,
): ApiResponse<T> {
  return {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
    requestId,
  };
}

export function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function extractSubdomain(host: string, rootDomain: string): string | null {
  const cleanHost = host.split(':')[0].toLowerCase();
  const cleanRoot = rootDomain.split(':')[0].toLowerCase();

  if (cleanHost === cleanRoot || cleanHost === `www.${cleanRoot}`) {
    return null;
  }

  if (cleanHost.endsWith(`.${cleanRoot}`)) {
    return cleanHost.slice(0, -(cleanRoot.length + 1));
  }

  return null;
}

