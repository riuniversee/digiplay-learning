import { escapeHtml, formatShortTime } from '../lib/dom.js';
import { isLocalPreviewMode } from '../services/api.js';

const VIEW_TITLES = {
  overview: 'Dashboard Overview',
  'my-courses': 'Kelas Saya',
  'course-detail': 'Ruang Belajar & Video',
  'kelas-digital': 'Kelas Digital & Diskusi',
  'bank-soal': 'Bank Soal',
  assignments: 'Tugas & Kuis',
  grades: 'Nilai Saya',
  'admin-users': 'Pengguna & Peran',
  'admin-courses': 'Kelola Semua Kelas',
  'admin-grading': 'Pantau Nilai & Tugas',
  'admin-announcements': 'Kelola Pengumuman',
  'guru-beranda': 'Ruang Guru — Beranda',
  'guru-pendahuluan': '01 Pendahuluan',
  'guru-materi': '02 Materi',
  'guru-game': '03 Game',
  'guru-project': '04 Project',
  'guru-evaluasi': '05 Evaluasi',
  'guru-bank-soal': '06 Bank Soal',
  'guru-cbt': '07 CBT (SEB)'
};

export function renderTopbar(state) {
  const title = VIEW_TITLES[state.activeView] || 'Dashboard';
  const localMode = isLocalPreviewMode();
  const initial = (state.user?.name || 'U').charAt(0).toUpperCase();
  const syncText = localMode
    ? 'Mode Pratinjau Lokal'
    : `Tersinkron ${formatShortTime(state.lastSyncedAt)}`;

  return `
    <div class="topbar-left">
      <button type="button" class="menu-toggle" data-action="toggle-sidebar" aria-label="Buka menu">
        ☰
      </button>
      <div class="topbar-title">${escapeHtml(title)}</div>
    </div>

    <div class="topbar-right">
      <div class="sync-status" title="Status koneksi Google Spreadsheet">
        <span class="sync-dot ${localMode ? 'local' : ''}"></span>
        <span>${escapeHtml(syncText)}</span>
      </div>

      <button
        type="button"
        class="btn btn-outline btn-sm"
        data-action="sync-data"
        ${state.isSyncing ? 'disabled' : ''}
      >
        ${state.isSyncing ? 'Menyinkron...' : '↻ Sinkron'}
      </button>

      <div class="user-chip">
        <div class="user-avatar">${escapeHtml(initial)}</div>
        <span class="user-meta">${escapeHtml(state.user?.name || 'Pengguna')}</span>
      </div>

      ${
        state.user?.role === 'guest'
          ? `<button type="button" class="btn btn-primary btn-sm" data-action="go-login">
              Login
            </button>`
          : `<button type="button" class="btn btn-outline btn-sm" data-action="logout">
              Keluar
            </button>`
      }
    </div>
  `;
}
