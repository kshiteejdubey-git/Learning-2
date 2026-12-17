import { DEFAULT_BRANDING } from '../config/branding';

let accessToken: string | null = null;
let activeApiUrl = DEFAULT_BRANDING.apiUrl;

export function setMobileAuthToken(token: string | null): void {
  accessToken = token;
}

export function setMobileApiUrl(url: string): void {
  activeApiUrl = url;
}

async function mobileFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${activeApiUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const msg = Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return (await res.json()) as T;
}

export const mobileApi = {
  listPublicInstitutes: () => mobileFetch<Array<{ slug: string; name: string }>>('/tenancy/public/institutes'),
  resolveBranding: (slug: string) =>
    mobileFetch<{
      name: string;
      whiteLabelSetting?: { appName: string; primaryColor: string; secondaryColor: string } | null;
    }>(`/tenancy/public/resolve?slug=${encodeURIComponent(slug)}`),
  loginEmail: (email: string, password: string, instituteSlug: string) =>
    mobileFetch<{ accessToken: string; user: { id: string; fullName: string; email: string } }>(
      '/auth/login/email',
      {
        method: 'POST',
        body: JSON.stringify({ email, password, instituteSlug, deviceId: 'android-rn-app' }),
      },
    ),
  requestOtp: (phone: string, instituteSlug: string) =>
    mobileFetch<{ message: string }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone, instituteSlug }),
    }),
  verifyOtp: (phone: string, otp: string, instituteSlug: string) =>
    mobileFetch<{ accessToken: string; user: { id: string; fullName: string; email: string } }>(
      '/auth/otp/verify',
      {
        method: 'POST',
        body: JSON.stringify({ phone, otp, instituteSlug, deviceId: 'android-rn-app' }),
      },
    ),
  logout: () => mobileFetch<{ message: string }>('/auth/logout', { method: 'POST' }),
  logoutAll: () => mobileFetch<{ revokedSessions: number }>('/auth/logout-all', { method: 'POST' }),
  getMyLearning: () =>
    mobileFetch<{
      courses: Array<{
        enrollmentId: string;
        courseId: string;
        title: string;
        progressPct: number;
        totalLessons: number;
        completedLessons: number;
        firstLessonId: string | null;
      }>;
      notifications: Array<{ id: string; title: string; body: string; createdAt: string }>;
    }>('/student/my-learning'),
  getLessonPlayback: (lessonId: string) =>
    mobileFetch<{
      lessonId: string;
      title: string;
      video: { playbackUrl?: string; durationSeconds: number; status: string } | null;
    }>(`/courses/student/lessons/${lessonId}/playback`),
  markLessonComplete: (lessonId: string, watchedSeconds: number) =>
    mobileFetch(`/student/lessons/${lessonId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ watchedSeconds, completed: true }),
    }),
  getLiveClasses: () =>
    mobileFetch<
      Array<{
        id: string;
        title: string;
        provider: string;
        status: string;
        scheduledAt: string;
        recordingVideoId: string | null;
      }>
    >('/student/live-classes'),
  joinLiveClass: (id: string) =>
    mobileFetch<{ joinUrl: string | null; recordingUrl: string | null }>(
      `/exams-live/student/live-classes/${id}/join`,
      { method: 'POST' },
    ),
  listTests: () =>
    mobileFetch<Array<{ id: string; title: string; durationMinutes: number; totalMarks: string }>>(
      '/student/tests',
    ),
  startTest: (testId: string) =>
    mobileFetch<{
      test: { id: string; title: string; durationMinutes: number };
      questions: Array<{
        id: string;
        questionType: string;
        promptText: string;
        options: Array<{ id: string; label: string; optionText: string }>;
      }>;
    }>(`/exams-live/student/tests/${testId}/start`, { method: 'POST' }),
  submitTest: (testId: string, answers: Record<string, string[]>) =>
    mobileFetch<{ score: string; maxScore: string; rank: number | null }>(
      `/exams-live/student/tests/${testId}/submit`,
      { method: 'POST', body: JSON.stringify({ answers }) },
    ),
  getStudyMaterials: (type: 'PDF_NOTES' | 'EBOOK') =>
    mobileFetch<Array<{ id: string; title: string; watermarkEnabled: boolean }>>(
      `/student/study-materials?type=${type}`,
    ),
  getPayments: () =>
    mobileFetch<Array<{ id: string; orderNumber: string; netAmountPaise: number; status: string; course?: { title: string } }>>(
      '/student/payments',
    ),
  getProfile: () =>
    mobileFetch<{
      student: { rollNumber?: string; batchName?: string; targetExam?: string; user: { fullName: string; email?: string; phone?: string } };
      notifications: Array<{ id: string; title: string; body: string; createdAt: string }>;
    }>('/student/profile'),
};

