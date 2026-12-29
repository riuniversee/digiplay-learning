import { escapeHtml } from '../lib/dom.js';
import { isAdminRole } from '../lib/auth.js';

const ADMIN_MENU = [
  { id: 'overview', label: 'Dashboard Overview', icon: '◫' },
  { id: 'admin-users', label: 'Pengguna & Peran', icon: '👥' },
  { id: 'admin-courses', label: 'Semua Kelas', icon: '📚' },
  { id: 'admin-grading', label: 'Pantau Nilai & Tugas', icon: '📝' },
  { id: 'admin-announcements', label: 'Pengumuman', icon: '📢' },
  { id: 'kelas-digital', label: 'Kelas Digital', icon: '💬' },
  { id: 'bank-soal', label: 'Bank Soal', icon: '🗂️' },
  { id: 'guru-bank-soal', label: 'Ruang Guru (Kelola)', icon: '🎓' }
];

const STUDENT_MENU = [
  { id: 'overview', label: 'Dashboard Overview', icon: '◫' },
  { id: 'my-courses', label: 'Kelas Saya', icon: '📚' },
  { id: 'kelas-digital', label: 'Kelas Digital', icon: '💬' },
  { id: 'bank-soal', label: 'Bank Soal', icon: '🗂️' },
  { id: 'assignments', label: 'Tugas & Kuis', icon: '📝' },
  { id: 'grades', label: 'Nilai Saya', icon: '🏅' }
];

const GUEST_MENU = [
  { id: 'overview', label: 'Dashboard Overview', icon: '◫' },
  { id: 'my-courses', label: 'Kelas Saya', icon: '📚' },
  { id: 'kelas-digital', label: 'Kelas Digital', icon: '💬' }
];

export function renderSidebar(state) {
  const admin = isAdminRole(state.user);
  const isGuest = state.user?.role === 'guest';
  const menu = admin ? ADMIN_MENU : isGuest ? GUEST_MENU : STUDENT_MENU;
  const roleLabel = admin ? 'Admin / Pengajar' : isGuest ? 'Pengunjung' : 'Student / Siswa';

  return `
    <div class="sidebar-brand">
      <div class="brand-mark">L</div>
      <span>Spreadsheet LMS</span>
    </div>

    <div class="sidebar-section">
      <div class="sidebar-heading">AKSES SISTEM</div>
      <div class="role-pill">
        <span>Peran Aktif</span>
        <span class="badge ${admin ? 'badge-warning' : 'badge-success'}">${escapeHtml(roleLabel)}</span>
      </div>

      <nav class="nav-list" aria-label="Menu Navigasi">
        ${menu
          .map((item) => {
            const isActive =
              state.activeView === item.id ||
              (state.activeView === 'course-detail' && item.id === (admin ? 'admin-courses' : 'my-courses'));
            return `
              <button
                type="button"
                class="nav-item ${isActive ? 'active' : ''}"
                data-nav-view="${item.id}"
              >
                <span aria-hidden="true">${item.icon}</span>
                <span>${escapeHtml(item.label)}</span>
              </button>
            `;
          })
          .join('')}
      </nav>
    </div>

    <div class="sidebar-footer">
      ${
        isGuest
          ? `<button type="button" class="btn btn-primary btn-sm btn-block" data-action="go-login">
              Masuk / Login →
            </button>`
          : `<div>Masuk sebagai:</div>
            <strong style="color: var(--text-primary); word-break: break-all;">
              ${
                admin
                  ? escapeHtml(state.user?.email || '-')
                  : escapeHtml(
                      `Kelas ${state.user?.class_name || '-'} • Absen ${state.user?.absen || '-'}`
                    )
              }
            </strong>`
      }
    </div>
  `;
}
