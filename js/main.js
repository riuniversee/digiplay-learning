import { clearSession, getSession, GUEST_USER, isAdminRole } from './lib/auth.js';
import { parseYouTubeEmbedUrl, renderYouTubeIframe } from './lib/youtube.js';
import { callApi } from './services/api.js';
import {
  applyBootstrapData,
  getState,
  navigateTo,
  openCourseDetail,
  setState,
  showToast,
  subscribe
} from './state/store.js';
import { renderSidebar } from './components/Sidebar.js';
import { renderBankSoalView, renderRuangGuruSidebar, renderRuangGuruView } from './components/RuangGuruViews.js';
import { renderKelasDigitalView } from './components/KelasDigitalView.js';
import { renderTopbar } from './components/Topbar.js';
import { renderHeroBanner } from './components/HeroBanner.js';
import { renderMetricCards } from './components/MetricCards.js';
import { renderAnnouncementBanner, renderCourseGrid } from './components/CourseGrid.js';
import { renderCoursePlayer, renderDashboardVideoSection } from './components/CoursePlayer.js';
import {
  renderAdminGradingView,
  renderStudentAssignmentsView,
  renderStudentGradesView
} from './components/GradesView.js';
import {
  renderAdminAnnouncementsView,
  renderAdminCoursesView,
  renderAdminUsersView
} from './components/AdminViews.js';

const session = getSession();
const defaultView = document.body?.dataset?.defaultView || 'overview';
setState({ user: session ? session.user : GUEST_USER, activeView: defaultView });

const sidebarEl = document.getElementById('app-sidebar');
const backdropEl = document.getElementById('sidebar-backdrop');
const topbarEl = document.getElementById('app-topbar');
const contentEl = document.getElementById('app-content');
const toastEl = document.getElementById('app-toast');

function renderActiveView(state) {
  const admin = isAdminRole(state.user);

  switch (state.activeView) {
    case 'overview':
      return `
        ${!admin ? renderAnnouncementBanner(state) : ''}
        ${renderHeroBanner(state)}
        ${renderMetricCards(state)}
        ${renderDashboardVideoSection(state)}
        ${renderCourseGrid(state, admin ? 'Pratinjau Semua Kelas' : 'Daftar Seluruh Kelas')}
      `;
    case 'my-courses':
      return renderCourseGrid(state, 'Kelas Saya');
    case 'course-detail':
      return renderCoursePlayer(state);
    case 'kelas-digital':
      return renderKelasDigitalView(state);
    case 'bank-soal':
      return renderBankSoalView(state);
    case 'assignments':
      return renderStudentAssignmentsView(state);
    case 'grades':
      return renderStudentGradesView(state);
    case 'admin-courses':
      return renderAdminCoursesView(state);
    case 'admin-users':
      return renderAdminUsersView(state);
    case 'admin-grading':
      return renderAdminGradingView(state);
    case 'admin-announcements':
      return renderAdminAnnouncementsView(state);
    case 'guru-beranda':
    case 'guru-pendahuluan':
    case 'guru-materi':
    case 'guru-game':
    case 'guru-project':
    case 'guru-evaluasi':
    case 'guru-bank-soal':
    case 'guru-cbt':
      return renderRuangGuruView(state);
    default:
      return renderHeroBanner(state);
  }
}

function renderApp(state) {
  if (!state.user) return;

  const isGuru = state.isRuangGuru || state.activeView.startsWith('guru-');
  sidebarEl.innerHTML = isGuru ? renderRuangGuruSidebar(state) : renderSidebar(state);
  sidebarEl.classList.toggle('ruang-guru', isGuru);
  sidebarEl.classList.toggle('open', state.isSidebarOpen);
  backdropEl.classList.toggle('open', state.isSidebarOpen);

  topbarEl.innerHTML = renderTopbar(state);
  contentEl.innerHTML = renderActiveView(state);

  if (state.toast) {
    toastEl.textContent = state.toast.message;
    toastEl.className = `toast ${state.toast.type || 'info'}`;
  } else {
    toastEl.className = 'toast hidden';
  }
}

async function syncData(silent = false) {
  setState({ isSyncing: true });
  try {
    const data = await callApi('bootstrap');
    applyBootstrapData(data);
    if (!silent) {
      showToast('Data berhasil disinkronkan.');
    } else if (
      !data.apiVersion &&
      window.__LMS_CONFIG__?.GAS_WEB_APP_URL &&
      Array.isArray(data.courses) &&
      data.courses.length === 0
    ) {
      showToast(
        'Apps Script Web App perlu di-deploy ulang ke versi baru (Code.gs terbaru) agar materi & kolom kelas/absen aktif.',
        'error'
      );
    }
  } catch (err) {
    showToast(err.message || 'Gagal menyinkronkan data.', 'error');
    if (err.code === 'UNAUTHORIZED' || err.code === 'ACCOUNT_INACTIVE') {
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 900);
    }
  } finally {
    setState({ isSyncing: false });
  }
}

async function runMutation(action, payload, successMessage, afterSuccess) {
  setState({ isSubmitting: true });
  try {
    const res = await callApi(action, payload);
    if (afterSuccess) afterSuccess(res);
    await syncData(true);
    if (successMessage) showToast(successMessage);
  } catch (err) {
    showToast(err.message || 'Operasi gagal dijalankan.', 'error');
  } finally {
    setState({ isSubmitting: false });
  }
}

/* =========================================================
 * EVENT DELEGATION
 * ========================================================= */

document.addEventListener('click', async (event) => {
  const target = event.target;

  if (target === backdropEl) {
    setState({ isSidebarOpen: false });
    return;
  }

  const navBtn = target.closest('[data-nav-view]');
  if (navBtn) {
    navigateTo(navBtn.dataset.navView, { searchQuery: '' });
    return;
  }

  const openCourseBtn = target.closest('[data-open-course]');
  if (openCourseBtn) {
    openCourseDetail(openCourseBtn.dataset.openCourse);
    return;
  }

  const selectVideoBtn = target.closest('[data-select-dashboard-video]');
  if (selectVideoBtn) {
    setState({ selectedCourseId: selectVideoBtn.dataset.selectDashboardVideo });
    const videoSec = document.getElementById('dashboard-video-section');
    if (videoSec) {
      videoSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return;
  }

  const filterBtn = target.closest('[data-filter-courses]');
  if (filterBtn) {
    setState({ filterStatus: filterBtn.dataset.filterCourses });
    return;
  }

  const dismissBtn = target.closest('[data-dismiss-announcement]');
  if (dismissBtn) {
    setState({ dismissedAnnouncementId: dismissBtn.dataset.dismissAnnouncement });
    return;
  }

  const actionBtn = target.closest('[data-action]');
  if (actionBtn) {
    const action = actionBtn.dataset.action;
    if (action === 'toggle-sidebar') {
      setState({ isSidebarOpen: !getState().isSidebarOpen });
      return;
    }
    if (action === 'sync-data') {
      await syncData(false);
      return;
    }
    if (action === 'go-login') {
      window.location.href = 'index.html';
      return;
    }
    if (action === 'logout') {
      clearSession();
      window.location.href = 'dashboard.html';
      return;
    }
    if (action === 'toggle-progress') {
      if (getState().user?.role === 'guest') {
        showToast('Silakan login sebagai Siswa terlebih dahulu untuk menyimpan progres.', 'error');
        return;
      }
      const courseId = actionBtn.dataset.courseId;
      const nextCompleted = actionBtn.dataset.nextCompleted === 'true';
      await runMutation(
        'toggleProgress',
        { course_id: courseId, is_completed: nextCompleted },
        nextCompleted ? 'Materi ditandai selesai!' : 'Status selesai dibatalkan.'
      );
      return;
    }
    if (action === 'cancel-edit-course') {
      setState({ editingCourseId: null });
      return;
    }
    if (action === 'cancel-edit-user') {
      setState({ editingUserId: null });
      return;
    }
    if (action === 'exit-ruang-guru') {
      navigateTo('overview', { isRuangGuru: false });
      return;
    }
    if (action === 'open-add-soal') {
      setState({ bankSoalModalOpen: true, editingBankSoalId: null });
      return;
    }
    if (action === 'close-soal-modal') {
      setState({ bankSoalModalOpen: false, editingBankSoalId: null });
      return;
    }
  }

  const editSoalBtn = target.closest('[data-edit-soal]');
  if (editSoalBtn) {
    setState({ bankSoalModalOpen: true, editingBankSoalId: editSoalBtn.dataset.editSoal });
    return;
  }

  const deleteSoalBtn = target.closest('[data-delete-soal]');
  if (deleteSoalBtn) {
    if (!window.confirm('Hapus soal ini dari Bank Soal?')) return;
    const id = deleteSoalBtn.dataset.deleteSoal;
    setState({ bankSoalList: getState().bankSoalList.filter((s) => s.id !== id) });
    showToast('Soal berhasil dihapus.');
    return;
  }

  const practiceBtn = target.closest('[data-practice-soal]');
  if (practiceBtn) {
    const soalId = practiceBtn.dataset.practiceSoal;
    const answer = practiceBtn.dataset.practiceAnswer;
    setState({
      bankSoalAnswers: {
        ...(getState().bankSoalAnswers || {}),
        [soalId]: answer
      }
    });
    return;
  }

  // --- AKSI ADMIN ---
  const editCourseBtn = target.closest('[data-edit-course]');
  if (editCourseBtn) {
    setState({ editingCourseId: editCourseBtn.dataset.editCourse });
    return;
  }

  const togglePublishBtn = target.closest('[data-toggle-publish]');
  if (togglePublishBtn) {
    await runMutation(
      'toggleCoursePublish',
      { id: togglePublishBtn.dataset.togglePublish },
      'Status publikasi materi diperbarui.'
    );
    return;
  }

  const deleteCourseBtn = target.closest('[data-delete-course]');
  if (deleteCourseBtn) {
    if (!window.confirm('Yakin ingin menghapus materi ini?')) return;
    await runMutation(
      'deleteCourse',
      { id: deleteCourseBtn.dataset.deleteCourse },
      'Materi berhasil dihapus.'
    );
    return;
  }

  const deleteAsgBtn = target.closest('[data-delete-assignment]');
  if (deleteAsgBtn) {
    if (!window.confirm('Hapus kuis/tugas ini?')) return;
    await runMutation(
      'deleteAssignment',
      { id: deleteAsgBtn.dataset.deleteAssignment },
      'Evaluasi berhasil dihapus.'
    );
    return;
  }

  const editUserBtn = target.closest('[data-edit-user]');
  if (editUserBtn) {
    setState({ editingUserId: editUserBtn.dataset.editUser });
    return;
  }

  const resetPwdBtn = target.closest('[data-reset-password]');
  if (resetPwdBtn) {
    const newPassword = window.prompt('Masukkan password baru (minimal 4 karakter):');
    if (!newPassword) return;
    await runMutation(
      'resetUserPassword',
      { id: resetPwdBtn.dataset.resetPassword, new_password: newPassword },
      'Password pengguna berhasil direset.'
    );
    return;
  }

  const deleteUserBtn = target.closest('[data-delete-user]');
  if (deleteUserBtn) {
    if (!window.confirm('Hapus akun pengguna ini secara permanen?')) return;
    await runMutation(
      'deleteUser',
      { id: deleteUserBtn.dataset.deleteUser },
      'Pengguna berhasil dihapus.'
    );
    return;
  }

  const toggleAnnBtn = target.closest('[data-toggle-announcement]');
  if (toggleAnnBtn) {
    await runMutation(
      'toggleAnnouncement',
      { id: toggleAnnBtn.dataset.toggleAnnouncement },
      'Status pengumuman diperbarui.'
    );
    return;
  }

  const deleteAnnBtn = target.closest('[data-delete-announcement]');
  if (deleteAnnBtn) {
    if (!window.confirm('Hapus pengumuman ini?')) return;
    await runMutation(
      'deleteAnnouncement',
      { id: deleteAnnBtn.dataset.deleteAnnouncement },
      'Pengumuman dihapus.'
    );
  }
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (target.dataset.action === 'search-courses') {
    const pos = target.selectionStart;
    setState({ searchQuery: target.value });
    // Pulihkan fokus ke input pencarian setelah render ulang
    const nextInput = document.querySelector('[data-action="search-courses"]');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(pos, pos);
    }
    return;
  }

  if (target.dataset.action === 'search-bank-soal') {
    const pos = target.selectionStart;
    setState({ bankSoalQuery: target.value });
    const nextInput = document.querySelector('[data-action="search-bank-soal"]');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(pos, pos);
    }
    return;
  }

  if (target.dataset.action === 'preview-youtube') {
    const previewBox = document.getElementById('course-youtube-preview');
    if (previewBox) {
      const embedUrl = parseYouTubeEmbedUrl(target.value);
      previewBox.innerHTML = renderYouTubeIframe(embedUrl || '', 'Live Preview YouTube');
    }
  }
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (target.dataset.action === 'toggle-asg-type') {
    const quizFields = document.getElementById('quiz-fields');
    if (quizFields) {
      quizFields.classList.toggle('hidden', target.value === 'task');
    }
    return;
  }

  if (target.dataset.action === 'filter-bank-soal') {
    setState({ bankSoalCategory: target.value });
    return;
  }

  if (target.dataset.action === 'toggle-user-role-fields') {
    const isAdmin = target.value === 'admin';
    const studentFields = document.getElementById('student-identity-fields');
    const adminFields = document.getElementById('admin-auth-fields');
    if (studentFields) studentFields.classList.toggle('hidden', isAdmin);
    if (adminFields) adminFields.classList.toggle('hidden', !isAdmin);

    const classInput = document.getElementById('user-class');
    const absenInput = document.getElementById('user-absen');
    const emailInput = document.getElementById('user-email');
    const passwordInput = document.getElementById('user-password');
    const isEditing = Boolean(document.querySelector('form[data-form="save-user"] [name="id"]')?.value);

    if (classInput) classInput.required = !isAdmin;
    if (absenInput) absenInput.required = !isAdmin;
    if (emailInput) emailInput.required = isAdmin;
    if (passwordInput) passwordInput.required = isAdmin && !isEditing;
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();

  const formType = form.dataset.form;
  const fd = new FormData(form);

  if (formType === 'submit-assignment') {
    if (getState().user?.role === 'guest') {
      showToast('Silakan login sebagai Siswa terlebih dahulu untuk mengirim jawaban.', 'error');
      return;
    }
    const assignmentId = form.dataset.assignmentId;
    const answer = fd.get(`answer_${assignmentId}`) || fd.get('answer') || '';
    await runMutation(
      'submitAssignment',
      { assignment_id: assignmentId, answer: String(answer).trim() },
      'Jawaban berhasil dikirim!'
    );
    return;
  }

  if (formType === 'save-course') {
    const rawYoutube = String(fd.get('youtube_url') || '');
    const embedUrl = parseYouTubeEmbedUrl(rawYoutube);
    if (!embedUrl) {
      showToast('URL YouTube tidak valid. Gunakan link YouTube atau ID video 11 karakter.', 'error');
      return;
    }
    await runMutation(
      'saveCourse',
      {
        id: String(fd.get('id') || ''),
        title: String(fd.get('title') || ''),
        category: String(fd.get('category') || 'Umum'),
        order_index: Number(fd.get('order_index') || 1),
        youtube_embed_src: embedUrl,
        description: String(fd.get('description') || ''),
        is_published: form.querySelector('[name="is_published"]')?.checked ?? true
      },
      'Materi berhasil disimpan!',
      () => setState({ editingCourseId: null })
    );
    return;
  }

  if (formType === 'save-user') {
    const role = String(fd.get('role') || 'student');
    await runMutation(
      'saveUser',
      {
        id: String(fd.get('id') || ''),
        name: String(fd.get('name') || ''),
        email: role === 'admin' ? String(fd.get('email') || '') : '',
        password: role === 'admin' ? String(fd.get('password') || '') : '',
        class_name: role === 'student' ? String(fd.get('class_name') || '') : '',
        absen: role === 'student' ? String(fd.get('absen') || '') : '',
        role,
        status: String(fd.get('status') || 'active')
      },
      'Data pengguna berhasil disimpan!',
      () => setState({ editingUserId: null })
    );
    return;
  }

  if (formType === 'save-assignment') {
    const type = String(fd.get('type') || 'quiz');
    const optionsText = String(fd.get('options_text') || '');
    const options = optionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (type === 'quiz' && options.length < 2) {
      showToast('Kuis pilihan ganda minimal memiliki 2 opsi jawaban.', 'error');
      return;
    }

    await runMutation(
      'saveAssignment',
      {
        course_id: String(fd.get('course_id') || ''),
        type,
        question: String(fd.get('question') || ''),
        options,
        correct_answer: String(fd.get('correct_answer') || ''),
        points: Number(fd.get('points') || 100)
      },
      'Evaluasi berhasil ditambahkan!'
    );
    return;
  }

  if (formType === 'grade-submission') {
    await runMutation(
      'gradeSubmission',
      {
        submission_id: form.dataset.submissionId,
        score: Number(fd.get('score')),
        feedback: String(fd.get('feedback') || '')
      },
      'Nilai dan feedback berhasil disimpan!'
    );
    return;
  }

  if (formType === 'save-announcement') {
    await runMutation(
      'saveAnnouncement',
      {
        title: String(fd.get('title') || ''),
        message: String(fd.get('message') || ''),
        is_active: form.querySelector('[name="is_active"]')?.checked ?? true
      },
      'Pengumuman berhasil diterbitkan!'
    );
    return;
  }

  if (formType === 'save-bank-soal') {
    const id = String(fd.get('id') || '').trim();
    const category = String(fd.get('category') || 'Tools Dasar');
    const question = String(fd.get('question') || '').trim();
    const keyword = String(fd.get('keyword') || '').trim();
    const options = String(fd.get('options_text') || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const answer = String(fd.get('answer') || '').trim();

    const currentList = getState().bankSoalList;
    const nextItem = {
      id: id || `bs_${Date.now()}`,
      category,
      question,
      keyword,
      options,
      answer
    };
    const nextList = id
      ? currentList.map((item) => (item.id === id ? nextItem : item))
      : [nextItem, ...currentList];

    setState({
      bankSoalList: nextList,
      bankSoalModalOpen: false,
      editingBankSoalId: null
    });
    showToast(id ? 'Soal berhasil diperbarui!' : 'Soal baru berhasil ditambahkan!');
    return;
  }

  if (formType === 'send-diskusi') {
    const message = String(fd.get('message') || '').trim();
    if (!message) return;
    const user = getState().user;
    const senderLabel =
      user?.role === 'admin'
        ? `${user.name} (Admin)`
        : `${user?.name || 'Siswa'} (${user?.class_name || '-'})`;
    const nextList = [
      ...getState().diskusiList,
      {
        id: `dsk_${Date.now()}`,
        sender: senderLabel,
        role: user?.role || 'student',
        message,
        created_at: new Date().toISOString()
      }
    ];
    try {
      localStorage.setItem('lms_forum_diskusi_v1', JSON.stringify(nextList));
    } catch {
      // ignore storage quota errors
    }
    setState({ diskusiList: nextList });
    showToast('Pesan terkirim ke Kelas Digital!');
  }
});

subscribe(renderApp);
if (session) {
  renderApp(getState());
  syncData(true);
} else {
  // Mode Pengunjung: langsung tampilkan dashboard & materi publik tanpa wajib login
  const guestBoot = await callApi('login', { role: 'student', class_name: 'TAMU', name: 'Pengunjung', absen: '00' }, { token: '' })
    .then((res) => callApi('bootstrap', {}, { token: res.token }))
    .catch(() => null);
  if (guestBoot) {
    applyBootstrapData({ ...guestBoot, user: GUEST_USER });
  } else {
    renderApp(getState());
  }
}
