// Shared frontend shell. apiFetch shows a banner on 503 / network failure
// so a missing module does not crash the page.

'use strict';

function showBanner(message) {
  const banner = document.getElementById('error-banner');
  if (!banner) return;
  banner.textContent = message;
  banner.style.display = 'block';
}

function hideBanner() {
  const banner = document.getElementById('error-banner');
  if (banner) banner.style.display = 'none';
}

async function apiFetch(path, options) {
  const opts = Object.assign({ credentials: 'same-origin', cache: 'no-store' }, options || {});
  try {
    const res = await fetch(path, opts);
    if (res.status === 503) {
      showBanner('A service is temporarily unavailable. Some features may not work.');
      return null;
    }
    return res;
  } catch (e) {
    if (e && e.name === 'AbortError') return null;
    showBanner('A service is unreachable. Some features may not work.');
    return null;
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

async function readJson(res) {
  try {
    return await res.json();
  } catch (e) {
    return {};
  }
}
