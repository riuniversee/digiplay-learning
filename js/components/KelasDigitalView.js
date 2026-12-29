import { escapeHtml, formatDateTime } from '../lib/dom.js';

export function renderKelasDigitalView(state) {
  const messages = state.diskusiList || [];

  return `
    <section class="form-stack" style="gap: 18px;">
      <div class="section-head">
        <div>
          <h1 class="section-title">Kelas Digital & Forum Diskusi</h1>
          <p class="section-subtitle">Berdiskusi seputar materi pembelajaran, tugas, dan Desain UI/UX bersama teman sekelas dan guru.</p>
        </div>
        <span class="badge badge-neutral">${messages.length} Pesan</span>
      </div>

      <div class="card form-stack" style="gap: 14px;">
        <div class="form-stack" style="gap: 10px; max-height: 420px; overflow-y: auto; padding-right: 4px;">
          ${
            messages.length === 0
              ? `<div class="empty-state">Belum ada pesan diskusi. Mulai percakapan pertama!</div>`
              : messages
                  .map((item) => {
                    const isAdminMsg = item.role === 'admin';
                    return `
                      <div
                        style="
                          padding: 12px 14px;
                          border-radius: 10px;
                          border: 1px solid var(--border-color);
                          background: ${isAdminMsg ? 'var(--accent-soft)' : 'var(--bg-subtle)'};
                        "
                      >
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
                          <div style="display: flex; align-items: center; gap: 8px;">
                            <strong style="font-size: 0.88rem;">${escapeHtml(item.sender)}</strong>
                            <span class="badge ${isAdminMsg ? 'badge-warning' : 'badge-neutral'}">
                              ${isAdminMsg ? 'Guru / Admin' : 'Siswa'}
                            </span>
                          </div>
                          <span style="font-size: 0.74rem; color: var(--text-muted);">
                            ${escapeHtml(formatDateTime(item.created_at))}
                          </span>
                        </div>
                        <p style="margin-top: 6px; font-size: 0.9rem; color: var(--text-secondary); white-space: pre-line;">
                          ${escapeHtml(item.message)}
                        </p>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>

        <form
          class="form-stack"
          style="padding-top: 12px; border-top: 1px solid var(--border-color); gap: 10px;"
          data-form="send-diskusi"
        >
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <input
              type="text"
              name="message"
              class="input"
              style="flex: 1; min-width: 220px;"
              placeholder="Tulis pertanyaan atau tanggapan Anda di Kelas Digital..."
              required
            />
            <button type="submit" class="btn btn-primary">
              Kirim Pesan →
            </button>
          </div>
        </form>
      </div>
    </section>
  `;
}
