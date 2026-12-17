const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
const TOKEN_KEY = 'lms_institute_admin_token';

export function getInstituteToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setInstituteToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
  else window.sessionStorage.removeItem(TOKEN_KEY);
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getInstituteToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('UNAUTHORIZED');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return (await res.json()) as T;
}

export const instituteApi = {
  login: (email: string, password: string, instituteSlug: string) =>
    req<{ accessToken: string; user: { id: string; fullName: string; role: string; tenantId: string } }>(
      '/auth/login/email',
      { method: 'POST', body: JSON.stringify({ email, password, instituteSlug }) },
    ),
  logout: () => req<{ message: string }>('/auth/logout', { method: 'POST' }),
  getOverview: () => req<any>('/institute-admin/overview'),

  // Students
  listStudents: (search?: string) =>
    req<any[]>(`/institute-admin/students${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  createStudent: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/students', { method: 'POST', body: JSON.stringify(data) }),
  updateStudent: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/students/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteStudent: (id: string) =>
    req<any>(`/institute-admin/students/${id}`, { method: 'DELETE' }),
  importStudentsCsv: (students: Array<Record<string, unknown>>) =>
    req<{ importedCount: number }>('/institute-admin/students/import-csv', {
      method: 'POST',
      body: JSON.stringify({ students }),
    }),

  // Teachers
  listTeachers: () => req<any[]>('/institute-admin/teachers'),
  createTeacher: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/teachers', { method: 'POST', body: JSON.stringify(data) }),
  updateTeacher: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/teachers/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteTeacher: (id: string) =>
    req<any>(`/institute-admin/teachers/${id}`, { method: 'DELETE' }),

  // Curriculum & Media
  listCategories: () => req<any[]>('/institute-admin/categories'),
  createCategory: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/categories', { method: 'POST', body: JSON.stringify(data) }),
  updateCategory: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/categories/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCategory: (id: string) =>
    req<any>(`/institute-admin/categories/${id}`, { method: 'DELETE' }),
  listCourses: () => req<any[]>('/institute-admin/courses'),
  createCourse: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/courses', { method: 'POST', body: JSON.stringify(data) }),
  updateCourse: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/courses/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCourse: (id: string) =>
    req<any>(`/institute-admin/courses/${id}`, { method: 'DELETE' }),
  toggleCoursePublish: (id: string, isPublished: boolean) =>
    req<any>(`/institute-admin/courses/${id}/publish`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublished }),
    }),
  listSubjects: () => req<any[]>('/institute-admin/subjects'),
  createSubject: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/subjects', { method: 'POST', body: JSON.stringify(data) }),
  updateSubject: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/subjects/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteSubject: (id: string) =>
    req<any>(`/institute-admin/subjects/${id}`, { method: 'DELETE' }),
  listChapters: () => req<any[]>('/institute-admin/chapters'),
  createChapter: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/chapters', { method: 'POST', body: JSON.stringify(data) }),
  updateChapter: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/chapters/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteChapter: (id: string) =>
    req<any>(`/institute-admin/chapters/${id}`, { method: 'DELETE' }),
  listVideos: () => req<any[]>('/institute-admin/videos'),
  createVideo: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/videos', { method: 'POST', body: JSON.stringify(data) }),
  deleteVideo: (id: string) =>
    req<any>(`/institute-admin/videos/${id}`, { method: 'DELETE' }),
  listLiveClasses: () => req<any[]>('/institute-admin/live-classes'),
  scheduleLiveClass: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/live-classes', { method: 'POST', body: JSON.stringify(data) }),
  deleteLiveClass: (id: string) =>
    req<any>(`/institute-admin/live-classes/${id}`, { method: 'DELETE' }),
  uploadLiveRecording: async (liveClassId: string, blob: Blob, durationSeconds = 0) => {
    const token = getInstituteToken();
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    const form = new FormData();
    form.append('file', blob, `live-recording-${liveClassId}.${ext}`);
    form.append('durationSeconds', String(durationSeconds));
    const res = await fetch(`${API_BASE}/exams-live/live-classes/${liveClassId}/upload-recording`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
    if (!res.ok) throw new Error('Failed to upload recording');
    return res.json();
  },

  // Tests, Questions, Materials, Reports
  listTests: () => req<any[]>('/institute-admin/tests'),
  createTest: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/tests', { method: 'POST', body: JSON.stringify(data) }),
  updateTest: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/tests/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteTest: (id: string) =>
    req<any>(`/institute-admin/tests/${id}`, { method: 'DELETE' }),
  listQuestions: (subjectId?: string) =>
    req<any[]>(`/institute-admin/questions${subjectId ? `?subjectId=${encodeURIComponent(subjectId)}` : ''}`),
  createQuestion: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/questions', { method: 'POST', body: JSON.stringify(data) }),
  attachQuestionsToTest: (testId: string, questionIds: string[]) =>
    req<{ attached: number }>(`/exams-live/tests/${testId}/questions`, {
      method: 'POST',
      body: JSON.stringify({ questionIds }),
    }),
  updateQuestion: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/questions/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteQuestion: (id: string) =>
    req<any>(`/institute-admin/questions/${id}`, { method: 'DELETE' }),
  listPerformanceReports: () => req<any[]>('/institute-admin/reports/performance'),
  listStudyMaterials: (type?: string) =>
    req<any[]>(`/institute-admin/study-materials${type ? `?type=${type}` : ''}`),
  createStudyMaterial: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/study-materials', { method: 'POST', body: JSON.stringify(data) }),
  updateStudyMaterial: (id: string, data: Record<string, unknown>) =>
    req<any>(`/institute-admin/study-materials/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteStudyMaterial: (id: string) =>
    req<any>(`/institute-admin/study-materials/${id}`, { method: 'DELETE' }),

  // Commerce, Notifications, Branding
  listPayments: () => req<{ totalRevenuePaise: number; payments: any[] }>('/institute-admin/payments'),
  listCoupons: () => req<any[]>('/institute-admin/coupons'),
  createCoupon: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/coupons', { method: 'POST', body: JSON.stringify(data) }),
  toggleCoupon: (id: string, isActive: boolean) =>
    req<any>(`/institute-admin/coupons/${id}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  deleteCoupon: (id: string) =>
    req<any>(`/institute-admin/coupons/${id}`, { method: 'DELETE' }),
  listNotifications: () => req<any[]>('/institute-admin/notifications'),
  sendNotification: (title: string, body: string) =>
    req<{ sentCount: number }>('/institute-admin/notifications', {
      method: 'POST',
      body: JSON.stringify({ title, body }),
    }),
  deleteNotification: (id: string) =>
    req<any>(`/institute-admin/notifications/${id}`, { method: 'DELETE' }),
  getBranding: () => req<any>('/institute-admin/branding'),
  updateBranding: (data: Record<string, unknown>) =>
    req<any>('/institute-admin/branding', { method: 'PATCH', body: JSON.stringify(data) }),
};

