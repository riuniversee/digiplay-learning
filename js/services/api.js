import { clearSession, getSession } from '../lib/auth.js';

const LOCAL_DB_KEY = 'lms_local_spreadsheet_db_v4';
const REQUEST_TIMEOUT_MS = 20000;

export class ApiError extends Error {
  constructor(message, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export function getWebAppUrl() {
  const cfg = typeof window !== 'undefined' ? window.__LMS_CONFIG__ : null;
  return String(cfg?.GAS_WEB_APP_URL || '').trim();
}

export function isLocalPreviewMode() {
  return !getWebAppUrl();
}

/**
 * Mengirim request ke Google Apps Script Web App menggunakan Content-Type text/plain
 * untuk menghindari CORS preflight OPTIONS di browser.
 */
export async function callApi(action, payload = {}, options = {}) {
  const webAppUrl = getWebAppUrl();
  const session = getSession();
  const token = options.token !== undefined ? options.token : (session?.token || '');

  if (!webAppUrl) {
    return executeLocalPreviewApi(action, token, payload);
  }

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(webAppUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({ action, token, payload }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new ApiError(`Gagal terhubung ke server (HTTP ${response.status}).`, 'HTTP_ERROR');
    }

    const result = await response.json();
    if (!result || result.ok !== true) {
      const code = result?.code || 'API_ERROR';
      if (code === 'UNAUTHORIZED' || code === 'ACCOUNT_INACTIVE') {
        clearSession();
      }
      throw new ApiError(result?.error || 'Terjadi kesalahan pada server.', code);
    }

    return result.data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Koneksi timeout. Periksa jaringan Anda lalu coba lagi.', 'TIMEOUT');
    }
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      'Tidak dapat menghubungi Google Apps Script Web App. Pastikan URL benar dan deployment berstatus Anyone.',
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timerId);
  }
}

/* ========================================================================
 * MODE PRATINJAU LOKAL (Hanya aktif bila GAS_WEB_APP_URL masih kosong)
 * Mensimulasikan struktur 6 tab Google Spreadsheet dan aturan RBAC di Code.gs
 * ======================================================================== */

function createSeedDatabase() {
  const now = new Date().toISOString();
  return {
    Users: [
      {
        id: 'usr_admin01',
        name: 'Budi Pengajar',
        email: 'admin@lms.id',
        password: 'admin123',
        role: 'admin',
        status: 'active',
        class_name: '',
        absen: '',
        created_at: now
      },
      {
        id: 'usr_std01',
        name: 'Siti Siswa',
        email: '',
        password: '',
        role: 'student',
        status: 'active',
        class_name: '5A',
        absen: '01',
        created_at: now
      },
      {
        id: 'usr_std02',
        name: 'Andi Pratama',
        email: '',
        password: '',
        role: 'student',
        status: 'active',
        class_name: '5A',
        absen: '02',
        created_at: now
      },
      {
        id: 'usr_std03',
        name: 'Rina Nonaktif',
        email: '',
        password: '',
        role: 'student',
        status: 'inactive',
        class_name: '5B',
        absen: '03',
        created_at: now
      }
    ],
    Courses: [
      {
        id: 'crs_01',
        title: 'Mengenal Dunia Animasi 3D & Media Pembelajaran',
        category: 'MODUL 01',
        description:
          'Pokok Bahasan:\n' +
          '1. Pengertian Animasi 3D (Tiga Dimensi): objek digital yang memiliki panjang, lebar, dan kedalaman/volume.\n' +
          '2. Perbedaan Visual 2D vs 3D: objek 3D dapat diputar dan diamati dari berbagai sudut pandang.\n' +
          '3. Manfaat Animasi 3D dalam Pembelajaran: membantu memahami bentuk bangun ruang, tata surya, hingga anatomi secara interaktif.',
        youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
        order_index: 1,
        is_published: true,
        created_at: now
      },
      {
        id: 'crs_02',
        title: 'Pemodelan Geometri Dasar (Primitives) & Ruang 3D',
        category: 'MODUL 02',
        description:
          'Pokok Bahasan:\n' +
          '1. Bentuk Primitif 3D: Kubus (Cube), Bola (Sphere), Silinder (Cylinder), dan Kerucut (Cone) sebagai bahan dasar model.\n' +
          '2. Mengenal Sumbu Koordinat X, Y, dan Z dalam ruang kerja 3D.\n' +
          '3. Transformasi Dasar: memindahkan (Move), memutar (Rotate), dan mengubah ukuran (Scale) objek untuk membentuk karakter sederhana.',
        youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
        order_index: 2,
        is_published: true,
        created_at: now
      },
      {
        id: 'crs_03',
        title: 'Pewarnaan (Texturing), Pencahayaan & Rigging Karakter',
        category: 'MODUL 03',
        description:
          'Pokok Bahasan:\n' +
          '1. Texturing & Warna Edukatif: memberi warna cerah dan corak permukaan agar materi mudah diingat.\n' +
          '2. Pencahayaan Dasar (Lighting): mengatur arah cahaya agar bentuk 3D terlihat jelas dan bervolume.\n' +
          '3. Prinsip Rigging & Keyframe: memasang kerangka tulang digital pada karakter agar dapat berjalan, melambaikan tangan, dan berekspresi.',
        youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
        order_index: 3,
        is_published: true,
        created_at: now
      },
      {
        id: 'crs_04',
        title: 'Publikasi Media Pembelajaran Interaktif & Evaluasi',
        category: 'MODUL 04',
        description:
          'Pokok Bahasan:\n' +
          '1. Integrasi Video & Objek 3D ke Web LMS agar mudah diakses siswa melalui browser.\n' +
          '2. Menyusun Pertanyaan Kuis & Tugas Refleksi untuk mengukur pemahaman siswa setelah menonton materi.\n' +
          '3. Uji Coba & Umpan Balik: mengevaluasi kejelasan audio, visual, dan alur belajar siswa.',
        youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
        order_index: 4,
        is_published: true,
        created_at: now
      }
    ],
    Progress: [
      {
        id: 'prg_seed01',
        user_id: 'usr_std01',
        course_id: 'crs_01',
        is_completed: true,
        completed_at: now
      }
    ],
    Assignments: [
      {
        id: 'asg_01',
        course_id: 'crs_01',
        type: 'quiz',
        question: 'Apa keunggulan utama objek 3D dibandingkan gambar 2D dalam media pembelajaran?',
        options: [
          'Hanya memiliki panjang dan lebar',
          'Memiliki kedalaman/volume dan dapat diputar dari berbagai sudut',
          'Tidak memerlukan layar perangkat',
          'Hanya dapat dicetak pada kertas'
        ],
        correct_answer: 'Memiliki kedalaman/volume dan dapat diputar dari berbagai sudut',
        points: 100
      },
      {
        id: 'asg_02',
        course_id: 'crs_02',
        type: 'quiz',
        question: 'Manakah yang termasuk bentuk geometri dasar (Primitives) pembangun objek 3D?',
        options: [
          'Kubus, Bola, dan Silinder',
          'Teks dan Paragraf',
          'Audio MP3',
          'Tinta Cetak'
        ],
        correct_answer: 'Kubus, Bola, dan Silinder',
        points: 100
      },
      {
        id: 'asg_03',
        course_id: 'crs_02',
        type: 'task',
        question: 'Tuliskan 3 benda di sekitar Anda beserta bentuk primitif 3D yang mewakilinya (contoh: kaleng minuman = silinder).',
        options: [],
        correct_answer: '',
        points: 100
      },
      {
        id: 'asg_04',
        course_id: 'crs_03',
        type: 'quiz',
        question: 'Proses memasang kerangka/tulang digital pada karakter 3D agar bisa digerakkan disebut...',
        options: ['Rigging', 'Deleting', 'Printing', 'Compiling'],
        correct_answer: 'Rigging',
        points: 100
      },
      {
        id: 'asg_05',
        course_id: 'crs_04',
        type: 'task',
        question: 'Tuliskan ide media pembelajaran interaktif berbasis video/3D yang ingin Anda buat beserta target mata pelajarannya.',
        options: [],
        correct_answer: '',
        points: 100
      }
    ],
    Submissions: [],
    Announcements: [
      {
        id: 'ann_01',
        title: 'Jadwal Evaluasi Modul 01 - 03',
        message: 'Pastikan seluruh materi video telah ditandai selesai dan kuis evaluasi dikerjakan tepat waktu.',
        is_active: true,
        created_at: now
      }
    ]
  };
}

function loadLocalDb() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Fallback ke seed baru bila korup
  }
  const seed = createSeedDatabase();
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(seed));
  return seed;
}

function saveLocalDb(db) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
}

function sanitizeLocalUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email || '',
    role: u.role,
    status: u.status,
    class_name: u.class_name || '',
    absen: u.absen || '',
    created_at: u.created_at
  };
}

function normalizeClassName(val) {
  return String(val || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function normalizeAbsen(val) {
  const s = String(val || '').trim();
  if (/^\d+$/.test(s)) {
    return String(parseInt(s, 10));
  }
  return s.toLowerCase();
}

function makeId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

async function executeLocalPreviewApi(action, token, payload) {
  // Simulasi latensi singkat agar loading state terasa realistis
  await new Promise((resolve) => setTimeout(resolve, 140));

  const db = loadLocalDb();

  if (action === 'login') {
    const loginRole = String(payload.role || 'admin').trim().toLowerCase();

    if (loginRole === 'student') {
      const className = String(payload.class_name || payload.kelas || '').trim();
      const name = String(payload.name || '').trim();
      const absen = String(payload.absen || '').trim();

      if (!className || !name || !absen) {
        throw new ApiError('Kelas, nama lengkap, dan nomor absen wajib diisi.', 'VALIDATION_ERROR');
      }

      const targetClass = normalizeClassName(className);
      const targetAbsen = normalizeAbsen(absen);
      let student = db.Users.find(
        (u) =>
          u.role === 'student' &&
          normalizeClassName(u.class_name) === targetClass &&
          normalizeAbsen(u.absen) === targetAbsen
      );

      if (student) {
        if (student.status !== 'active') {
          throw new ApiError('Akun siswa ini sedang nonaktif. Hubungi admin.', 'ACCOUNT_INACTIVE');
        }
      } else {
        student = {
          id: makeId('usr'),
          name,
          email: '',
          password: '',
          role: 'student',
          status: 'active',
          class_name: className.toUpperCase(),
          absen,
          created_at: new Date().toISOString()
        };
        db.Users.push(student);
        saveLocalDb(db);
      }

      const expiresAt = Date.now() + 1000 * 60 * 60 * 8;
      const localToken = btoa(JSON.stringify({ userId: student.id, role: 'student', expiresAt }));
      return { token: localToken, expiresAt, user: sanitizeLocalUser(student) };
    }

    const email = String(payload.email || '').trim().toLowerCase();
    const password = String(payload.password || '');
    const user = db.Users.find(
      (u) => u.role === 'admin' && String(u.email || '').toLowerCase() === email
    );

    if (!user || user.password !== password) {
      throw new ApiError('Email atau password admin tidak sesuai.', 'INVALID_CREDENTIALS');
    }
    if (user.status !== 'active') {
      throw new ApiError('Akun admin ini sedang nonaktif.', 'ACCOUNT_INACTIVE');
    }

    const expiresAt = Date.now() + 1000 * 60 * 60 * 8;
    const localToken = btoa(JSON.stringify({ userId: user.id, role: user.role, expiresAt }));
    return { token: localToken, expiresAt, user: sanitizeLocalUser(user) };
  }

  let parsedToken;
  try {
    parsedToken = JSON.parse(atob(token));
  } catch {
    clearSession();
    throw new ApiError('Sesi tidak valid. Silakan login ulang.', 'UNAUTHORIZED');
  }

  if (!parsedToken?.userId || Date.now() > Number(parsedToken.expiresAt)) {
    clearSession();
    throw new ApiError('Sesi sudah kedaluwarsa. Silakan login ulang.', 'UNAUTHORIZED');
  }

  const activeUser = db.Users.find((u) => u.id === parsedToken.userId);
  if (!activeUser || activeUser.status !== 'active') {
    clearSession();
    throw new ApiError('Akun tidak aktif atau tidak ditemukan.', 'ACCOUNT_INACTIVE');
  }

  const isAdmin = activeUser.role === 'admin';
  const requireAdminRole = () => {
    if (!isAdmin) {
      throw new ApiError('Akses ditolak. Fitur ini khusus admin.', 'FORBIDDEN');
    }
  };

  switch (action) {
    case 'bootstrap': {
      const courses = [...db.Courses]
        .sort((a, b) => Number(a.order_index) - Number(b.order_index))
        .filter((c) => isAdmin || c.is_published);

      const progress = isAdmin
        ? db.Progress
        : db.Progress.filter((p) => p.user_id === activeUser.id);

      const assignments = db.Assignments.map((a) => {
        if (isAdmin) return { ...a };
        const { correct_answer: _hidden, ...rest } = a;
        return rest;
      });

      const submissions = isAdmin
        ? db.Submissions
        : db.Submissions.filter((s) => s.user_id === activeUser.id);

      const announcements = [...db.Announcements]
        .filter((a) => isAdmin || a.is_active)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

      return {
        user: sanitizeLocalUser(activeUser),
        courses,
        progress,
        assignments,
        submissions,
        announcements,
        users: isAdmin ? db.Users.map(sanitizeLocalUser) : [],
        syncedAt: new Date().toISOString()
      };
    }

    case 'toggleProgress': {
      const courseId = String(payload.course_id || '');
      const isCompleted = Boolean(payload.is_completed);
      const existing = db.Progress.find(
        (p) => p.user_id === activeUser.id && p.course_id === courseId
      );
      const record = {
        id: existing ? existing.id : makeId('prg'),
        user_id: activeUser.id,
        course_id: courseId,
        is_completed: isCompleted,
        completed_at: isCompleted ? new Date().toISOString() : ''
      };
      if (existing) {
        Object.assign(existing, record);
      } else {
        db.Progress.push(record);
      }
      saveLocalDb(db);
      return record;
    }

    case 'submitAssignment': {
      const assignment = db.Assignments.find((a) => a.id === payload.assignment_id);
      if (!assignment) throw new ApiError('Tugas/kuis tidak ditemukan.', 'NOT_FOUND');
      const answer = String(payload.answer || '').trim();
      if (!answer) throw new ApiError('Jawaban tidak boleh kosong.', 'VALIDATION_ERROR');

      let score = null;
      let feedback = '';
      if (assignment.type === 'quiz') {
        const isCorrect =
          answer.toLowerCase() === String(assignment.correct_answer || '').trim().toLowerCase();
        score = isCorrect ? Number(assignment.points || 100) : 0;
        feedback = isCorrect
          ? 'Jawaban benar!'
          : `Kurang tepat. Kunci jawaban: ${assignment.correct_answer}`;
      }

      const existing = db.Submissions.find(
        (s) => s.assignment_id === assignment.id && s.user_id === activeUser.id
      );
      const record = {
        id: existing ? existing.id : makeId('sub'),
        assignment_id: assignment.id,
        user_id: activeUser.id,
        answer,
        score,
        feedback,
        submitted_at: new Date().toISOString()
      };
      if (existing) {
        Object.assign(existing, record);
      } else {
        db.Submissions.push(record);
      }
      saveLocalDb(db);
      return record;
    }

    case 'saveCourse': {
      requireAdminRole();
      const title = String(payload.title || '').trim();
      const embedSrc = String(payload.youtube_embed_src || '').trim();
      if (!title || !embedSrc) {
        throw new ApiError('Judul materi dan URL YouTube wajib diisi.', 'VALIDATION_ERROR');
      }
      const existing = payload.id ? db.Courses.find((c) => c.id === payload.id) : null;
      const record = {
        id: existing ? existing.id : makeId('crs'),
        title,
        category: String(payload.category || 'Umum').trim(),
        description: String(payload.description || '').trim(),
        youtube_embed_src: embedSrc,
        order_index: Number(payload.order_index || db.Courses.length + 1),
        is_published: Boolean(payload.is_published),
        created_at: existing ? existing.created_at : new Date().toISOString()
      };
      if (existing) Object.assign(existing, record);
      else db.Courses.push(record);
      saveLocalDb(db);
      return record;
    }

    case 'deleteCourse': {
      requireAdminRole();
      db.Courses = db.Courses.filter((c) => c.id !== payload.id);
      saveLocalDb(db);
      return { id: payload.id };
    }

    case 'toggleCoursePublish': {
      requireAdminRole();
      const target = db.Courses.find((c) => c.id === payload.id);
      if (!target) throw new ApiError('Materi tidak ditemukan.', 'NOT_FOUND');
      target.is_published = !target.is_published;
      saveLocalDb(db);
      return target;
    }

    case 'saveAssignment': {
      requireAdminRole();
      const question = String(payload.question || '').trim();
      if (!payload.course_id || !question) {
        throw new ApiError('Materi dan pertanyaan wajib diisi.', 'VALIDATION_ERROR');
      }
      const type = payload.type === 'task' ? 'task' : 'quiz';
      const existing = payload.id ? db.Assignments.find((a) => a.id === payload.id) : null;
      const record = {
        id: existing ? existing.id : makeId('asg'),
        course_id: payload.course_id,
        type,
        question,
        options: type === 'quiz' && Array.isArray(payload.options) ? payload.options : [],
        correct_answer: type === 'quiz' ? String(payload.correct_answer || '').trim() : '',
        points: Number(payload.points || 100)
      };
      if (existing) Object.assign(existing, record);
      else db.Assignments.push(record);
      saveLocalDb(db);
      return record;
    }

    case 'deleteAssignment': {
      requireAdminRole();
      db.Assignments = db.Assignments.filter((a) => a.id !== payload.id);
      saveLocalDb(db);
      return { id: payload.id };
    }

    case 'gradeSubmission': {
      requireAdminRole();
      const score = Number(payload.score);
      if (Number.isNaN(score) || score < 0 || score > 100) {
        throw new ApiError('Nilai harus antara 0 hingga 100.', 'VALIDATION_ERROR');
      }
      const sub = db.Submissions.find((s) => s.id === payload.submission_id);
      if (!sub) throw new ApiError('Data pengumpulan tidak ditemukan.', 'NOT_FOUND');
      sub.score = score;
      sub.feedback = String(payload.feedback || '').trim();
      saveLocalDb(db);
      return sub;
    }

    case 'saveAnnouncement': {
      requireAdminRole();
      const title = String(payload.title || '').trim();
      const message = String(payload.message || '').trim();
      if (!title || !message) {
        throw new ApiError('Judul dan pesan pengumuman wajib diisi.', 'VALIDATION_ERROR');
      }
      const existing = payload.id ? db.Announcements.find((a) => a.id === payload.id) : null;
      const record = {
        id: existing ? existing.id : makeId('ann'),
        title,
        message,
        is_active: payload.is_active !== undefined ? Boolean(payload.is_active) : true,
        created_at: existing ? existing.created_at : new Date().toISOString()
      };
      if (existing) Object.assign(existing, record);
      else db.Announcements.push(record);
      saveLocalDb(db);
      return record;
    }

    case 'toggleAnnouncement': {
      requireAdminRole();
      const target = db.Announcements.find((a) => a.id === payload.id);
      if (!target) throw new ApiError('Pengumuman tidak ditemukan.', 'NOT_FOUND');
      target.is_active = !target.is_active;
      saveLocalDb(db);
      return target;
    }

    case 'deleteAnnouncement': {
      requireAdminRole();
      db.Announcements = db.Announcements.filter((a) => a.id !== payload.id);
      saveLocalDb(db);
      return { id: payload.id };
    }

    case 'saveUser': {
      requireAdminRole();
      const name = String(payload.name || '').trim();
      const email = String(payload.email || '').trim().toLowerCase();
      const role = payload.role === 'admin' ? 'admin' : 'student';
      const className = String(payload.class_name || '').trim();
      const absen = String(payload.absen || '').trim();

      if (!name) {
        throw new ApiError('Nama wajib diisi.', 'VALIDATION_ERROR');
      }
      if (role === 'admin' && !email) {
        throw new ApiError('Email wajib diisi untuk admin.', 'VALIDATION_ERROR');
      }
      if (role === 'student' && (!className || !absen)) {
        throw new ApiError('Kelas dan nomor absen wajib diisi untuk siswa.', 'VALIDATION_ERROR');
      }

      const existing = payload.id ? db.Users.find((u) => u.id === payload.id) : null;
      if (email) {
        const dup = db.Users.find(
          (u) => String(u.email || '').toLowerCase() === email && u.id !== existing?.id
        );
        if (dup) throw new ApiError('Email sudah digunakan akun lain.', 'DUPLICATE_EMAIL');
      }

      if (role === 'student') {
        const targetClass = normalizeClassName(className);
        const targetAbsen = normalizeAbsen(absen);
        const dupStudent = db.Users.find(
          (u) =>
            u.role === 'student' &&
            normalizeClassName(u.class_name) === targetClass &&
            normalizeAbsen(u.absen) === targetAbsen &&
            u.id !== existing?.id
        );
        if (dupStudent) {
          throw new ApiError('Kelas dan nomor absen tersebut sudah terdaftar.', 'DUPLICATE_STUDENT');
        }
      }

      if (role === 'admin' && !existing && !payload.password) {
        throw new ApiError('Password wajib diisi untuk akun admin baru.', 'VALIDATION_ERROR');
      }

      const record = {
        id: existing ? existing.id : makeId('usr'),
        name,
        email,
        password: payload.password ? String(payload.password) : (existing?.password || ''),
        role,
        status: payload.status === 'inactive' ? 'inactive' : 'active',
        class_name: role === 'student' ? className.toUpperCase() : '',
        absen: role === 'student' ? absen : '',
        created_at: existing ? existing.created_at : new Date().toISOString()
      };
      if (existing) Object.assign(existing, record);
      else db.Users.push(record);
      saveLocalDb(db);
      return sanitizeLocalUser(record);
    }

    case 'resetUserPassword': {
      requireAdminRole();
      const target = db.Users.find((u) => u.id === payload.id);
      if (!target) throw new ApiError('Pengguna tidak ditemukan.', 'NOT_FOUND');
      if (!payload.new_password || String(payload.new_password).length < 4) {
        throw new ApiError('Password baru minimal 4 karakter.', 'VALIDATION_ERROR');
      }
      target.password = String(payload.new_password);
      saveLocalDb(db);
      return { id: target.id };
    }

    case 'deleteUser': {
      requireAdminRole();
      if (payload.id === activeUser.id) {
        throw new ApiError('Admin tidak dapat menghapus akunnya sendiri.', 'FORBIDDEN');
      }
      db.Users = db.Users.filter((u) => u.id !== payload.id);
      saveLocalDb(db);
      return { id: payload.id };
    }

    default:
      throw new ApiError(`Action tidak dikenal: ${action}`, 'BAD_ACTION');
  }
}
