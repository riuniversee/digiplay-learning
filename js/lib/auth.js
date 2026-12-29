const SESSION_STORAGE_KEY = 'lms_session_v1';

export const GUEST_USER = {
  id: 'guest',
  name: 'Pengunjung',
  email: '',
  role: 'guest',
  status: 'active',
  class_name: '-',
  absen: '-'
};

export const PUBLIC_VIEWS = [
  'overview',
  'my-courses',
  'course-detail',
  'kelas-digital',
  'bank-soal'
];

export const ADMIN_VIEWS = [
  'overview',
  'admin-users',
  'admin-courses',
  'admin-grading',
  'admin-announcements',
  'kelas-digital',
  'bank-soal',
  'guru-beranda',
  'guru-pendahuluan',
  'guru-materi',
  'guru-game',
  'guru-project',
  'guru-evaluasi',
  'guru-bank-soal',
  'guru-cbt'
];

export const STUDENT_VIEWS = [
  'overview',
  'my-courses',
  'course-detail',
  'kelas-digital',
  'bank-soal',
  'assignments',
  'grades'
];

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.token || !session.user || !session.expiresAt) {
      clearSession();
      return null;
    }
    if (Date.now() > Number(session.expiresAt)) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession(sessionData) {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData));
}

export function clearSession() {
  localStorage.removeItem(SESSION_STORAGE_KEY);
}

export function requireAuth(loginPath = 'index.html') {
  const session = getSession();
  if (!session) {
    window.location.href = loginPath;
    return null;
  }
  return session;
}

export function isAdminRole(user) {
  return String(user?.role || '').toLowerCase() === 'admin';
}

export function canAccessView(role, viewName) {
  const normalizedRole = String(role || '').toLowerCase();
  if (normalizedRole === 'admin') {
    return ADMIN_VIEWS.includes(viewName) || viewName === 'course-detail';
  }
  if (normalizedRole === 'guest') {
    return PUBLIC_VIEWS.includes(viewName);
  }
  return STUDENT_VIEWS.includes(viewName);
}
