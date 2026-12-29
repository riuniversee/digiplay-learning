import { escapeHtml } from './dom.js';

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Mengubah berbagai format URL YouTube (watch?v=, youtu.be/, embed/, shorts/, atau ID 11 karakter)
 * menjadi URL embed terstandar: https://www.youtube.com/embed/{VIDEO_ID}[?si=...]
 */
export function parseYouTubeEmbedUrl(rawInput) {
  const input = String(rawInput || '').trim();
  if (!input) return null;

  if (YOUTUBE_ID_REGEX.test(input)) {
    return `https://www.youtube.com/embed/${input}`;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(input);
  } catch {
    return null;
  }

  const host = parsedUrl.hostname.replace(/^www\./, '').toLowerCase();
  let videoId = '';

  if (host === 'youtu.be') {
    videoId = parsedUrl.pathname.replace(/^\//, '').split('/')[0];
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    if (parsedUrl.pathname === '/watch') {
      videoId = parsedUrl.searchParams.get('v') || '';
    } else if (
      parsedUrl.pathname.startsWith('/embed/') ||
      parsedUrl.pathname.startsWith('/shorts/') ||
      parsedUrl.pathname.startsWith('/live/')
    ) {
      videoId = parsedUrl.pathname.split('/')[2] || '';
    }
  }

  if (!YOUTUBE_ID_REGEX.test(videoId)) {
    return null;
  }

  const siParam = parsedUrl.searchParams.get('si');
  return siParam
    ? `https://www.youtube.com/embed/${videoId}?si=${encodeURIComponent(siParam)}`
    : `https://www.youtube.com/embed/${videoId}`;
}

/**
 * Menghasilkan kontainer responsif 16:9 dengan <iframe> YouTube resmi.
 */
export function renderYouTubeIframe(embedSrc, title = 'YouTube video player') {
  const normalized = parseYouTubeEmbedUrl(embedSrc);
  if (!normalized) {
    return `
      <div class="video-empty">
        <p>URL video YouTube tidak valid atau belum tersedia.</p>
      </div>
    `;
  }

  return `
    <div class="video-frame">
      <iframe
        width="560"
        height="315"
        src="${escapeHtml(normalized)}"
        title="${escapeHtml(title || 'YouTube video player')}"
        frameborder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
    </div>
  `;
}
