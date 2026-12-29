import { escapeHtml } from '../lib/dom.js';
import { isAdminRole } from '../lib/auth.js';
import { getCourseAssignments, isCourseCompleted } from '../state/store.js';

export function renderAnnouncementBanner(state) {
  const activeAnnouncements = state.announcements.filter((a) => a.is_active);
  if (activeAnnouncements.length === 0) return '';
  const latest = activeAnnouncements[0];
  if (state.dismissedAnnouncementId === latest.id) return '';

  return `
    <div class="announcement-banner" role="region" aria-label="Pengumuman Kelas">
      <div>
        <strong>📢 ${escapeHtml(latest.title)}</strong>
        <p>${escapeHtml(latest.message)}</p>
      </div>
      <button
        type="button"
        class="btn btn-outline btn-sm"
        data-dismiss-announcement="${escapeHtml(latest.id)}"
        aria-label="Tutup pengumuman"
      >
        Tutup
      </button>
    </div>
  `;
}

export function renderCourseGrid(state, heading = 'Daftar Seluruh Kelas') {
  const admin = isAdminRole(state.user);
  const query = state.searchQuery.trim().toLowerCase();

  const filteredCourses = state.courses.filter((course) => {
    const matchesQuery =
      !query ||
      course.title.toLowerCase().includes(query) ||
      course.category.toLowerCase().includes(query) ||
      course.description.toLowerCase().includes(query);

    if (!matchesQuery) return false;

    if (admin) {
      if (state.filterStatus === 'published') return course.is_published;
      if (state.filterStatus === 'draft') return !course.is_published;
      return true;
    }

    const done = isCourseCompleted(course.id);
    if (state.filterStatus === 'completed') return done;
    if (state.filterStatus === 'incomplete') return !done;
    return true;
  });

  const filterButtons = admin
    ? [
        { key: 'all', label: 'Semua' },
        { key: 'published', label: 'Terpublikasi' },
        { key: 'draft', label: 'Draft' }
      ]
    : [
        { key: 'all', label: 'Semua' },
        { key: 'incomplete', label: 'Belum Selesai' },
        { key: 'completed', label: 'Selesai' }
      ];

  return `
    <section class="form-stack" style="gap: 16px;">
      <div class="section-head">
        <div>
          <h2 class="section-title">${escapeHtml(heading)}</h2>
          <p class="section-subtitle">Pilih kelas/modul untuk memutar video pembelajaran dan mengerjakan evaluasi.</p>
        </div>

        <div class="toolbar">
          <input
            type="search"
            class="input"
            style="width: 220px;"
            placeholder="Cari materi..."
            value="${escapeHtml(state.searchQuery)}"
            data-action="search-courses"
          />
          ${filterButtons
            .map(
              (f) => `
              <button
                type="button"
                class="btn btn-sm ${state.filterStatus === f.key ? 'btn-primary' : 'btn-outline'}"
                data-filter-courses="${f.key}"
              >
                ${escapeHtml(f.label)}
              </button>
            `
            )
            .join('')}
        </div>
      </div>

      ${
        filteredCourses.length === 0
          ? `<div class="empty-state">Tidak ada materi yang sesuai dengan filter saat ini.</div>`
          : `
            <div class="courses-grid">
              ${filteredCourses
                .map((course) => {
                  const done = isCourseCompleted(course.id);
                  const asgCount = getCourseAssignments(course.id).length;
                  const statusBadge = admin
                    ? course.is_published
                      ? '<span class="badge badge-success">Terpublikasi</span>'
                      : '<span class="badge badge-warning">Draft</span>'
                    : done
                      ? '<span class="badge badge-success">✓ Selesai</span>'
                      : '<span class="badge badge-neutral">Belum Selesai</span>';

                  return `
                    <article class="course-card">
                      <div class="course-card-top">
                        <span class="course-tag">${escapeHtml(course.category || 'MODUL')}</span>
                        ${statusBadge}
                      </div>
                      <h3 class="course-title">${escapeHtml(course.title)}</h3>
                      <p class="course-desc">${escapeHtml(course.description || 'Tidak ada deskripsi singkat.')}</p>
                      <div class="course-footer">
                        <span>Urutan #${Number(course.order_index || 1)} • ${asgCount} Evaluasi</span>
                        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                          ${
                            state.activeView === 'overview'
                              ? `<button
                                  type="button"
                                  class="btn btn-outline btn-sm"
                                  data-select-dashboard-video="${escapeHtml(course.id)}"
                                >
                                  ▶ Putar
                                </button>`
                              : ''
                          }
                          <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            data-open-course="${escapeHtml(course.id)}"
                          >
                            Buka Kelas →
                          </button>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
      }
    </section>
  `;
}
