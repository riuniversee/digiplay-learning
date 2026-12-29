import { escapeHtml, formatDateTime } from '../lib/dom.js';
import { renderYouTubeIframe } from '../lib/youtube.js';

export function renderAdminCoursesView(state) {
  const editing = state.editingCourseId
    ? state.courses.find((c) => c.id === state.editingCourseId)
    : null;

  const previewUrl =
    editing?.youtube_embed_src || 'https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV';

  return `
    <div class="admin-split">
      <form class="card form-stack" data-form="save-course">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <h2 class="section-title">${editing ? 'Edit Materi Kelas' : 'Tambah Materi Baru'}</h2>
          ${
            editing
              ? `<button type="button" class="btn btn-outline btn-sm" data-action="cancel-edit-course">Batal</button>`
              : ''
          }
        </div>

        <input type="hidden" name="id" value="${escapeHtml(editing?.id || '')}" />

        <div class="field">
          <label for="course-title">Judul Materi</label>
          <input
            id="course-title"
            name="title"
            type="text"
            class="input"
            placeholder="Contoh: Pengenalan Animasi 3D"
            value="${escapeHtml(editing?.title || '')}"
            required
          />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 110px; gap: 10px;">
          <div class="field">
            <label for="course-category">Kategori / Modul</label>
            <input
              id="course-category"
              name="category"
              type="text"
              class="input"
              placeholder="MODUL 01"
              value="${escapeHtml(editing?.category || '')}"
            />
          </div>

          <div class="field">
            <label for="course-order">Urutan</label>
            <input
              id="course-order"
              name="order_index"
              type="number"
              class="input"
              min="1"
              value="${Number(editing?.order_index || state.courses.length + 1)}"
              required
            />
          </div>
        </div>

        <div class="field">
          <label for="course-youtube">URL Video YouTube</label>
          <input
            id="course-youtube"
            name="youtube_url"
            type="text"
            class="input"
            placeholder="watch?v=..., youtu.be/..., embed/..., atau ID 11 karakter"
            value="${escapeHtml(editing?.youtube_embed_src || '')}"
            data-action="preview-youtube"
            required
          />
        </div>

        <div class="field">
          <label>Live Preview Video YouTube</label>
          <div id="course-youtube-preview">
            ${renderYouTubeIframe(previewUrl, editing?.title || 'Preview Video YouTube')}
          </div>
        </div>

        <div class="field">
          <label for="course-desc">Deskripsi / Ringkasan Materi</label>
          <textarea
            id="course-desc"
            name="description"
            class="textarea"
            rows="3"
            placeholder="Ringkasan materi pembelajaran..."
          >${escapeHtml(editing?.description || '')}</textarea>
        </div>

        <label style="display: flex; align-items: center; gap: 8px; font-size: 0.86rem; cursor: pointer;">
          <input
            type="checkbox"
            name="is_published"
            ${editing ? (editing.is_published ? 'checked' : '') : 'checked'}
          />
          <span>Publikasikan langsung ke siswa</span>
        </label>

        <button type="submit" class="btn btn-primary" ${state.isSubmitting ? 'disabled' : ''}>
          ${editing ? 'Simpan Perubahan' : 'Tambah Materi'}
        </button>
      </form>

      <div class="card form-stack" style="gap: 14px;">
        <div>
          <h2 class="section-title">Daftar Materi (${state.courses.length})</h2>
          <p class="section-subtitle">Kelola urutan, status publikasi, dan pratinjau video pembelajaran.</p>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Materi</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                state.courses.length === 0
                  ? '<tr><td colspan="4">Belum ada materi. Tambahkan dari formulir di samping.</td></tr>'
                  : state.courses
                      .map(
                        (c) => `
                        <tr>
                          <td><strong>${Number(c.order_index || 0)}</strong></td>
                          <td>
                            <span class="course-tag">${escapeHtml(c.category)}</span>
                            <div style="font-weight: 600; margin-top: 4px;">${escapeHtml(c.title)}</div>
                            <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">
                              ${escapeHtml(c.description || '')}
                            </div>
                          </td>
                          <td>
                            <span class="badge ${c.is_published ? 'badge-success' : 'badge-warning'}">
                              ${c.is_published ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td>
                            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                              <button type="button" class="btn btn-outline btn-sm" data-open-course="${escapeHtml(c.id)}">
                                Pratinjau
                              </button>
                              <button type="button" class="btn btn-outline btn-sm" data-edit-course="${escapeHtml(c.id)}">
                                Edit
                              </button>
                              <button type="button" class="btn btn-outline btn-sm" data-toggle-publish="${escapeHtml(c.id)}">
                                ${c.is_published ? 'Jadikan Draft' : 'Publish'}
                              </button>
                              <button type="button" class="btn btn-danger btn-sm" data-delete-course="${escapeHtml(c.id)}">
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function renderAdminUsersView(state) {
  const editing = state.editingUserId
    ? state.users.find((u) => u.id === state.editingUserId)
    : null;

  const isEditingAdmin = editing?.role === 'admin';
  const query = state.searchQuery.trim().toLowerCase();
  const filteredUsers = state.users.filter(
    (u) =>
      !query ||
      u.name.toLowerCase().includes(query) ||
      String(u.email || '').toLowerCase().includes(query) ||
      String(u.class_name || '').toLowerCase().includes(query) ||
      String(u.absen || '').toLowerCase().includes(query) ||
      u.role.toLowerCase().includes(query)
  );

  return `
    <div class="admin-split">
      <form class="card form-stack" data-form="save-user">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <h2 class="section-title">${editing ? 'Edit Akun Pengguna' : 'Tambah Akun Baru'}</h2>
          ${
            editing
              ? `<button type="button" class="btn btn-outline btn-sm" data-action="cancel-edit-user">Batal</button>`
              : ''
          }
        </div>

        <input type="hidden" name="id" value="${escapeHtml(editing?.id || '')}" />

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div class="field">
            <label for="user-role">Peran (Role)</label>
            <select id="user-role" name="role" class="select" data-action="toggle-user-role-fields">
              <option value="student" ${!isEditingAdmin ? 'selected' : ''}>Student</option>
              <option value="admin" ${isEditingAdmin ? 'selected' : ''}>Admin</option>
            </select>
          </div>

          <div class="field">
            <label for="user-status">Status Akun</label>
            <select id="user-status" name="status" class="select">
              <option value="active" ${editing?.status !== 'inactive' ? 'selected' : ''}>Active</option>
              <option value="inactive" ${editing?.status === 'inactive' ? 'selected' : ''}>Inactive</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label for="user-name">Nama Lengkap</label>
          <input
            id="user-name"
            name="name"
            type="text"
            class="input"
            value="${escapeHtml(editing?.name || '')}"
            required
          />
        </div>

        <div id="student-identity-fields" class="form-stack ${isEditingAdmin ? 'hidden' : ''}">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
            <div class="field">
              <label for="user-class">Kelas</label>
              <input
                id="user-class"
                name="class_name"
                type="text"
                class="input"
                placeholder="Contoh: 5A"
                value="${escapeHtml(editing?.class_name || '')}"
                ${!isEditingAdmin ? 'required' : ''}
              />
            </div>
            <div class="field">
              <label for="user-absen">Nomor Absen</label>
              <input
                id="user-absen"
                name="absen"
                type="text"
                class="input"
                placeholder="Contoh: 01"
                value="${escapeHtml(editing?.absen || '')}"
                ${!isEditingAdmin ? 'required' : ''}
              />
            </div>
          </div>
        </div>

        <div id="admin-auth-fields" class="form-stack ${isEditingAdmin ? '' : 'hidden'}">
          <div class="field">
            <label for="user-email">Email Admin</label>
            <input
              id="user-email"
              name="email"
              type="email"
              class="input"
              value="${escapeHtml(editing?.email || '')}"
              ${isEditingAdmin ? 'required' : ''}
            />
          </div>

          <div class="field">
            <label for="user-password">
              ${editing ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password Admin'}
            </label>
            <input
              id="user-password"
              name="password"
              type="password"
              class="input"
              placeholder="${editing ? 'Opsional' : 'Minimal 4 karakter'}"
              ${isEditingAdmin && !editing ? 'required' : ''}
            />
          </div>
        </div>

        <button type="submit" class="btn btn-primary" ${state.isSubmitting ? 'disabled' : ''}>
          ${editing ? 'Perbarui Pengguna' : 'Buat Akun'}
        </button>
      </form>

      <div class="card form-stack" style="gap: 14px;">
        <div class="section-head">
          <div>
            <h2 class="section-title">Pengguna & Peran (${filteredUsers.length})</h2>
            <p class="section-subtitle">Siswa masuk dengan Kelas & Absen; Admin masuk dengan Email & Password.</p>
          </div>
          <input
            type="search"
            class="input"
            style="width: 220px;"
            placeholder="Cari nama / kelas / email..."
            value="${escapeHtml(state.searchQuery)}"
            data-action="search-courses"
          />
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Pengguna</th>
                <th>Role</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredUsers.length === 0
                  ? '<tr><td colspan="4">Tidak ada pengguna ditemukan.</td></tr>'
                  : filteredUsers
                      .map((u) => {
                        const isSelf = u.id === state.user?.id;
                        const subInfo =
                          u.role === 'admin'
                            ? u.email || '-'
                            : `Kelas ${u.class_name || '-'} • Absen ${u.absen || '-'}`;
                        return `
                          <tr>
                            <td>
                              <strong>${escapeHtml(u.name)}</strong>
                              ${isSelf ? '<span class="badge badge-neutral">Anda</span>' : ''}
                              <div style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(subInfo)}</div>
                            </td>
                            <td>
                              <span class="badge ${u.role === 'admin' ? 'badge-warning' : 'badge-neutral'}">
                                ${escapeHtml(u.role)}
                              </span>
                            </td>
                            <td>
                              <span class="badge ${u.status === 'active' ? 'badge-success' : 'badge-danger'}">
                                ${escapeHtml(u.status)}
                              </span>
                            </td>
                            <td>
                              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                                <button type="button" class="btn btn-outline btn-sm" data-edit-user="${escapeHtml(u.id)}">
                                  Edit
                                </button>
                                ${
                                  u.role === 'admin'
                                    ? `<button type="button" class="btn btn-outline btn-sm" data-reset-password="${escapeHtml(u.id)}">
                                        Reset Password
                                      </button>`
                                    : ''
                                }
                                <button
                                  type="button"
                                  class="btn btn-danger btn-sm"
                                  data-delete-user="${escapeHtml(u.id)}"
                                  ${isSelf ? 'disabled title="Tidak dapat menghapus akun sendiri"' : ''}
                                >
                                  Hapus
                                </button>
                              </div>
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
  `;
}

export function renderAdminAnnouncementsView(state) {
  return `
    <div class="admin-split">
      <form class="card form-stack" data-form="save-announcement">
        <h2 class="section-title">Buat Pengumuman Baru</h2>

        <div class="field">
          <label for="ann-title">Judul Pengumuman</label>
          <input id="ann-title" name="title" type="text" class="input" required />
        </div>

        <div class="field">
          <label for="ann-message">Isi Pesan</label>
          <textarea id="ann-message" name="message" class="textarea" rows="4" required></textarea>
        </div>

        <label style="display: flex; align-items: center; gap: 8px; font-size: 0.86rem; cursor: pointer;">
          <input type="checkbox" name="is_active" checked />
          <span>Tampilkan aktif di dashboard siswa</span>
        </label>

        <button type="submit" class="btn btn-primary" ${state.isSubmitting ? 'disabled' : ''}>
          Terbitkan Pengumuman
        </button>
      </form>

      <div class="card form-stack" style="gap: 14px;">
        <div>
          <h2 class="section-title">Daftar Pengumuman (${state.announcements.length})</h2>
          <p class="section-subtitle">Pengumuman aktif terbaru muncul di bagian atas halaman siswa.</p>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Pengumuman</th>
                <th>Status</th>
                <th>Dibuat</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                state.announcements.length === 0
                  ? '<tr><td colspan="4">Belum ada pengumuman.</td></tr>'
                  : state.announcements
                      .map(
                        (a) => `
                        <tr>
                          <td>
                            <strong>${escapeHtml(a.title)}</strong>
                            <div style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 2px;">
                              ${escapeHtml(a.message)}
                            </div>
                          </td>
                          <td>
                            <span class="badge ${a.is_active ? 'badge-success' : 'badge-neutral'}">
                              ${a.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td>${escapeHtml(formatDateTime(a.created_at))}</td>
                          <td>
                            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                              <button type="button" class="btn btn-outline btn-sm" data-toggle-announcement="${escapeHtml(a.id)}">
                                ${a.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                              <button type="button" class="btn btn-danger btn-sm" data-delete-announcement="${escapeHtml(a.id)}">
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}
