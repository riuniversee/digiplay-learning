import { escapeHtml } from '../lib/dom.js';
import { isAdminRole } from '../lib/auth.js';
import { getAdminMetrics, getStudentMetrics, isCourseCompleted } from '../state/store.js';

export function renderHeroBanner(state) {
  const admin = isAdminRole(state.user);
  const name = state.user?.name || 'Pengguna';

  if (admin) {
    const metrics = getAdminMetrics();
    return `
      <section class="hero-banner">
        <div>
          <span class="hero-eyebrow">Admin Workspace • Spreadsheet LMS</span>
          <h1 class="hero-title">Selamat datang kembali, ${escapeHtml(name)}</h1>
          <p class="hero-subtitle">
            Kelola materi video YouTube, pantau progres belajar ${metrics.activeStudentsCount} siswa aktif,
            dan periksa ${metrics.ungradedCount} tugas yang menunggu penilaian.
          </p>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn btn-light" data-nav-view="guru-bank-soal">
            Ruang Guru →
          </button>
          <button type="button" class="btn btn-outline" style="color: #fff; border-color: #475569;" data-nav-view="admin-courses">
            + Kelola Materi
          </button>
          <button type="button" class="btn btn-primary" data-nav-view="admin-grading">
            Pantau Nilai →
          </button>
        </div>
      </section>
    `;
  }

  const isGuest = state.user?.role === 'guest';
  const metrics = getStudentMetrics();
  const nextCourse =
    state.courses.find((c) => !isCourseCompleted(c.id)) || state.courses[0] || null;

  if (isGuest) {
    return `
      <section class="hero-banner">
        <div>
          <span class="hero-eyebrow">Portal Pembelajaran Terbuka</span>
          <h1 class="hero-title">Selamat datang di Spreadsheet LMS</h1>
          <p class="hero-subtitle">
            Anda dapat langsung menonton video pembelajaran dan menjelajahi kelas tanpa login.
            Login hanya diperlukan untuk menyimpan progres, mengerjakan kuis, atau mengelola kelas.
          </p>
        </div>
        <div class="hero-actions">
          ${
            nextCourse
              ? `<button type="button" class="btn btn-light" data-open-course="${escapeHtml(nextCourse.id)}">
                  Mulai Belajar →
                </button>`
              : ''
          }
          <button type="button" class="btn btn-primary" data-action="go-login">
            Login Siswa / Admin
          </button>
        </div>
      </section>
    `;
  }

  return `
    <section class="hero-banner">
      <div>
        <span class="hero-eyebrow">Portal Pembelajaran Siswa</span>
        <h1 class="hero-title">Halo, ${escapeHtml(name)}! Siap melanjutkan belajar?</h1>
        <p class="hero-subtitle">
          Anda telah menyelesaikan ${metrics.completedCourses} dari ${metrics.totalCourses} materi (${metrics.progressPercent}%).
          ${metrics.pendingAssignments > 0
            ? `Masih ada ${metrics.pendingAssignments} tugas/kuis yang dapat dikerjakan.`
            : 'Seluruh tugas dan kuis saat ini sudah dikumpulkan.'}
        </p>
      </div>
      <div class="hero-actions">
        ${
          nextCourse
            ? `<button type="button" class="btn btn-light" data-open-course="${escapeHtml(nextCourse.id)}">
                Lanjutkan Belajar →
              </button>`
            : ''
        }
        <button type="button" class="btn btn-primary" data-nav-view="grades">
          Lihat Nilai Saya
        </button>
      </div>
    </section>
  `;
}
