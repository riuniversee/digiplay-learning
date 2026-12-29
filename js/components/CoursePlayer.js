import { escapeHtml } from '../lib/dom.js';
import { isAdminRole } from '../lib/auth.js';
import { renderYouTubeIframe } from '../lib/youtube.js';
import {
  getCourseAssignments,
  getSubmissionForAssignment,
  isCourseCompleted
} from '../state/store.js';

const DEFAULT_FEATURED_VIDEO = 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV';

export function renderDashboardVideoSection(state) {
  const courses = state.courses;
  if (courses.length === 0) {
    return `
      <section id="dashboard-video-section" class="card form-stack" style="gap: 16px;">
        <div class="section-head">
          <div>
            <h2 class="section-title">Video Pembelajaran Utama</h2>
            <p class="section-subtitle">
              ${
                state.isSyncing
                  ? 'Sedang menyinkronkan daftar kelas dari Google Spreadsheet...'
                  : 'Menampilkan video pengantar utama. Tambahkan atau publikasikan materi di tab Courses Spreadsheet.'
              }
            </p>
          </div>
          <span class="badge badge-neutral">Video Pengantar</span>
        </div>
        ${renderYouTubeIframe(DEFAULT_FEATURED_VIDEO, 'YouTube video player')}
      </section>
    `;
  }

  const activeIndex = Math.max(
    0,
    courses.findIndex((c) => c.id === state.selectedCourseId)
  );
  const course = courses[activeIndex];
  const completed = isCourseCompleted(course.id);
  const admin = isAdminRole(state.user);
  const assignments = getCourseAssignments(course.id);

  return `
    <section id="dashboard-video-section" class="card form-stack" style="gap: 18px;">
      <div class="section-head">
        <div>
          <h2 class="section-title">Video Pembelajaran Aktif</h2>
          <p class="section-subtitle">Tonton materi video langsung dari dashboard atau pilih modul di samping.</p>
        </div>
        <span class="badge badge-neutral">Modul ${activeIndex + 1} dari ${courses.length}</span>
      </div>

      <div class="player-layout">
        <div class="form-stack" style="gap: 14px;">
          ${renderYouTubeIframe(course.youtube_embed_src, course.title)}

          <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
            <div>
              <span class="course-tag">${escapeHtml(course.category || 'MODUL')}</span>
              <h3 style="font-size: 1.15rem; margin-top: 6px;">${escapeHtml(course.title)}</h3>
            </div>

            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              ${
                !admin
                  ? `<button
                      type="button"
                      class="btn btn-sm ${completed ? 'btn-success' : 'btn-primary'}"
                      data-action="toggle-progress"
                      data-course-id="${escapeHtml(course.id)}"
                      data-next-completed="${completed ? 'false' : 'true'}"
                      ${state.isSubmitting ? 'disabled' : ''}
                    >
                      ${completed ? '✓ Sudah Selesai' : 'Tandai Selesai'}
                    </button>`
                  : ''
              }
              <button
                type="button"
                class="btn btn-outline btn-sm"
                data-open-course="${escapeHtml(course.id)}"
              >
                Buka Materi & Kuis (${assignments.length}) →
              </button>
            </div>
          </div>

          <p style="color: var(--text-secondary); font-size: 0.9rem; white-space: pre-line;">
            ${escapeHtml(course.description || 'Belum ada ringkasan materi.')}
          </p>
        </div>

        <div class="form-stack" style="gap: 8px;">
          <div style="font-size: 0.82rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em;">
            Pilih Materi Video
          </div>
          ${courses
            .map((item, idx) => {
              const isSelected = item.id === course.id;
              const isDone = isCourseCompleted(item.id);
              return `
                <button
                  type="button"
                  class="playlist-item ${isSelected ? 'active' : ''}"
                  data-select-dashboard-video="${escapeHtml(item.id)}"
                >
                  <span class="playlist-num">${idx + 1}</span>
                  <div style="min-width: 0; flex: 1;">
                    <div style="font-size: 0.84rem; font-weight: 600; color: var(--text-primary);">
                      ${escapeHtml(item.title)}
                    </div>
                    <div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 2px;">
                      ${escapeHtml(item.category)} • ${isDone ? '✓ Selesai' : 'Belum selesai'}
                    </div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    </section>
  `;
}

export function renderCoursePlayer(state) {
  const courses = state.courses;
  if (courses.length === 0) {
    return `
      <div class="card">
        <div class="empty-state">Belum ada materi tersedia saat ini.</div>
      </div>
    `;
  }

  const activeIndex = Math.max(
    0,
    courses.findIndex((c) => c.id === state.selectedCourseId)
  );
  const course = courses[activeIndex];
  const prevCourse = activeIndex > 0 ? courses[activeIndex - 1] : null;
  const nextCourse = activeIndex < courses.length - 1 ? courses[activeIndex + 1] : null;
  const completed = isCourseCompleted(course.id);
  const assignments = getCourseAssignments(course.id);
  const admin = isAdminRole(state.user);

  return `
    <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
      <button type="button" class="btn btn-outline btn-sm" data-nav-view="overview">
        ← Kembali ke Dashboard Overview
      </button>
      <span class="badge badge-neutral">
        Materi ${activeIndex + 1} dari ${courses.length}
      </span>
    </div>

    <div class="player-layout">
      <!-- KOLOM UTAMA: VIDEO + DESKRIPSI + KUIS/TUGAS -->
      <div class="form-stack" style="gap: 20px;">
        <div class="card form-stack" style="gap: 16px;">
          ${renderYouTubeIframe(course.youtube_embed_src, course.title)}

          <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap;">
            <div>
              <span class="course-tag">${escapeHtml(course.category || 'MODUL')}</span>
              <h1 style="font-size: 1.35rem; margin-top: 8px;">${escapeHtml(course.title)}</h1>
            </div>

            ${
              !admin
                ? `<button
                    type="button"
                    class="btn ${completed ? 'btn-success' : 'btn-primary'}"
                    data-action="toggle-progress"
                    data-course-id="${escapeHtml(course.id)}"
                    data-next-completed="${completed ? 'false' : 'true'}"
                    ${state.isSubmitting ? 'disabled' : ''}
                  >
                    ${completed ? '✓ Sudah Selesai' : 'Tandai Selesai'}
                  </button>`
                : `<span class="badge ${course.is_published ? 'badge-success' : 'badge-warning'}">
                    Mode Pratinjau Admin (${course.is_published ? 'Terpublikasi' : 'Draft'})
                  </span>`
            }
          </div>

          <p style="color: var(--text-secondary); font-size: 0.94rem; white-space: pre-line;">
            ${escapeHtml(course.description || 'Belum ada catatan materi.')}
          </p>

          <div style="display: flex; justify-content: space-between; gap: 12px; padding-top: 14px; border-top: 1px solid var(--border-color); flex-wrap: wrap;">
            <button
              type="button"
              class="btn btn-outline"
              ${prevCourse ? `data-open-course="${escapeHtml(prevCourse.id)}"` : 'disabled'}
            >
              ← Materi Sebelumnya
            </button>
            <button
              type="button"
              class="btn btn-outline"
              ${nextCourse ? `data-open-course="${escapeHtml(nextCourse.id)}"` : 'disabled'}
            >
              Materi Berikutnya →
            </button>
          </div>
        </div>

        <!-- KUIS & TUGAS MATERI -->
        <section class="card form-stack" style="gap: 16px;">
          <div>
            <h2 class="section-title">Kuis & Tugas Materi</h2>
            <p class="section-subtitle">Kerjakan latihan di bawah untuk menguji pemahaman dan mencatat nilai Anda.</p>
          </div>

          ${
            assignments.length === 0
              ? `<div class="empty-state">Belum ada kuis atau tugas pada materi ini.</div>`
              : assignments
                  .map((asg, idx) => renderAssignmentCard(asg, idx, state.isSubmitting))
                  .join('')
          }
        </section>
      </div>

      <!-- SIDEBAR PLAYLIST MATERI -->
      <aside class="card form-stack" style="gap: 12px;">
        <div>
          <h2 class="section-title">Daftar Materi Kelas</h2>
          <p class="section-subtitle">Klik modul untuk mengganti video pembelajaran</p>
        </div>

        <div class="form-stack" style="gap: 8px;">
          ${courses
            .map((item, idx) => {
              const isSelected = item.id === course.id;
              const isDone = isCourseCompleted(item.id);
              return `
                <button
                  type="button"
                  class="playlist-item ${isSelected ? 'active' : ''}"
                  data-open-course="${escapeHtml(item.id)}"
                >
                  <span class="playlist-num">${idx + 1}</span>
                  <div style="min-width: 0; flex: 1;">
                    <div style="font-size: 0.86rem; font-weight: 600; color: var(--text-primary);">
                      ${escapeHtml(item.title)}
                    </div>
                    <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">
                      ${escapeHtml(item.category)} • ${isDone ? '✓ Selesai' : 'Belum selesai'}
                    </div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </aside>
    </div>
  `;
}

function renderAssignmentCard(asg, index, isSubmitting) {
  const submission = getSubmissionForAssignment(asg.id);
  const isQuiz = asg.type === 'quiz';

  return `
    <form
      class="card form-stack"
      style="background: var(--bg-subtle); gap: 12px;"
      data-form="submit-assignment"
      data-assignment-id="${escapeHtml(asg.id)}"
    >
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
        <span class="badge ${isQuiz ? 'badge-warning' : 'badge-neutral'}">
          ${isQuiz ? 'Kuis Pilihan Ganda' : 'Tugas / Catatan'} #${index + 1}
        </span>
        ${
          submission
            ? `<span class="badge ${submission.score !== null ? 'badge-success' : 'badge-neutral'}">
                ${submission.score !== null ? `Nilai: ${submission.score} / ${asg.points}` : 'Menunggu Penilaian'}
              </span>`
            : `<span class="badge badge-neutral">Maks ${asg.points} Poin</span>`
        }
      </div>

      <p style="font-weight: 600; font-size: 0.94rem;">${escapeHtml(asg.question)}</p>

      ${
        isQuiz
          ? `
            <div class="quiz-options">
              ${(asg.options || [])
                .map((opt) => {
                  const checked = submission && submission.answer === opt ? 'checked' : '';
                  return `
                    <label class="quiz-option-label">
                      <input
                        type="radio"
                        name="answer_${escapeHtml(asg.id)}"
                        value="${escapeHtml(opt)}"
                        ${checked}
                        required
                      />
                      <span>${escapeHtml(opt)}</span>
                    </label>
                  `;
                })
                .join('')}
            </div>
          `
          : `
            <div class="field">
              <textarea
                name="answer"
                class="textarea"
                rows="3"
                placeholder="Tulis jawaban tugas atau tempelkan link hasil karya Anda..."
                required
              >${escapeHtml(submission?.answer || '')}</textarea>
            </div>
          `
      }

      ${
        submission?.feedback
          ? `<div class="alert alert-info" style="margin-bottom: 0;">
              <strong>Feedback:</strong> ${escapeHtml(submission.feedback)}
            </div>`
          : ''
      }

      <div>
        <button type="submit" class="btn btn-primary btn-sm" ${isSubmitting ? 'disabled' : ''}>
          ${submission ? 'Kirim Ulang Jawaban' : 'Kirim Jawaban'}
        </button>
      </div>
    </form>
  `;
}
