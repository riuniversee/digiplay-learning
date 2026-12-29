import { canAccessView, isAdminRole } from '../lib/auth.js';

const DEFAULT_BANK_SOAL_FIGMA = [
  {
    id: 'bs_01',
    category: 'Tools Dasar',
    question: 'Apa fungsi utama perbedaan antara Fill dan Stroke pada properti objek di Figma?',
    keyword: 'Fill dan Stroke',
    options: [
      'Fill memberi warna bagian dalam objek, sedangkan Stroke memberi warna garis tepi',
      'Fill untuk teks saja, sedangkan Stroke untuk gambar',
      'Fill menghapus objek, sedangkan Stroke menggandakan objek',
      'Keduanya hanya berfungsi pada Frame'
    ],
    answer: 'Fill memberi warna bagian dalam objek, sedangkan Stroke memberi warna garis tepi'
  },
  {
    id: 'bs_02',
    category: 'Tools Dasar',
    question: 'Mengapa desainer UI/UX disarankan menggunakan Frame daripada Group untuk membungkus halaman?',
    keyword: 'Frame',
    options: [
      'Frame mendukung Constraints, Auto Layout, dan ukuran layar preset',
      'Group tidak bisa diberi nama layer',
      'Frame otomatis mengekspor file ke PDF',
      'Group tidak bisa dipindahkan di canvas'
    ],
    answer: 'Frame mendukung Constraints, Auto Layout, dan ukuran layar preset'
  },
  {
    id: 'bs_03',
    category: 'Component',
    question: 'Jika kita mengubah warna pada Main Component tombol, apa yang terjadi pada seluruh Instance?',
    keyword: 'Main Component',
    options: [
      'Seluruh Instance ikut berubah otomatis kecuali yang sudah di-override',
      'Hanya Instance pertama yang berubah',
      'Instance akan terhapus otomatis',
      'Tidak ada perubahan pada Instance'
    ],
    answer: 'Seluruh Instance ikut berubah otomatis kecuali yang sudah di-override'
  },
  {
    id: 'bs_04',
    category: 'Auto Layout',
    question: 'Fitur Auto Layout di Figma sangat berguna untuk membuat komponen responsif karena...',
    keyword: 'Auto Layout',
    options: [
      'Mengatur jarak (gap), padding, dan arah susunan elemen secara otomatis saat konten berubah',
      'Mengubah desain langsung menjadi kode backend',
      'Menambahkan efek bayangan 3D otomatis',
      'Mengunci seluruh layer agar tidak bisa diedit'
    ],
    answer: 'Mengatur jarak (gap), padding, dan arah susunan elemen secara otomatis saat konten berubah'
  },
  {
    id: 'bs_05',
    category: 'Component',
    question: 'Bagaimana cara membuat variasi tombol (Primary, Secondary, Disabled) dalam satu komponen Figma?',
    keyword: 'variasi tombol',
    options: [
      'Menggunakan fitur Variants pada Component Set',
      'Membuat 3 file Figma terpisah',
      'Menggunakan Slice Tool',
      'Mengubahnya menjadi Raster Image'
    ],
    answer: 'Menggunakan fitur Variants pada Component Set'
  },
  {
    id: 'bs_06',
    category: 'Kolaborasi',
    question: 'Fitur apa di Figma yang memungkinkan tim berdiskusi langsung pada titik desain tertentu secara real-time?',
    keyword: 'kolaborasi',
    options: [
      'Comment Tool (C) dan Multiplayer Cursor',
      'Pen Tool (P)',
      'Boolean Union',
      'Export PNG'
    ],
    answer: 'Comment Tool (C) dan Multiplayer Cursor'
  },
  {
    id: 'bs_07',
    category: 'Tools Dasar',
    question: 'Apa fungsi Constraints pada elemen di dalam Frame Figma saat ukuran layar diubah?',
    keyword: 'Constraints',
    options: [
      'Menjaga posisi dan ukuran elemen tetap proporsional terhadap tepi Frame',
      'Menghapus warna Fill secara otomatis',
      'Mengunci akun anggota tim',
      'Mengubah vektor menjadi bitmap'
    ],
    answer: 'Menjaga posisi dan ukuran elemen tetap proporsional terhadap tepi Frame'
  },
  {
    id: 'bs_08',
    category: 'Auto Layout',
    question: 'Perbedaan antara pengaturan Hug Contents dan Fill Container pada Auto Layout adalah...',
    keyword: 'Hug Contents',
    options: [
      'Hug menyesuaikan ukuran dengan isi di dalamnya, sedangkan Fill mengisi penuh ruang parent',
      'Hug hanya untuk gambar, Fill hanya untuk teks',
      'Keduanya sama-sama mengunci ukuran pixel tetap',
      'Fill Container menghapus padding secara otomatis'
    ],
    answer: 'Hug menyesuaikan ukuran dengan isi di dalamnya, sedangkan Fill mengisi penuh ruang parent'
  },
  {
    id: 'bs_09',
    category: 'Component',
    question: 'Apa manfaat menggunakan Color Styles / Variables (Design Tokens) pada proyek UI/UX?',
    keyword: 'Variables',
    options: [
      'Menjaga konsistensi warna dan memudahkan perubahan tema di seluruh halaman sekaligus',
      'Memperbesar ukuran file gambar PNG',
      'Menghapus kebutuhan prototype',
      'Membatasi jumlah Frame maksimal 5'
    ],
    answer: 'Menjaga konsistensi warna dan memudahkan perubahan tema di seluruh halaman sekaligus'
  },
  {
    id: 'bs_10',
    category: 'Kolaborasi',
    question: 'Bagaimana cara membagikan desain Figma ke developer agar dapat menyalin nilai CSS, ukuran, dan aset?',
    keyword: 'developer',
    options: [
      'Mengirim link file dengan akses View / Dev Mode',
      'Mengirim screenshot layar melalui chat',
      'Mencetak desain ke kertas A4',
      'Menghapus seluruh layer sebelum dibagikan'
    ],
    answer: 'Mengirim link file dengan akses View / Dev Mode'
  }
];

const FORUM_STORAGE_KEY = 'lms_forum_diskusi_v1';

function loadInitialDiskusi() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(FORUM_STORAGE_KEY) : null;
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [
    {
      id: 'dsk_01',
      sender: 'Budi Pengajar (Admin)',
      role: 'admin',
      message: 'Selamat datang di Kelas Digital! Silakan ajukan pertanyaan atau diskusikan materi video di sini.',
      created_at: new Date().toISOString()
    }
  ];
}

const initialState = {
  user: null,
  activeView: 'overview',
  isRuangGuru: false,
  selectedCourseId: null,
  filterStatus: 'all',
  searchQuery: '',
  diskusiList: loadInitialDiskusi(),
  bankSoalQuery: '',
  bankSoalCategory: 'all',
  bankSoalModalOpen: false,
  editingBankSoalId: null,
  bankSoalAnswers: {},
  bankSoalList: DEFAULT_BANK_SOAL_FIGMA,
  isSidebarOpen: false,
  isSyncing: false,
  isSubmitting: false,
  dismissedAnnouncementId: null,
  lastSyncedAt: null,
  toast: null,
  // Domain data dari Spreadsheet
  courses: [],
  progress: [],
  assignments: [],
  submissions: [],
  announcements: [],
  users: [],
  // State sementara edit form di admin
  editingCourseId: null,
  editingAssignmentId: null,
  editingUserId: null
};

let state = { ...initialState };
const listeners = new Set();
let toastTimer = null;

export function getState() {
  return state;
}

export function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function showToast(message, type = 'success') {
  if (toastTimer) clearTimeout(toastTimer);
  setState({ toast: { message, type } });
  toastTimer = setTimeout(() => {
    setState({ toast: null });
  }, 3500);
}

export function navigateTo(viewName, extra = {}) {
  const role = state.user?.role;
  if (!canAccessView(role, viewName)) {
    showToast('Akses ditolak: Anda tidak memiliki izin ke halaman tersebut.', 'error');
    setState({ activeView: 'overview', isRuangGuru: false, isSidebarOpen: false });
    return false;
  }
  const isGuruView = viewName.startsWith('guru-');
  setState({
    activeView: viewName,
    isRuangGuru: extra.isRuangGuru !== undefined ? extra.isRuangGuru : isGuruView,
    isSidebarOpen: false,
    ...extra
  });
  return true;
}

export function openCourseDetail(courseId) {
  navigateTo('course-detail', { selectedCourseId: courseId });
}

export function applyBootstrapData(data) {
  const courses = Array.isArray(data.courses) ? data.courses : [];
  const selectedExists = courses.some((c) => c.id === state.selectedCourseId);
  setState({
    user: data.user || state.user,
    courses,
    progress: Array.isArray(data.progress) ? data.progress : [],
    assignments: Array.isArray(data.assignments) ? data.assignments : [],
    submissions: Array.isArray(data.submissions) ? data.submissions : [],
    announcements: Array.isArray(data.announcements) ? data.announcements : [],
    users: Array.isArray(data.users) ? data.users : [],
    lastSyncedAt: data.syncedAt || new Date().toISOString(),
    selectedCourseId: selectedExists ? state.selectedCourseId : (courses[0]?.id || null)
  });
}

/* =========================================================
 * SELECTORS & DERIVED METRICS
 * ========================================================= */

export function isCourseCompleted(courseId, userId = state.user?.id) {
  if (!userId) return false;
  return state.progress.some(
    (p) => p.user_id === userId && p.course_id === courseId && p.is_completed === true
  );
}

export function getCourseAssignments(courseId) {
  return state.assignments.filter((a) => a.course_id === courseId);
}

export function getSubmissionForAssignment(assignmentId, userId = state.user?.id) {
  return state.submissions.find(
    (s) => s.assignment_id === assignmentId && s.user_id === userId
  ) || null;
}

export function getStudentMetrics(userId = state.user?.id) {
  const publishedCourses = state.courses.filter((c) => c.is_published !== false);
  const totalCourses = publishedCourses.length;
  const completedCourses = publishedCourses.filter((c) => isCourseCompleted(c.id, userId)).length;
  const progressPercent = totalCourses > 0 ? Math.round((completedCourses / totalCourses) * 100) : 0;

  const taskAssignments = state.assignments.filter((a) => a.type === 'task');
  const quizAssignments = state.assignments.filter((a) => a.type === 'quiz');

  const userSubs = state.submissions.filter((s) => s.user_id === userId);
  const gradedSubs = userSubs.filter((s) => s.score !== null && s.score !== undefined);
  const avgScore = gradedSubs.length > 0
    ? Math.round(gradedSubs.reduce((acc, s) => acc + Number(s.score), 0) / gradedSubs.length)
    : null;

  const pendingAssignments = state.assignments.filter(
    (a) => !userSubs.some((s) => s.assignment_id === a.id)
  ).length;

  return {
    totalCourses,
    completedCourses,
    progressPercent,
    taskCount: taskAssignments.length,
    quizCount: quizAssignments.length,
    pendingAssignments,
    avgScore,
    gradedCount: gradedSubs.length
  };
}

export function getAdminMetrics() {
  const activeStudents = state.users.filter(
    (u) => u.role === 'student' && u.status === 'active'
  );
  const publishedCourses = state.courses.filter((c) => c.is_published);
  const totalPublished = publishedCourses.length;

  let classAverageProgress = 0;
  if (activeStudents.length > 0 && totalPublished > 0) {
    const sumPercent = activeStudents.reduce((sum, student) => {
      const done = publishedCourses.filter((c) => isCourseCompleted(c.id, student.id)).length;
      return sum + Math.round((done / totalPublished) * 100);
    }, 0);
    classAverageProgress = Math.round(sumPercent / activeStudents.length);
  }

  const ungradedCount = state.submissions.filter(
    (s) => s.score === null || s.score === undefined
  ).length;

  return {
    activeStudentsCount: activeStudents.length,
    totalCoursesCount: state.courses.length,
    publishedCoursesCount: totalPublished,
    classAverageProgress,
    totalSubmissionsCount: state.submissions.length,
    ungradedCount
  };
}

export function getVisibleRoleLabel() {
  return isAdminRole(state.user) ? 'Admin / Pengajar' : 'Student / Siswa';
}
