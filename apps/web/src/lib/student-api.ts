const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
const TOKEN_KEY = 'lms_student_token';
const SLUG_KEY = 'lms_institute_slug';

export function getStudentToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export const STUDENT_AUTH_CHANGE_EVENT = 'lms-student-auth-change';

export function setStudentToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
  else window.sessionStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(STUDENT_AUTH_CHANGE_EVENT));
}

export function getActiveInstituteSlug(): string {
  if (typeof window === 'undefined') return 'naushad-chemistry';
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('institute');
  if (fromQuery) {
    window.sessionStorage.setItem(SLUG_KEY, fromQuery);
    return fromQuery;
  }
  return window.sessionStorage.getItem(SLUG_KEY) ?? 'naushad-chemistry';
}

async function throwApiError(res: Response, token: string | null, fallback?: string): Promise<never> {
  if (res.status === 401) {
    if (token) setStudentToken(null);
    throw new Error('UNAUTHORIZED');
  }
  const body = await res.json().catch(() => ({}));
  const msg = Array.isArray(body.message)
    ? body.message.join(', ')
    : body.message ?? fallback ?? `Request failed (${res.status})`;
  throw new Error(msg);
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStudentToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    await throwApiError(res, token);
  }

  return (await res.json()) as T;
}

export const studentApi = {
  getPublicCatalog: (slug?: string, search?: string, category?: string) => {
    const sp = new URLSearchParams();
    if (slug) sp.set('slug', slug);
    if (search) sp.set('search', search);
    if (category) sp.set('category', category);
    const qs = sp.toString();
    return req<any>(`/student/public/catalog${qs ? `?${qs}` : ''}`);
  },
  getCourseDetails: (courseSlug: string, instituteSlug?: string) =>
    req<any>(
      `/student/public/courses/${encodeURIComponent(courseSlug)}${
        instituteSlug ? `?instituteSlug=${encodeURIComponent(instituteSlug)}` : ''
      }`,
    ),
  loginEmail: (email: string, password: string, instituteSlug: string) =>
    req<{ accessToken: string; user: any }>('/auth/login/email', {
      method: 'POST',
      body: JSON.stringify({ email, password, instituteSlug }),
    }),
  requestOtp: (phone: string, instituteSlug: string) =>
    req<{ message: string; expiresInSeconds: number }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone, instituteSlug }),
    }),
  verifyOtp: (phone: string, otp: string, instituteSlug: string) =>
    req<{ accessToken: string; user: any }>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, otp, instituteSlug }),
    }),
  register: (payload: Record<string, unknown>) =>
    req<{ accessToken: string; user: any }>('/student/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => req<{ message: string }>('/auth/logout', { method: 'POST' }),
  logoutAll: () => req<{ revokedSessions: number }>('/auth/logout-all', { method: 'POST' }),
  enrollCourse: (courseId: string, couponCode?: string) =>
    req<any>(`/student/courses/${courseId}/enroll`, {
      method: 'POST',
      body: JSON.stringify({ couponCode }),
    }),
  getMyLearning: () => req<any>('/student/my-learning'),
  watchLesson: (lessonId: string) => req<any>(`/student/lessons/${lessonId}/watch`),
  updateProgress: (lessonId: string, watchedSeconds: number, completed: boolean) =>
    req<any>(`/student/lessons/${lessonId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ watchedSeconds, completed }),
    }),
  getLiveClasses: () => req<any[]>('/student/live-classes'),
  joinLiveClass: (liveClassId: string) =>
    req<any>(`/exams-live/student/live-classes/${liveClassId}/join`, { method: 'POST' }),
  listTests: () => req<any[]>('/student/tests'),
  getTestDetails: (testId: string) => req<any>(`/student/tests/${testId}`),
  startTest: (testId: string) => req<any>(`/exams-live/student/tests/${testId}/start`, { method: 'POST' }),
  submitTest: (testId: string, answers: Record<string, string[]>, autoSubmitted = false) =>
    req<any>(`/exams-live/student/tests/${testId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers, autoSubmitted }),
    }),
  getTestResults: (testId: string) => req<any[]>(`/student/tests/${testId}/results`),
  getTestAnalytics: (testId: string) => req<any>(`/exams-live/tests/${testId}/analytics`),
  getStudyMaterials: (type?: string) =>
    req<any[]>(`/student/study-materials${type ? `?type=${type}` : ''}`),
  getStudyMaterialBytes: async (materialId: string): Promise<Uint8Array> => {
    const token = getStudentToken();
    const res = await fetch(`${API_BASE}/student/study-materials/${encodeURIComponent(materialId)}/stream`, {
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      await throwApiError(res, token, `Failed to load protected PDF (${res.status})`);
    }
    const buffer = await res.arrayBuffer();
    return new Uint8Array(buffer);
  },
  getPayments: () => req<any[]>('/student/payments'),
  getProfile: () => req<any>('/student/profile'),
  updateProfile: (payload: Record<string, unknown>) =>
    req<any>('/student/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
};

