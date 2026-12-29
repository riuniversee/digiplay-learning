import { isAdminRole } from '../lib/auth.js';
import { getAdminMetrics, getStudentMetrics } from '../state/store.js';

export function renderMetricCards(state) {
  if (isAdminRole(state.user)) {
    const m = getAdminMetrics();
    return `
      <section class="metrics-grid" aria-label="Metrik Ringkasan Admin">
        <div class="metric-card">
          <span class="metric-label">Total Siswa Aktif</span>
          <div class="metric-row">
            <strong class="metric-value">${m.activeStudentsCount}</strong>
            <span class="metric-hint">Akun aktif</span>
          </div>
        </div>

        <div class="metric-card">
          <span class="metric-label">Materi Terpublikasi</span>
          <div class="metric-row">
            <strong class="metric-value">${m.publishedCoursesCount}</strong>
            <span class="metric-hint">dari ${m.totalCoursesCount} total materi</span>
          </div>
        </div>

        <div class="metric-card">
          <span class="metric-label">Rata-Rata Progres Kelas</span>
          <div class="metric-row">
            <strong class="metric-value">${m.classAverageProgress}%</strong>
            <span class="metric-hint">Penyelesaian modul</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width: ${m.classAverageProgress}%;"></div>
          </div>
        </div>

        <div class="metric-card">
          <span class="metric-label">Pengumpulan Tugas</span>
          <div class="metric-row">
            <strong class="metric-value">${m.totalSubmissionsCount}</strong>
            <span class="metric-hint">${m.ungradedCount} belum dinilai</span>
          </div>
        </div>
      </section>
    `;
  }

  const m = getStudentMetrics();
  return `
    <section class="metrics-grid" aria-label="Metrik Belajar Siswa">
      <div class="metric-card">
        <span class="metric-label">Total Kelas</span>
        <div class="metric-row">
          <strong class="metric-value">${m.totalCourses}</strong>
          <span class="metric-hint">${m.completedCourses} selesai</span>
        </div>
      </div>

      <div class="metric-card">
        <span class="metric-label">Tugas & Project</span>
        <div class="metric-row">
          <strong class="metric-value">${m.taskCount}</strong>
          <span class="metric-hint">${m.pendingAssignments} belum dikumpulkan</span>
        </div>
      </div>

      <div class="metric-card">
        <span class="metric-label">Evaluasi Kuis</span>
        <div class="metric-row">
          <strong class="metric-value">${m.quizCount}</strong>
          <span class="metric-hint">${m.gradedCount} sudah bernilai</span>
        </div>
      </div>

      <div class="metric-card">
        <span class="metric-label">Progres / Rata-Rata Nilai</span>
        <div class="metric-row">
          <strong class="metric-value">${m.progressPercent}%</strong>
          <span class="metric-hint">Nilai: ${m.avgScore !== null ? m.avgScore : '-'}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${m.progressPercent}%;"></div>
        </div>
      </div>
    </section>
  `;
}
