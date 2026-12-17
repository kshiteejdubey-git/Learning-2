export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DashboardOverview {
  metrics: {
    totalInstitutes: number;
    activeInstitutes: number;
    suspendedInstitutes: number;
    totalStudents: number;
    monthlyRevenuePaise: number;
    annualRevenuePaise: number;
    activeSubscriptions: number;
    storageUsageBytes: number;
  };
  planDistribution: Record<string, number>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    institute?: { name: string; slug: string } | null;
    actor?: { fullName: string; email: string | null } | null;
  }>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
const TOKEN_KEY = 'lms_super_admin_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    window.sessionStorage.removeItem(TOKEN_KEY);
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('UNAUTHORIZED');
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg = Array.isArray(errBody.message)
      ? errBody.message.join(', ')
      : errBody.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return (await res.json()) as T;
}

export function buildQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export const superAdminApi = {
  login: (email: string, password: string) =>
    apiRequest<{ accessToken: string; user: { id: string; fullName: string; email: string; role: string } }>(
      '/auth/login/email',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    ),
  logout: () => apiRequest<{ message: string }>('/auth/logout', { method: 'POST' }),
  getDashboard: () => apiRequest<DashboardOverview>('/super-admin/dashboard'),

  // Institutes
  listInstitutes: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/institutes${buildQuery(q)}`),
  createInstitute: (payload: Record<string, unknown>) =>
    apiRequest<any>('/super-admin/institutes', { method: 'POST', body: JSON.stringify(payload) }),
  updateInstituteStatus: (id: string, status: string) =>
    apiRequest<any>(`/super-admin/institutes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Plans & Subscriptions
  listPlans: () => apiRequest<any[]>('/super-admin/plans'),
  upsertPlan: (payload: Record<string, unknown>) =>
    apiRequest<any>('/super-admin/plans', { method: 'PUT', body: JSON.stringify(payload) }),
  listSubscriptions: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/subscriptions${buildQuery(q)}`),
  updateSubscriptionStatus: (id: string, status: string) =>
    apiRequest<any>(`/super-admin/subscriptions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Revenue, Storage, Video
  getRevenue: () => apiRequest<any>('/super-admin/revenue'),
  getStorage: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/storage${buildQuery(q)}`),
  getVideos: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/videos${buildQuery(q)}`),

  // White Label & Domains
  listWhiteLabel: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/white-label${buildQuery(q)}`),
  toggleWhiteLabel: (id: string, isPublished: boolean) =>
    apiRequest<any>(`/super-admin/white-label/${id}/publish`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublished }),
    }),
  listDomains: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/domains${buildQuery(q)}`),
  updateDomainStatus: (id: string, sslStatus: string) =>
    apiRequest<any>(`/super-admin/domains/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ sslStatus }),
    }),

  // Support Tickets & Notifications
  listTickets: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/tickets${buildQuery(q)}`),
  updateTicket: (id: string, payload: Record<string, unknown>) =>
    apiRequest<any>(`/super-admin/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listNotifications: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/notifications${buildQuery(q)}`),
  broadcastNotification: (title: string, body: string) =>
    apiRequest<{ sentCount: number }>('/super-admin/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify({ title, body }),
    }),

  // Admin Users, Audit Logs, Settings
  listAdmins: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/admins${buildQuery(q)}`),
  toggleUserSuspension: (userId: string, suspended: boolean) =>
    apiRequest<any>(`/auth/users/${userId}/suspension`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended }),
    }),
  listAuditLogs: (q: Record<string, string | number | undefined>) =>
    apiRequest<PaginatedResponse<any>>(`/super-admin/audit-logs${buildQuery(q)}`),
  getSettings: () => apiRequest<any>('/super-admin/settings'),
  updateSettings: (payload: Record<string, unknown>) =>
    apiRequest<any>('/super-admin/settings', { method: 'PATCH', body: JSON.stringify(payload) }),
};

