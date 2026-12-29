import { escapeHtml, formatDateTime } from '../lib/dom.js';
import { getSubmissionForAssignment, isCourseCompleted } from '../state/store.js';

export function renderStudentAssignmentsView(state) {
  const courseMap = new Map(state.courses.map((c) => [c.id, c]));

  return `
    <section class="form-stack" style="gap: 16px;">
      <div>
        <h1 class="section-title">Tugas & Kuis Saya</h1>
        <p class="section-subtitle">Daftar seluruh evaluasi dari materi terpublikasi beserta status pengumpulannya.</p>
      </div>

      ${
        state.assignments.length === 0
          ? `<div class="empty-state">Belum ada tugas atau kuis yang tersedia.</div>`
          : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Materi</th>
                    <th>Tipe</th>
                    <th>Pertanyaan / Instruksi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.assignments
                    .map((asg) => {
                      const course = courseMap.get(asg.course_id);
                      const sub = getSubmissionForAssignment(asg.id);
                      return `
                        <tr>
                          <td><strong>${escapeHtml(course?.title || asg.course_id)}</strong></td>
                          <td>
                            <span class="badge ${asg.type === 'quiz' ? 'badge-warning' : 'badge-neutral'}">
                              ${asg.type === 'quiz' ? 'Kuis' : 'Tugas'}
                            </span>
                          </td>
                          <td>${escapeHtml(asg.question)}</td>
                          <td>
                            ${
                              sub
                                ? `<span class="badge badge-success">Dikumpulkan</span>`
                                : `<span class="badge badge-danger">Belum Dikerjakan</span>`
                            }
                          </td>
                          <td>
                            <button
                              type="button"
                              class="btn btn-outline btn-sm"
                              data-open-course="${escapeHtml(asg.course_id)}"
                            >
                              Kerjakan di Kelas →
                            </button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
      }
    </section>
  `;
}

export function renderStudentGradesView(state) {
  const courseMap = new Map(state.courses.map((c) => [c.id, c]));
  const asgMap = new Map(state.assignments.map((a) => [a.id, a]));

  return `
    <section class="form-stack" style="gap: 16px;">
      <div>
        <h1 class="section-title">Nilai Saya</h1>
        <p class="section-subtitle">Riwayat hasil kuis otomatis dan penilaian tugas dari pengajar.</p>
      </div>

      ${
        state.submissions.length === 0
          ? `<div class="empty-state">Anda belum mengumpulkan tugas atau kuis apa pun.</div>`
          : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Materi</th>
                    <th>Evaluasi</th>
                    <th>Jawaban Terakhir</th>
                    <th>Nilai</th>
                    <th>Feedback Pengajar</th>
                    <th>Waktu Kirim</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.submissions
                    .map((sub) => {
                      const asg = asgMap.get(sub.assignment_id);
                      const course = asg ? courseMap.get(asg.course_id) : null;
                      const scoreBadge =
                        sub.score === null || sub.score === undefined
                          ? '<span class="badge badge-warning">Menunggu Nilai</span>'
                          : `<span class="badge ${sub.score >= 75 ? 'badge-success' : 'badge-danger'}">${sub.score}</span>`;

                      return `
                        <tr>
                          <td><strong>${escapeHtml(course?.title || '-')}</strong></td>
                          <td>${escapeHtml(asg?.question || sub.assignment_id)}</td>
                          <td>${escapeHtml(sub.answer)}</td>
                          <td>${scoreBadge}</td>
                          <td>${escapeHtml(sub.feedback || '-')}</td>
                          <td>${escapeHtml(formatDateTime(sub.submitted_at))}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
      }
    </section>
  `;
}

export function renderAdminGradingView(state) {
  const students = state.users.filter((u) => u.role === 'student');
  const publishedCourses = state.courses.filter((c) => c.is_published);
  const courseMap = new Map(state.courses.map((c) => [c.id, c]));
  const userMap = new Map(state.users.map((u) => [u.id, u]));
  const asgMap = new Map(state.assignments.map((a) => [a.id, a]));

  return `
    <div class="form-stack" style="gap: 24px;">
      <!-- REKAP PROGRES SISWA -->
      <section class="form-stack" style="gap: 12px;">
        <div>
          <h2 class="section-title">Rekap Progres Belajar Siswa</h2>
          <p class="section-subtitle">Memantau penyelesaian modul terpublikasi (${publishedCourses.length} materi) per siswa.</p>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nama Siswa</th>
                <th>Kelas & Absen</th>
                <th>Status</th>
                <th>Progres Modul</th>
                <th>Rata-Rata Nilai</th>
              </tr>
            </thead>
            <tbody>
              ${
                students.length === 0
                  ? '<tr><td colspan="5">Belum ada data siswa.</td></tr>'
                  : students
                      .map((student) => {
                        const done = publishedCourses.filter((c) =>
                          isCourseCompleted(c.id, student.id)
                        ).length;
                        const pct =
                          publishedCourses.length > 0
                            ? Math.round((done / publishedCourses.length) * 100)
                            : 0;
                        const subs = state.submissions.filter(
                          (s) => s.user_id === student.id && s.score !== null && s.score !== undefined
                        );
                        const avg =
                          subs.length > 0
                            ? Math.round(subs.reduce((a, b) => a + Number(b.score), 0) / subs.length)
                            : '-';
                        return `
                          <tr>
                            <td><strong>${escapeHtml(student.name)}</strong></td>
                            <td>${escapeHtml(
                              `Kelas ${student.class_name || '-'} • Absen ${student.absen || '-'}`
                            )}</td>
                            <td>
                              <span class="badge ${student.status === 'active' ? 'badge-success' : 'badge-danger'}">
                                ${escapeHtml(student.status)}
                              </span>
                            </td>
                            <td>${done}/${publishedCourses.length} (${pct}%)</td>
                            <td><strong>${avg}</strong></td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- BUAT KUIS / TUGAS BARU -->
      <section class="admin-split">
        <form class="card form-stack" data-form="save-assignment">
          <h2 class="section-title">Buat Kuis / Tugas Baru</h2>

          <div class="field">
            <label for="asg-course">Materi Terkait</label>
            <select id="asg-course" name="course_id" class="select" required>
              ${state.courses
                .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`)
                .join('')}
            </select>
          </div>

          <div class="field">
            <label for="asg-type">Jenis Evaluasi</label>
            <select id="asg-type" name="type" class="select" data-action="toggle-asg-type">
              <option value="quiz">Kuis Pilihan Ganda (Auto-Grade)</option>
              <option value="task">Tugas Teks / Link (Nilai Manual)</option>
            </select>
          </div>

          <div class="field">
            <label for="asg-question">Pertanyaan / Instruksi</label>
            <textarea id="asg-question" name="question" class="textarea" rows="3" required></textarea>
          </div>

          <div id="quiz-fields" class="form-stack">
            <div class="field">
              <label for="asg-options">Opsi Pilihan Ganda (pisahkan per baris)</label>
              <textarea
                id="asg-options"
                name="options_text"
                class="textarea"
                rows="4"
                placeholder="Opsi A&#10;Opsi B&#10;Opsi C&#10;Opsi D"
              ></textarea>
            </div>
            <div class="field">
              <label for="asg-correct">Kunci Jawaban (harus persis salah satu opsi)</label>
              <input id="asg-correct" name="correct_answer" type="text" class="input" placeholder="Opsi A" />
            </div>
          </div>

          <div class="field">
            <label for="asg-points">Skor Maksimal</label>
            <input id="asg-points" name="points" type="number" class="input" value="100" min="1" max="100" />
          </div>

          <button type="submit" class="btn btn-primary" ${state.isSubmitting ? 'disabled' : ''}>
            Simpan Evaluasi
          </button>
        </form>

        <!-- DAFTAR EVALUASI & PENILAIAN SUBMISSION -->
        <div class="form-stack" style="gap: 18px;">
          <div class="card form-stack" style="gap: 12px;">
            <h2 class="section-title">Daftar Kuis & Tugas (${state.assignments.length})</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Materi</th>
                    <th>Tipe</th>
                    <th>Pertanyaan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    state.assignments.length === 0
                      ? '<tr><td colspan="4">Belum ada soal atau tugas.</td></tr>'
                      : state.assignments
                          .map((a) => {
                            const c = courseMap.get(a.course_id);
                            return `
                              <tr>
                                <td>${escapeHtml(c?.title || a.course_id)}</td>
                                <td><span class="badge badge-neutral">${escapeHtml(a.type)}</span></td>
                                <td>${escapeHtml(a.question)}</td>
                                <td>
                                  <button
                                    type="button"
                                    class="btn btn-danger btn-sm"
                                    data-delete-assignment="${escapeHtml(a.id)}"
                                  >
                                    Hapus
                                  </button>
                                </td>
                              </tr>
                            `;
                          })
                          .join('')
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="card form-stack" style="gap: 12px;">
            <h2 class="section-title">Pengumpulan & Input Nilai Siswa</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>Evaluasi & Jawaban</th>
                    <th>Nilai & Feedback</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    state.submissions.length === 0
                      ? '<tr><td colspan="3">Belum ada pengumpulan dari siswa.</td></tr>'
                      : state.submissions
                          .map((sub) => {
                            const u = userMap.get(sub.user_id);
                            const a = asgMap.get(sub.assignment_id);
                            return `
                              <tr>
                                <td>
                                  <strong>${escapeHtml(u?.name || sub.user_id)}</strong>
                                  <div style="font-size: 0.75rem; color: var(--text-muted);">
                                    ${escapeHtml(formatDateTime(sub.submitted_at))}
                                  </div>
                                </td>
                                <td>
                                  <div style="font-weight: 600;">${escapeHtml(a?.question || sub.assignment_id)}</div>
                                  <div style="margin-top: 4px; color: var(--text-secondary);">
                                    Jawaban: ${escapeHtml(sub.answer)}
                                  </div>
                                </td>
                                <td>
                                  <form
                                    class="form-stack"
                                    style="gap: 6px; min-width: 190px;"
                                    data-form="grade-submission"
                                    data-submission-id="${escapeHtml(sub.id)}"
                                  >
                                    <input
                                      type="number"
                                      name="score"
                                      class="input"
                                      min="0"
                                      max="100"
                                      placeholder="Nilai 0-100"
                                      value="${sub.score !== null && sub.score !== undefined ? sub.score : ''}"
                                      required
                                    />
                                    <input
                                      type="text"
                                      name="feedback"
                                      class="input"
                                      placeholder="Feedback singkat..."
                                      value="${escapeHtml(sub.feedback || '')}"
                                    />
                                    <button type="submit" class="btn btn-primary btn-sm">
                                      Simpan Nilai
                                    </button>
                                  </form>
                                </td>
                              </tr>
                            `;
                          })
                          .join('')
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}
