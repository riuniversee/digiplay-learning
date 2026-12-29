import { escapeHtml } from '../lib/dom.js';
import { isAdminRole } from '../lib/auth.js';
import { renderYouTubeIframe } from '../lib/youtube.js';

const GURU_MENU_ITEMS = [
  { id: 'guru-pendahuluan', label: '01 Pendahuluan' },
  { id: 'guru-materi', label: '02 Materi' },
  { id: 'guru-game', label: '03 Game' },
  { id: 'guru-project', label: '04 Project' },
  { id: 'guru-evaluasi', label: '05 Evaluasi' },
  { id: 'guru-bank-soal', label: '06 Bank Soal' },
  { id: 'guru-cbt', label: '07 CBT (SEB)' }
];

export function renderRuangGuruSidebar(state) {
  return `
    <div class="sidebar-brand">
      <div class="brand-mark">G</div>
      <span>Ruang Guru</span>
    </div>

    <div class="sidebar-section">
      <nav class="nav-list" aria-label="Menu Ruang Guru">
        <button
          type="button"
          class="nav-item ${state.activeView === 'guru-beranda' ? 'active' : ''}"
          data-nav-view="guru-beranda"
        >
          <span class="nav-dot blue" aria-hidden="true"></span>
          <span>Beranda</span>
        </button>

        <div class="guru-group-heading">KELOLA GURU</div>

        ${GURU_MENU_ITEMS.map((item) => {
          const isActive = state.activeView === item.id;
          return `
            <button
              type="button"
              class="nav-item ${isActive ? 'active' : ''}"
              data-nav-view="${item.id}"
            >
              <span class="nav-dot" aria-hidden="true"></span>
              <span>${escapeHtml(item.label)}</span>
            </button>
          `;
        }).join('')}
      </nav>
    </div>

    <div class="sidebar-footer">
      <button type="button" class="btn-exit-guru" data-action="exit-ruang-guru">
        Keluar dari Ruang Guru
      </button>
    </div>
  `;
}

function highlightKeyword(text, keyword) {
  const safeText = escapeHtml(text);
  const kw = String(keyword || '').trim();
  if (!kw) return safeText;
  const escapedKw = escapeHtml(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safeText.replace(new RegExp(`(${escapedKw})`, 'gi'), '<mark>$1</mark>');
}

export function renderBankSoalView(state) {
  const categories = ['all', 'Tools Dasar', 'Component', 'Auto Layout', 'Kolaborasi'];
  const query = state.bankSoalQuery.trim().toLowerCase();

  const filtered = state.bankSoalList.filter((item) => {
    const matchCat =
      state.bankSoalCategory === 'all' || item.category === state.bankSoalCategory;
    const matchQuery =
      !query ||
      item.question.toLowerCase().includes(query) ||
      item.answer.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query);
    return matchCat && matchQuery;
  });

  const admin = isAdminRole(state.user);
  const editing = state.editingBankSoalId
    ? state.bankSoalList.find((s) => s.id === state.editingBankSoalId)
    : null;

  return `
    <section class="form-stack" style="gap: 20px;">
      <div class="section-head">
        <div>
          <h1 style="font-size: 1.45rem; font-weight: 700;">Bank Soal</h1>
          <p class="section-subtitle">
            ${
              admin
                ? 'Kelola kumpulan soal Desain UI/UX Figma (Fill/Stroke, Frame, Component, Auto Layout, Kolaborasi).'
                : 'Latihan soal interaktif Desain UI/UX Figma. Pilih jawaban untuk langsung melihat pembahasan kunci.'
            }
          </p>
        </div>

        <div class="toolbar">
          <input
            type="search"
            class="input"
            style="width: 220px;"
            placeholder="Cari pertanyaan atau jawaban..."
            value="${escapeHtml(state.bankSoalQuery)}"
            data-action="search-bank-soal"
          />
          <select class="select" style="width: 165px;" data-action="filter-bank-soal">
            ${categories
              .map(
                (cat) => `
                  <option value="${escapeHtml(cat)}" ${state.bankSoalCategory === cat ? 'selected' : ''}>
                    ${cat === 'all' ? 'Semua Kategori' : escapeHtml(cat)}
                  </option>
                `
              )
              .join('')}
          </select>
          ${
            admin
              ? `<button type="button" class="btn btn-primary" data-action="open-add-soal">
                  + Tambah Soal
                </button>`
              : ''
          }
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="empty-state">Tidak ada soal yang sesuai dengan pencarian atau filter kategori.</div>`
          : `
            <div class="bank-soal-grid">
              ${filtered
                .map((soal) => {
                  const chosen = state.bankSoalAnswers?.[soal.id];
                  const isCorrect = chosen && chosen === soal.answer;
                  return `
                    <article class="soal-card">
                      <div class="course-card-top">
                        <span class="course-tag">${escapeHtml(soal.category)}</span>
                        <span class="badge badge-neutral">${(soal.options || []).length} Opsi</span>
                      </div>

                      <p class="soal-question">${highlightKeyword(soal.question, soal.keyword)}</p>

                      ${
                        admin
                          ? `
                            <div class="soal-answer-summary">
                              <strong style="color: var(--success);">✓ Kunci:</strong>
                              <span>${escapeHtml(soal.answer)}</span>
                            </div>

                            <div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 8px; border-top: 1px solid var(--border-color);">
                              <button
                                type="button"
                                class="btn btn-outline btn-sm"
                                data-edit-soal="${escapeHtml(soal.id)}"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                class="btn btn-danger btn-sm"
                                data-delete-soal="${escapeHtml(soal.id)}"
                              >
                                Hapus
                              </button>
                            </div>
                          `
                          : `
                            <div class="quiz-options">
                              ${(soal.options || [])
                                .map((opt) => {
                                  const selected = chosen === opt;
                                  return `
                                    <button
                                      type="button"
                                      class="btn btn-sm ${selected ? (isCorrect ? 'btn-success' : 'btn-danger') : 'btn-outline'}"
                                      style="justify-content: flex-start; text-align: left; white-space: normal;"
                                      data-practice-soal="${escapeHtml(soal.id)}"
                                      data-practice-answer="${escapeHtml(opt)}"
                                    >
                                      ${escapeHtml(opt)}
                                    </button>
                                  `;
                                })
                                .join('')}
                            </div>
                            ${
                              chosen
                                ? `<div class="soal-answer-summary">
                                    <strong style="color: ${isCorrect ? 'var(--success)' : 'var(--danger)'};">
                                      ${isCorrect ? '✓ Jawaban Benar!' : '✕ Kurang Tepat.'}
                                    </strong>
                                    <span> Kunci: ${escapeHtml(soal.answer)}</span>
                                  </div>`
                                : ''
                            }
                          `
                      }
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
      }
    </section>

    ${
      state.bankSoalModalOpen
        ? `
          <div class="modal-overlay" role="dialog" aria-modal="true" aria-label="Form Bank Soal">
            <form class="modal-card form-stack" data-form="save-bank-soal">
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <h2 class="section-title">${editing ? 'Edit Soal' : 'Tambah Soal Baru'}</h2>
                <button type="button" class="btn btn-outline btn-sm" data-action="close-soal-modal">✕</button>
              </div>

              <input type="hidden" name="id" value="${escapeHtml(editing?.id || '')}" />

              <div class="field">
                <label for="soal-category">Kategori</label>
                <select id="soal-category" name="category" class="select" required>
                  ${['Tools Dasar', 'Component', 'Auto Layout', 'Kolaborasi']
                    .map(
                      (c) =>
                        `<option value="${c}" ${editing?.category === c ? 'selected' : ''}>${c}</option>`
                    )
                    .join('')}
                </select>
              </div>

              <div class="field">
                <label for="soal-question">Pertanyaan</label>
                <textarea id="soal-question" name="question" class="textarea" rows="3" required>${escapeHtml(editing?.question || '')}</textarea>
              </div>

              <div class="field">
                <label for="soal-keyword">Kata Kunci Highlight (opsional)</label>
                <input
                  id="soal-keyword"
                  name="keyword"
                  type="text"
                  class="input"
                  placeholder="Contoh: Auto Layout"
                  value="${escapeHtml(editing?.keyword || '')}"
                />
              </div>

              <div class="field">
                <label for="soal-options">Opsi Jawaban (pisahkan per baris)</label>
                <textarea id="soal-options" name="options_text" class="textarea" rows="4" required>${escapeHtml((editing?.options || []).join('\n'))}</textarea>
              </div>

              <div class="field">
                <label for="soal-answer">Kunci Jawaban</label>
                <input
                  id="soal-answer"
                  name="answer"
                  type="text"
                  class="input"
                  value="${escapeHtml(editing?.answer || '')}"
                  required
                />
              </div>

              <div style="display: flex; justify-content: flex-end; gap: 8px;">
                <button type="button" class="btn btn-outline" data-action="close-soal-modal">Batal</button>
                <button type="submit" class="btn btn-primary">Simpan Soal</button>
              </div>
            </form>
          </div>
        `
        : ''
    }
  `;
}

export function renderRuangGuruView(state) {
  switch (state.activeView) {
    case 'guru-bank-soal':
      return renderBankSoalView(state);

    case 'guru-beranda':
      return `
        <section class="hero-banner">
          <div>
            <span class="hero-eyebrow">KELOLA GURU • WORKSPACE PENGAJAR</span>
            <h1 class="hero-title">Selamat datang di Ruang Guru</h1>
            <p class="hero-subtitle">
              Atur modul pendahuluan, materi video, game edukasi, project siswa, evaluasi, bank soal Figma, hingga sesi CBT (SEB).
            </p>
          </div>
          <div class="hero-actions">
            <button type="button" class="btn btn-light" data-nav-view="guru-bank-soal">
              Buka 06 Bank Soal →
            </button>
          </div>
        </section>

        <section class="metrics-grid">
          <div class="metric-card">
            <span class="metric-label">Total Bank Soal</span>
            <div class="metric-row">
              <strong class="metric-value">${state.bankSoalList.length}</strong>
              <span class="metric-hint">Soal UI/UX Figma</span>
            </div>
          </div>
          <div class="metric-card">
            <span class="metric-label">Materi Terpublikasi</span>
            <div class="metric-row">
              <strong class="metric-value">${state.courses.length}</strong>
              <span class="metric-hint">Modul video</span>
            </div>
          </div>
          <div class="metric-card">
            <span class="metric-label">Evaluasi & Tugas</span>
            <div class="metric-row">
              <strong class="metric-value">${state.assignments.length}</strong>
              <span class="metric-hint">Aktif di kelas</span>
            </div>
          </div>
          <div class="metric-card">
            <span class="metric-label">Mode Ujian CBT</span>
            <div class="metric-row">
              <strong class="metric-value">SEB</strong>
              <span class="metric-hint">Siap dikonfigurasi</span>
            </div>
          </div>
        </section>
      `;

    case 'guru-pendahuluan':
      return renderGuruPlaceholder(
        '01 Pendahuluan',
        'Ringkasan silabus, capaian pembelajaran Desain UI/UX & Media Pembelajaran, serta video pengantar kelas.',
        renderYouTubeIframe('https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV', 'Video Pendahuluan')
      );

    case 'guru-materi':
      return renderGuruPlaceholder(
        '02 Materi Pembelajaran',
        `Saat ini terdapat ${state.courses.length} modul materi aktif yang tersinkron dengan Google Spreadsheet.`,
        `<button type="button" class="btn btn-primary" data-nav-view="admin-courses">Kelola Semua Materi di Spreadsheet →</button>`
      );

    case 'guru-game':
      return renderGuruPlaceholder(
        '03 Game Edukasi',
        'Mode permainan interaktif tebak shortcut & fungsi tools Figma (Frame, Auto Layout, Component) untuk meningkatkan keterlibatan siswa.',
        `<span class="badge badge-warning">Siap dikembangkan ke mode kuis interaktif</span>`
      );

    case 'guru-project':
      return renderGuruPlaceholder(
        '04 Project Siswa',
        'Brief proyek akhir: merancang prototype aplikasi mobile di Figma menggunakan Component, Variants, dan Auto Layout.',
        `<span class="badge badge-neutral">Rubrik penilaian proyek tersimpan di Evaluasi</span>`
      );

    case 'guru-evaluasi':
      return renderGuruPlaceholder(
        '05 Evaluasi & Penilaian',
        `Terdapat ${state.submissions.length} pengumpulan tugas/kuis siswa yang dapat dipantau dan dinilai.`,
        `<button type="button" class="btn btn-primary" data-nav-view="admin-grading">Buka Pantau Nilai & Tugas →</button>`
      );

    case 'guru-cbt':
      return renderGuruPlaceholder(
        '07 CBT (Safe Exam Browser)',
        'Konfigurasi ujian terproteksi SEB: token akses ujian, batas waktu pengerjaan, dan penguncian tab browser siswa.',
        `
          <div class="card" style="background: var(--bg-subtle); max-width: 460px;">
            <div style="font-size: 0.84rem; color: var(--text-secondary);">
              <strong>Token Sesi Ujian:</strong> <code>SEB-FIGMA-2026</code><br/>
              <strong>Status:</strong> <span class="badge badge-success">Siap Digunakan</span>
            </div>
          </div>
        `
      );

    default:
      return renderBankSoalView(state);
  }
}

function renderGuruPlaceholder(title, description, extraHtml = '') {
  return `
    <section class="card form-stack" style="gap: 16px;">
      <div>
        <span class="course-tag">KELOLA GURU</span>
        <h1 style="font-size: 1.4rem; font-weight: 700; margin-top: 8px;">${escapeHtml(title)}</h1>
        <p class="section-subtitle" style="margin-top: 4px;">${escapeHtml(description)}</p>
      </div>
      <div>${extraHtml}</div>
    </section>
  `;
}
