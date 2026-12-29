/**
 * Google Apps Script Web App Backend - Spreadsheet-Backed LMS
 *
 * Cara Setup:
 * 1. Buat Google Spreadsheet baru, buka Extensions -> Apps Script.
 * 2. Salin seluruh isi file ini ke Code.gs.
 * 3. Jalankan fungsi setupSpreadsheet() sekali untuk membuat 6 tab & data awal.
 * 4. Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin Web App URL ke config.js (atau .env).
 */

const SHEET_NAMES = {
  USERS: 'Users',
  COURSES: 'Courses',
  PROGRESS: 'Progress',
  ASSIGNMENTS: 'Assignments',
  SUBMISSIONS: 'Submissions',
  ANNOUNCEMENTS: 'Announcements'
};

const SCHEMAS = {
  Users: ['id', 'name', 'email', 'password', 'role', 'status', 'class_name', 'absen', 'created_at'],
  Courses: ['id', 'title', 'category', 'description', 'youtube_embed_src', 'order_index', 'is_published', 'created_at'],
  Progress: ['id', 'user_id', 'course_id', 'is_completed', 'completed_at'],
  Assignments: ['id', 'course_id', 'type', 'question', 'options_json', 'correct_answer', 'points'],
  Submissions: ['id', 'assignment_id', 'user_id', 'answer', 'score', 'feedback', 'submitted_at'],
  Announcements: ['id', 'title', 'message', 'is_active', 'created_at']
};

const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 jam

function doGet() {
  ensureInitialSeed();
  return jsonResponse({
    ok: true,
    apiVersion: '2.1',
    service: 'Spreadsheet LMS API',
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  try {
    ensureInitialSeed();
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || '';
    const token = body.token || '';
    const payload = body.payload || {};

    if (action === 'login') {
      return jsonResponse(handleLogin(payload));
    }

    const session = verifySessionToken(token);
    if (!session) {
      return jsonResponse({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Sesi tidak valid atau sudah berakhir. Silakan login kembali.'
      });
    }

    // Pastikan akun masih ada dan aktif di sheet Users
    const activeUser = findUserById(session.userId);
    if (!activeUser || String(activeUser.status).toLowerCase() !== 'active') {
      return jsonResponse({
        ok: false,
        code: 'ACCOUNT_INACTIVE',
        error: 'Akun Anda sedang nonaktif. Hubungi admin/pengajar.'
      });
    }

    switch (action) {
      case 'bootstrap':
        return jsonResponse(handleBootstrap(activeUser));
      case 'toggleProgress':
        return jsonResponse(handleToggleProgress(activeUser, payload));
      case 'submitAssignment':
        return jsonResponse(handleSubmitAssignment(activeUser, payload));

      // --- ENDPOINT KHUSUS ADMIN ---
      case 'saveCourse':
        requireAdmin(activeUser);
        return jsonResponse(handleSaveCourse(payload));
      case 'deleteCourse':
        requireAdmin(activeUser);
        return jsonResponse(handleDeleteCourse(payload));
      case 'toggleCoursePublish':
        requireAdmin(activeUser);
        return jsonResponse(handleToggleCoursePublish(payload));
      case 'saveAssignment':
        requireAdmin(activeUser);
        return jsonResponse(handleSaveAssignment(payload));
      case 'deleteAssignment':
        requireAdmin(activeUser);
        return jsonResponse(handleDeleteAssignment(payload));
      case 'gradeSubmission':
        requireAdmin(activeUser);
        return jsonResponse(handleGradeSubmission(payload));
      case 'saveAnnouncement':
        requireAdmin(activeUser);
        return jsonResponse(handleSaveAnnouncement(payload));
      case 'toggleAnnouncement':
        requireAdmin(activeUser);
        return jsonResponse(handleToggleAnnouncement(payload));
      case 'deleteAnnouncement':
        requireAdmin(activeUser);
        return jsonResponse(handleDeleteAnnouncement(payload));
      case 'saveUser':
        requireAdmin(activeUser);
        return jsonResponse(handleSaveUser(payload));
      case 'resetUserPassword':
        requireAdmin(activeUser);
        return jsonResponse(handleResetUserPassword(payload));
      case 'deleteUser':
        requireAdmin(activeUser);
        return jsonResponse(handleDeleteUser(activeUser, payload));
      default:
        return jsonResponse({
          ok: false,
          code: 'BAD_ACTION',
          error: 'Action tidak dikenali: ' + action
        });
    }
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    const code = msg.indexOf('FORBIDDEN:') === 0 ? 'FORBIDDEN' : 'SERVER_ERROR';
    return jsonResponse({
      ok: false,
      code: code,
      error: msg.replace(/^FORBIDDEN:\s*/, '')
    });
  }
}

/* =========================================================
 * AUTENTIKASI & TOKEN
 * ========================================================= */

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

function handleLogin(payload) {
  const loginRole = String(payload.role || 'admin').trim().toLowerCase();

  if (loginRole === 'student') {
    return handleStudentQuickLogin(payload);
  }

  const email = String(payload.email || '').trim().toLowerCase();
  const password = String(payload.password || '');

  if (!email || !password) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Email dan password admin wajib diisi.' };
  }

  const users = readSheetAsObjects(SHEET_NAMES.USERS);
  const user = users.find(function (u) {
    return (
      String(u.role || '').toLowerCase() === 'admin' &&
      String(u.email || '').trim().toLowerCase() === email
    );
  });

  if (!user || !verifyPassword(password, String(user.password || ''))) {
    return { ok: false, code: 'INVALID_CREDENTIALS', error: 'Email atau password admin tidak sesuai.' };
  }

  if (String(user.status || '').toLowerCase() !== 'active') {
    return {
      ok: false,
      code: 'ACCOUNT_INACTIVE',
      error: 'Akun admin ini sedang nonaktif.'
    };
  }

  const expiresAt = Date.now() + SESSION_TTL_MS;
  const token = createSessionToken(user.id, user.role, expiresAt);

  return {
    ok: true,
    data: {
      token: token,
      expiresAt: expiresAt,
      user: sanitizeUser(user)
    }
  };
}

function handleStudentQuickLogin(payload) {
  const className = String(payload.class_name || payload.kelas || '').trim();
  const name = String(payload.name || '').trim();
  const absen = String(payload.absen || '').trim();

  if (!className || !name || !absen) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: 'Kelas, nama lengkap, dan nomor absen wajib diisi.'
    };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.USERS);
    const users = readSheetAsObjects(SHEET_NAMES.USERS);
    const targetClass = normalizeClassName(className);
    const targetAbsen = normalizeAbsen(absen);

    let student = users.find(function (u) {
      return (
        String(u.role || '').toLowerCase() === 'student' &&
        normalizeClassName(u.class_name) === targetClass &&
        normalizeAbsen(u.absen) === targetAbsen
      );
    });

    if (student) {
      if (String(student.status || '').toLowerCase() !== 'active') {
        return {
          ok: false,
          code: 'ACCOUNT_INACTIVE',
          error: 'Akun siswa ini sedang nonaktif. Hubungi admin/guru.'
        };
      }
    } else {
      student = {
        id: 'usr_' + Utilities.getUuid().slice(0, 8),
        name: name,
        email: '',
        password: '',
        role: 'student',
        status: 'active',
        class_name: className.toUpperCase(),
        absen: absen,
        created_at: new Date().toISOString()
      };
      appendObjectRow(sheet, SCHEMAS.Users, student);
    }

    const expiresAt = Date.now() + SESSION_TTL_MS;
    const token = createSessionToken(student.id, 'student', expiresAt);

    return {
      ok: true,
      data: {
        token: token,
        expiresAt: expiresAt,
        user: sanitizeUser(student)
      }
    };
  });
}

function requireAdmin(user) {
  if (String(user.role || '').toLowerCase() !== 'admin') {
    throw new Error('FORBIDDEN: Akses ditolak. Fitur ini hanya untuk admin.');
  }
}

function getSecretKey() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('LMS_TOKEN_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('LMS_TOKEN_SECRET', secret);
  }
  return secret;
}

function hashPassword(plainText) {
  const secret = getSecretKey();
  const raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    secret + '::' + plainText,
    Utilities.Charset.UTF_8
  );
  return 'sha256:' + bytesToHex(raw);
}

function verifyPassword(inputPassword, storedPassword) {
  if (!storedPassword) return false;
  if (storedPassword.indexOf('sha256:') === 0) {
    return hashPassword(inputPassword) === storedPassword;
  }
  return inputPassword === storedPassword;
}

function createSessionToken(userId, role, expiresAt) {
  const payload = Utilities.base64EncodeWebSafe(
    JSON.stringify({ userId: userId, role: role, expiresAt: expiresAt })
  );
  const sigBytes = Utilities.computeHmacSha256Signature(payload, getSecretKey());
  const signature = Utilities.base64EncodeWebSafe(sigBytes);
  return payload + '.' + signature;
}

function verifySessionToken(token) {
  if (!token || token.indexOf('.') === -1) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const payloadB64 = parts[0];
  const sigB64 = parts[1];
  const expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payloadB64, getSecretKey())
  );

  if (sigB64 !== expectedSig) return null;

  try {
    const json = Utilities.newBlob(Utilities.base64DecodeWebSafe(payloadB64)).getDataAsString();
    const parsed = JSON.parse(json);
    if (!parsed.userId || !parsed.expiresAt || Date.now() > Number(parsed.expiresAt)) {
      return null;
    }
    return parsed;
  } catch (err) {
    return null;
  }
}

/* =========================================================
 * BOOTSTRAP & DATA READER
 * ========================================================= */

function handleBootstrap(activeUser) {
  const isAdmin = String(activeUser.role).toLowerCase() === 'admin';

  let courses = readSheetAsObjects(SHEET_NAMES.COURSES).map(normalizeCourseRow);
  courses.sort(function (a, b) {
    return Number(a.order_index || 0) - Number(b.order_index || 0);
  });
  if (!isAdmin) {
    courses = courses.filter(function (c) {
      return c.is_published === true;
    });
  }

  let progress = readSheetAsObjects(SHEET_NAMES.PROGRESS).map(normalizeProgressRow);
  if (!isAdmin) {
    progress = progress.filter(function (p) {
      return p.user_id === activeUser.id;
    });
  }

  let assignments = readSheetAsObjects(SHEET_NAMES.ASSIGNMENTS).map(function (a) {
    const normalized = normalizeAssignmentRow(a);
    if (!isAdmin) {
      delete normalized.correct_answer;
    }
    return normalized;
  });

  let submissions = readSheetAsObjects(SHEET_NAMES.SUBMISSIONS).map(normalizeSubmissionRow);
  if (!isAdmin) {
    submissions = submissions.filter(function (s) {
      return s.user_id === activeUser.id;
    });
  }

  let announcements = readSheetAsObjects(SHEET_NAMES.ANNOUNCEMENTS).map(normalizeAnnouncementRow);
  if (!isAdmin) {
    announcements = announcements.filter(function (a) {
      return a.is_active === true;
    });
  }
  announcements.sort(function (a, b) {
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });

  const users = isAdmin
    ? readSheetAsObjects(SHEET_NAMES.USERS).map(sanitizeUser)
    : [];

  return {
    ok: true,
    data: {
      apiVersion: '2.1',
      user: sanitizeUser(activeUser),
      courses: courses,
      progress: progress,
      assignments: assignments,
      submissions: submissions,
      announcements: announcements,
      users: users,
      syncedAt: new Date().toISOString()
    }
  };
}

/* =========================================================
 * AKSI SISWA: PROGRESS & SUBMISSIONS
 * ========================================================= */

function handleToggleProgress(activeUser, payload) {
  const courseId = String(payload.course_id || '').trim();
  const isCompleted = toBool(payload.is_completed);
  if (!courseId) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'course_id wajib diisi.' };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.PROGRESS);
    const rows = readSheetAsObjects(SHEET_NAMES.PROGRESS);
    const existing = rows.find(function (r) {
      return r.user_id === activeUser.id && r.course_id === courseId;
    });

    const now = new Date().toISOString();
    const record = {
      id: existing ? existing.id : 'prg_' + Utilities.getUuid().slice(0, 8),
      user_id: activeUser.id,
      course_id: courseId,
      is_completed: isCompleted ? 'TRUE' : 'FALSE',
      completed_at: isCompleted ? now : ''
    };

    if (existing) {
      updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Progress, record);
    } else {
      appendObjectRow(sheet, SCHEMAS.Progress, record);
    }

    return { ok: true, data: normalizeProgressRow(record) };
  });
}

function handleSubmitAssignment(activeUser, payload) {
  const assignmentId = String(payload.assignment_id || '').trim();
  const answer = String(payload.answer || '').trim();

  if (!assignmentId || !answer) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Jawaban tidak boleh kosong.' };
  }

  return withLock(function () {
    const assignments = readSheetAsObjects(SHEET_NAMES.ASSIGNMENTS);
    const assignment = assignments.find(function (a) {
      return a.id === assignmentId;
    });

    if (!assignment) {
      return { ok: false, code: 'NOT_FOUND', error: 'Tugas/kuis tidak ditemukan.' };
    }

    let score = '';
    let feedback = '';
    if (String(assignment.type).toLowerCase() === 'quiz') {
      const points = Number(assignment.points || 100);
      const isCorrect = answer.toLowerCase() === String(assignment.correct_answer || '').trim().toLowerCase();
      score = isCorrect ? points : 0;
      feedback = isCorrect ? 'Jawaban benar!' : 'Jawaban kurang tepat. Kunci: ' + assignment.correct_answer;
    }

    const sheet = getSheet(SHEET_NAMES.SUBMISSIONS);
    const submissions = readSheetAsObjects(SHEET_NAMES.SUBMISSIONS);
    const existing = submissions.find(function (s) {
      return s.assignment_id === assignmentId && s.user_id === activeUser.id;
    });

    const record = {
      id: existing ? existing.id : 'sub_' + Utilities.getUuid().slice(0, 8),
      assignment_id: assignmentId,
      user_id: activeUser.id,
      answer: answer,
      score: score,
      feedback: feedback,
      submitted_at: new Date().toISOString()
    };

    if (existing) {
      updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Submissions, record);
    } else {
      appendObjectRow(sheet, SCHEMAS.Submissions, record);
    }

    return { ok: true, data: normalizeSubmissionRow(record) };
  });
}

/* =========================================================
 * AKSI ADMIN: COURSES, ASSIGNMENTS, GRADING, ANNOUNCEMENTS, USERS
 * ========================================================= */

function handleSaveCourse(payload) {
  const title = String(payload.title || '').trim();
  const embedSrc = String(payload.youtube_embed_src || '').trim();
  if (!title || !embedSrc) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Judul materi dan URL YouTube wajib diisi.' };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.COURSES);
    const rows = readSheetAsObjects(SHEET_NAMES.COURSES);
    const existing = payload.id
      ? rows.find(function (r) { return r.id === payload.id; })
      : null;

    const record = {
      id: existing ? existing.id : 'crs_' + Utilities.getUuid().slice(0, 8),
      title: title,
      category: String(payload.category || 'Umum').trim(),
      description: String(payload.description || '').trim(),
      youtube_embed_src: embedSrc,
      order_index: Number(payload.order_index || rows.length + 1),
      is_published: toBool(payload.is_published) ? 'TRUE' : 'FALSE',
      created_at: existing ? existing.created_at : new Date().toISOString()
    };

    if (existing) {
      updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Courses, record);
    } else {
      appendObjectRow(sheet, SCHEMAS.Courses, record);
    }

    return { ok: true, data: normalizeCourseRow(record) };
  });
}

function handleDeleteCourse(payload) {
  const id = String(payload.id || '').trim();
  if (!id) return { ok: false, code: 'VALIDATION_ERROR', error: 'ID materi wajib diisi.' };

  return withLock(function () {
    const deleted = deleteRowById(SHEET_NAMES.COURSES, id);
    if (!deleted) return { ok: false, code: 'NOT_FOUND', error: 'Materi tidak ditemukan.' };
    return { ok: true, data: { id: id } };
  });
}

function handleToggleCoursePublish(payload) {
  const id = String(payload.id || '').trim();
  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.COURSES);
    const rows = readSheetAsObjects(SHEET_NAMES.COURSES);
    const existing = rows.find(function (r) { return r.id === id; });
    if (!existing) return { ok: false, code: 'NOT_FOUND', error: 'Materi tidak ditemukan.' };

    existing.is_published = toBool(existing.is_published) ? 'FALSE' : 'TRUE';
    updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Courses, existing);
    return { ok: true, data: normalizeCourseRow(existing) };
  });
}

function handleSaveAssignment(payload) {
  const courseId = String(payload.course_id || '').trim();
  const type = String(payload.type || 'quiz').toLowerCase() === 'task' ? 'task' : 'quiz';
  const question = String(payload.question || '').trim();

  if (!courseId || !question) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Materi dan pertanyaan/instruksi wajib diisi.' };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.ASSIGNMENTS);
    const rows = readSheetAsObjects(SHEET_NAMES.ASSIGNMENTS);
    const existing = payload.id
      ? rows.find(function (r) { return r.id === payload.id; })
      : null;

    const optionsArr = Array.isArray(payload.options) ? payload.options : [];
    const record = {
      id: existing ? existing.id : 'asg_' + Utilities.getUuid().slice(0, 8),
      course_id: courseId,
      type: type,
      question: question,
      options_json: type === 'quiz' ? JSON.stringify(optionsArr) : '[]',
      correct_answer: type === 'quiz' ? String(payload.correct_answer || '').trim() : '',
      points: Number(payload.points || 100)
    };

    if (existing) {
      updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Assignments, record);
    } else {
      appendObjectRow(sheet, SCHEMAS.Assignments, record);
    }

    return { ok: true, data: normalizeAssignmentRow(record) };
  });
}

function handleDeleteAssignment(payload) {
  const id = String(payload.id || '').trim();
  return withLock(function () {
    const deleted = deleteRowById(SHEET_NAMES.ASSIGNMENTS, id);
    if (!deleted) return { ok: false, code: 'NOT_FOUND', error: 'Tugas/kuis tidak ditemukan.' };
    return { ok: true, data: { id: id } };
  });
}

function handleGradeSubmission(payload) {
  const submissionId = String(payload.submission_id || '').trim();
  const score = Number(payload.score);
  const feedback = String(payload.feedback || '').trim();

  if (!submissionId || isNaN(score) || score < 0 || score > 100) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Nilai harus berupa angka 0 - 100.' };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.SUBMISSIONS);
    const rows = readSheetAsObjects(SHEET_NAMES.SUBMISSIONS);
    const existing = rows.find(function (r) { return r.id === submissionId; });
    if (!existing) return { ok: false, code: 'NOT_FOUND', error: 'Pengumpulan tidak ditemukan.' };

    existing.score = score;
    existing.feedback = feedback;
    updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Submissions, existing);
    return { ok: true, data: normalizeSubmissionRow(existing) };
  });
}

function handleSaveAnnouncement(payload) {
  const title = String(payload.title || '').trim();
  const message = String(payload.message || '').trim();
  if (!title || !message) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Judul dan isi pengumuman wajib diisi.' };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.ANNOUNCEMENTS);
    const rows = readSheetAsObjects(SHEET_NAMES.ANNOUNCEMENTS);
    const existing = payload.id
      ? rows.find(function (r) { return r.id === payload.id; })
      : null;

    const record = {
      id: existing ? existing.id : 'ann_' + Utilities.getUuid().slice(0, 8),
      title: title,
      message: message,
      is_active: toBool(payload.is_active !== undefined ? payload.is_active : true) ? 'TRUE' : 'FALSE',
      created_at: existing ? existing.created_at : new Date().toISOString()
    };

    if (existing) {
      updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Announcements, record);
    } else {
      appendObjectRow(sheet, SCHEMAS.Announcements, record);
    }

    return { ok: true, data: normalizeAnnouncementRow(record) };
  });
}

function handleToggleAnnouncement(payload) {
  const id = String(payload.id || '').trim();
  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.ANNOUNCEMENTS);
    const rows = readSheetAsObjects(SHEET_NAMES.ANNOUNCEMENTS);
    const existing = rows.find(function (r) { return r.id === id; });
    if (!existing) return { ok: false, code: 'NOT_FOUND', error: 'Pengumuman tidak ditemukan.' };

    existing.is_active = toBool(existing.is_active) ? 'FALSE' : 'TRUE';
    updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Announcements, existing);
    return { ok: true, data: normalizeAnnouncementRow(existing) };
  });
}

function handleDeleteAnnouncement(payload) {
  const id = String(payload.id || '').trim();
  return withLock(function () {
    const deleted = deleteRowById(SHEET_NAMES.ANNOUNCEMENTS, id);
    if (!deleted) return { ok: false, code: 'NOT_FOUND', error: 'Pengumuman tidak ditemukan.' };
    return { ok: true, data: { id: id } };
  });
}

function handleSaveUser(payload) {
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const role = String(payload.role || 'student').toLowerCase() === 'admin' ? 'admin' : 'student';
  const status = String(payload.status || 'active').toLowerCase() === 'inactive' ? 'inactive' : 'active';
  const className = String(payload.class_name || '').trim();
  const absen = String(payload.absen || '').trim();

  if (!name) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Nama wajib diisi.' };
  }

  if (role === 'admin' && !email) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Email wajib diisi untuk akun admin.' };
  }

  if (role === 'student' && (!className || !absen)) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Kelas dan nomor absen wajib diisi untuk siswa.' };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.USERS);
    const rows = readSheetAsObjects(SHEET_NAMES.USERS);
    const existing = payload.id
      ? rows.find(function (r) { return r.id === payload.id; })
      : null;

    if (email) {
      const duplicateEmail = rows.find(function (r) {
        return String(r.email || '').trim().toLowerCase() === email && (!existing || r.id !== existing.id);
      });
      if (duplicateEmail) {
        return { ok: false, code: 'DUPLICATE_EMAIL', error: 'Email sudah terdaftar.' };
      }
    }

    if (role === 'student') {
      const targetClass = normalizeClassName(className);
      const targetAbsen = normalizeAbsen(absen);
      const dupStudent = rows.find(function (r) {
        return (
          String(r.role || '').toLowerCase() === 'student' &&
          normalizeClassName(r.class_name) === targetClass &&
          normalizeAbsen(r.absen) === targetAbsen &&
          (!existing || r.id !== existing.id)
        );
      });
      if (dupStudent) {
        return { ok: false, code: 'DUPLICATE_STUDENT', error: 'Kelas dan nomor absen tersebut sudah terdaftar.' };
      }
    }

    if (role === 'admin' && !existing && !payload.password) {
      return { ok: false, code: 'VALIDATION_ERROR', error: 'Password wajib diisi untuk akun admin baru.' };
    }

    const record = {
      id: existing ? existing.id : 'usr_' + Utilities.getUuid().slice(0, 8),
      name: name,
      email: email,
      password: payload.password
        ? hashPassword(String(payload.password))
        : (existing ? existing.password : ''),
      role: role,
      status: status,
      class_name: role === 'student' ? className.toUpperCase() : '',
      absen: role === 'student' ? absen : '',
      created_at: existing ? existing.created_at : new Date().toISOString()
    };

    if (existing) {
      updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Users, record);
    } else {
      appendObjectRow(sheet, SCHEMAS.Users, record);
    }

    return { ok: true, data: sanitizeUser(record) };
  });
}

function handleResetUserPassword(payload) {
  const id = String(payload.id || '').trim();
  const newPassword = String(payload.new_password || '');
  if (!id || newPassword.length < 4) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Password baru minimal 4 karakter.' };
  }

  return withLock(function () {
    const sheet = getSheet(SHEET_NAMES.USERS);
    const rows = readSheetAsObjects(SHEET_NAMES.USERS);
    const existing = rows.find(function (r) { return r.id === id; });
    if (!existing) return { ok: false, code: 'NOT_FOUND', error: 'Pengguna tidak ditemukan.' };

    existing.password = hashPassword(newPassword);
    updateRowByIndex(sheet, existing._rowIndex, SCHEMAS.Users, existing);
    return { ok: true, data: { id: id } };
  });
}

function handleDeleteUser(activeUser, payload) {
  const id = String(payload.id || '').trim();
  if (id === activeUser.id) {
    return { ok: false, code: 'FORBIDDEN', error: 'Admin tidak dapat menghapus akunnya sendiri.' };
  }

  return withLock(function () {
    const deleted = deleteRowById(SHEET_NAMES.USERS, id);
    if (!deleted) return { ok: false, code: 'NOT_FOUND', error: 'Pengguna tidak ditemukan.' };
    return { ok: true, data: { id: id } };
  });
}

/* =========================================================
 * HELPER SPREADSHEET & SERIALIZER
 * ========================================================= */

function getSheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  ensureSheetSchema(sheet, SCHEMAS[name]);
  return sheet;
}

function ensureSheetSchema(sheet, defaultSchema) {
  if (!defaultSchema || defaultSchema.length === 0) return [];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(defaultSchema);
    return defaultSchema.slice();
  }
  const lastCol = sheet.getLastColumn();
  const existing = lastCol > 0
    ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); })
    : [];
  const missing = defaultSchema.filter(function (col) {
    return existing.indexOf(col) === -1;
  });
  if (missing.length > 0) {
    sheet.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
    return existing.concat(missing);
  }
  return existing;
}

function readSheetAsObjects(name) {
  const sheet = getSheet(name);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(function (h) { return String(h).trim(); });
  const results = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (row.join('').trim() === '') continue;
    var obj = { _rowIndex: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j];
    }
    results.push(obj);
  }
  return results;
}

function appendObjectRow(sheet, schema, obj) {
  const headers = ensureSheetSchema(sheet, schema);
  const row = headers.map(function (col) {
    return obj[col] !== undefined ? obj[col] : '';
  });
  sheet.appendRow(row);
}

function updateRowByIndex(sheet, rowIndex, schema, obj) {
  const headers = ensureSheetSchema(sheet, schema);
  const row = headers.map(function (col) {
    return obj[col] !== undefined ? obj[col] : '';
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row]);
}

function deleteRowById(sheetName, id) {
  const sheet = getSheet(sheetName);
  const rows = readSheetAsObjects(sheetName);
  const target = rows.find(function (r) { return r.id === id; });
  if (!target) return false;
  sheet.deleteRow(target._rowIndex);
  return true;
}

function findUserById(id) {
  const users = readSheetAsObjects(SHEET_NAMES.USERS);
  return users.find(function (u) { return u.id === id; }) || null;
}

function sanitizeUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email || '',
    role: String(u.role || 'student').toLowerCase(),
    status: String(u.status || 'active').toLowerCase(),
    class_name: u.class_name || '',
    absen: u.absen || '',
    created_at: u.created_at
  };
}

function normalizeCourseRow(c) {
  return {
    id: c.id,
    title: c.title,
    category: c.category || 'Umum',
    description: c.description || '',
    youtube_embed_src: c.youtube_embed_src || '',
    order_index: Number(c.order_index || 0),
    is_published: toBool(c.is_published),
    created_at: c.created_at || ''
  };
}

function normalizeProgressRow(p) {
  return {
    id: p.id,
    user_id: p.user_id,
    course_id: p.course_id,
    is_completed: toBool(p.is_completed),
    completed_at: p.completed_at || ''
  };
}

function normalizeAssignmentRow(a) {
  var options = [];
  try {
    options = a.options_json ? JSON.parse(a.options_json) : [];
  } catch (err) {
    options = [];
  }
  return {
    id: a.id,
    course_id: a.course_id,
    type: String(a.type || 'quiz').toLowerCase(),
    question: a.question,
    options: Array.isArray(options) ? options : [],
    correct_answer: a.correct_answer || '',
    points: Number(a.points || 100)
  };
}

function normalizeSubmissionRow(s) {
  return {
    id: s.id,
    assignment_id: s.assignment_id,
    user_id: s.user_id,
    answer: s.answer || '',
    score: s.score === '' || s.score === null || s.score === undefined ? null : Number(s.score),
    feedback: s.feedback || '',
    submitted_at: s.submitted_at || ''
  };
}

function normalizeAnnouncementRow(a) {
  return {
    id: a.id,
    title: a.title || '',
    message: a.message || '',
    is_active: toBool(a.is_active),
    created_at: a.created_at || ''
  };
}

function toBool(val) {
  if (typeof val === 'boolean') return val;
  return String(val).trim().toUpperCase() === 'TRUE';
}

function withLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function bytesToHex(bytes) {
  return bytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* =========================================================
 * INISIALISASI TAB & DATA AWAL (JALANKAN SEKALI MANUAL)
 * ========================================================= */

function ensureInitialSeed() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('LMS_SEEDED_V2') === 'done') {
    return;
  }
  return withLock(function () {
    if (props.getProperty('LMS_SEEDED_V2') === 'done') {
      return;
    }
    setupSpreadsheet();
    props.setProperty('LMS_SEEDED_V2', 'done');
  });
}

function setupSpreadsheet() {
  Object.keys(SCHEMAS).forEach(function (tabName) {
    getSheet(tabName);
  });

  const now = new Date().toISOString();
  const existingUsers = readSheetAsObjects(SHEET_NAMES.USERS);
  const hasAdmin = existingUsers.some(function (u) {
    return String(u.role || '').toLowerCase() === 'admin';
  });

  if (!hasAdmin) {
    const usersSheet = getSheet(SHEET_NAMES.USERS);
    appendObjectRow(usersSheet, SCHEMAS.Users, {
      id: 'usr_admin01',
      name: 'Budi Pengajar',
      email: 'admin@lms.id',
      password: hashPassword('admin123'),
      role: 'admin',
      status: 'active',
      class_name: '',
      absen: '',
      created_at: now
    });
  }

  if (existingUsers.length === 0) {
    const usersSheet = getSheet(SHEET_NAMES.USERS);
    appendObjectRow(usersSheet, SCHEMAS.Users, {
      id: 'usr_std01',
      name: 'Siti Siswa',
      email: '',
      password: '',
      role: 'student',
      status: 'active',
      class_name: '5A',
      absen: '01',
      created_at: now
    });
  }

  if (readSheetAsObjects(SHEET_NAMES.COURSES).length === 0) {
    const coursesSheet = getSheet(SHEET_NAMES.COURSES);
    appendObjectRow(coursesSheet, SCHEMAS.Courses, {
      id: 'crs_01',
      title: 'Mengenal Dunia Animasi 3D & Media Pembelajaran',
      category: 'MODUL 01',
      description: 'Pokok Bahasan:\n1. Pengertian Animasi 3D (Tiga Dimensi): objek digital yang memiliki panjang, lebar, dan kedalaman/volume.\n2. Perbedaan Visual 2D vs 3D: objek 3D dapat diputar dan diamati dari berbagai sudut pandang.\n3. Manfaat Animasi 3D dalam Pembelajaran: membantu memahami bangun ruang, tata surya, dan anatomi secara interaktif.',
      youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
      order_index: 1,
      is_published: 'TRUE',
      created_at: now
    });
    appendObjectRow(coursesSheet, SCHEMAS.Courses, {
      id: 'crs_02',
      title: 'Pemodelan Geometri Dasar (Primitives) & Ruang 3D',
      category: 'MODUL 02',
      description: 'Pokok Bahasan:\n1. Bentuk Primitif 3D: Kubus (Cube), Bola (Sphere), Silinder (Cylinder), dan Kerucut (Cone) sebagai bahan dasar model.\n2. Mengenal Sumbu Koordinat X, Y, dan Z dalam ruang kerja 3D.\n3. Transformasi Dasar: memindahkan (Move), memutar (Rotate), dan mengubah ukuran (Scale) objek.',
      youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
      order_index: 2,
      is_published: 'TRUE',
      created_at: now
    });
    appendObjectRow(coursesSheet, SCHEMAS.Courses, {
      id: 'crs_03',
      title: 'Pewarnaan (Texturing), Pencahayaan & Rigging Karakter',
      category: 'MODUL 03',
      description: 'Pokok Bahasan:\n1. Texturing & Warna Edukatif: memberi warna cerah dan corak permukaan agar materi mudah diingat.\n2. Pencahayaan Dasar (Lighting): mengatur arah cahaya agar bentuk 3D terlihat jelas.\n3. Prinsip Rigging & Keyframe: memasang kerangka tulang digital pada karakter agar dapat bergerak.',
      youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
      order_index: 3,
      is_published: 'TRUE',
      created_at: now
    });
    appendObjectRow(coursesSheet, SCHEMAS.Courses, {
      id: 'crs_04',
      title: 'Publikasi Media Pembelajaran Interaktif & Evaluasi',
      category: 'MODUL 04',
      description: 'Pokok Bahasan:\n1. Integrasi Video & Objek 3D ke Web LMS agar mudah diakses siswa melalui browser.\n2. Menyusun Pertanyaan Kuis & Tugas Refleksi untuk mengukur pemahaman siswa.\n3. Uji Coba & Umpan Balik: mengevaluasi kejelasan audio, visual, dan alur belajar siswa.',
      youtube_embed_src: 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV',
      order_index: 4,
      is_published: 'TRUE',
      created_at: now
    });
  }

  if (readSheetAsObjects(SHEET_NAMES.ASSIGNMENTS).length === 0) {
    const asgSheet = getSheet(SHEET_NAMES.ASSIGNMENTS);
    appendObjectRow(asgSheet, SCHEMAS.Assignments, {
      id: 'asg_01',
      course_id: 'crs_01',
      type: 'quiz',
      question: 'Apa keunggulan utama objek 3D dibandingkan gambar 2D dalam media pembelajaran?',
      options_json: JSON.stringify([
        'Hanya memiliki panjang dan lebar',
        'Memiliki volume/kedalaman dan dapat diputar dari berbagai sudut',
        'Tidak memerlukan perangkat komputer',
        'Hanya bisa dicetak di kertas'
      ]),
      correct_answer: 'Memiliki volume/kedalaman dan dapat diputar dari berbagai sudut',
      points: 100
    });
    appendObjectRow(asgSheet, SCHEMAS.Assignments, {
      id: 'asg_02',
      course_id: 'crs_02',
      type: 'quiz',
      question: 'Manakah yang termasuk bentuk geometri dasar (Primitives) pembangun objek 3D?',
      options_json: JSON.stringify([
        'Kubus, Bola, dan Silinder',
        'Teks dan Paragraf',
        'Audio MP3',
        'Tinta Cetak'
      ]),
      correct_answer: 'Kubus, Bola, dan Silinder',
      points: 100
    });
    appendObjectRow(asgSheet, SCHEMAS.Assignments, {
      id: 'asg_03',
      course_id: 'crs_02',
      type: 'task',
      question: 'Tuliskan 3 benda di sekitar Anda beserta bentuk primitif 3D yang mewakilinya (contoh: kaleng minuman = silinder).',
      options_json: '[]',
      correct_answer: '',
      points: 100
    });
    appendObjectRow(asgSheet, SCHEMAS.Assignments, {
      id: 'asg_04',
      course_id: 'crs_03',
      type: 'quiz',
      question: 'Proses memasang kerangka/tulang digital pada karakter 3D agar bisa digerakkan disebut...',
      options_json: JSON.stringify(['Rigging', 'Deleting', 'Printing', 'Compiling']),
      correct_answer: 'Rigging',
      points: 100
    });
    appendObjectRow(asgSheet, SCHEMAS.Assignments, {
      id: 'asg_05',
      course_id: 'crs_04',
      type: 'task',
      question: 'Tuliskan ide media pembelajaran interaktif berbasis video/3D yang ingin Anda buat beserta target mata pelajarannya.',
      options_json: '[]',
      correct_answer: '',
      points: 100
    });
  }

  if (readSheetAsObjects(SHEET_NAMES.ANNOUNCEMENTS).length === 0) {
    const annSheet = getSheet(SHEET_NAMES.ANNOUNCEMENTS);
    appendObjectRow(annSheet, SCHEMAS.Announcements, {
      id: 'ann_01',
      title: 'Selamat Datang di Semester Baru',
      message: 'Silakan tonton materi Modul 01, tandai selesai, dan kerjakan kuis evaluasi sebelum akhir pekan.',
      is_active: 'TRUE',
      created_at: now
    });
  }
}
