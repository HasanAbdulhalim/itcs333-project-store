'use strict';

function money(value) {
  return Number(value).toFixed(2);
}

function stockLabel(stock) {
  const n = Number(stock);
  if (n <= 0) return 'Out of stock';
  if (n <= 10) return 'Few left';
  return 'In stock';
}

function ensureMobileAccount() {
  const nav = document.getElementById('nav-links');
  if (!nav || document.getElementById('mobile-account')) return;
  const box = document.createElement('div');
  box.id = 'mobile-account';
  box.className = 'mobile-account';
  nav.appendChild(box);
}

function paintAccount(html) {
  const slot = document.getElementById('nav-account');
  const mobile = document.getElementById('mobile-account');
  if (slot) slot.innerHTML = html;
  if (mobile) mobile.innerHTML = html;
  document.querySelectorAll('.sign-out').forEach((button) => {
    button.addEventListener('click', async () => {
      await apiFetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/';
    });
  });
}

async function refreshAccount() {
  const slot = document.getElementById('nav-account');
  if (!slot) return;
  ensureMobileAccount();

  const res = await apiFetch('/api/auth/me');
  if (!res || res.status === 401) {
    paintAccount('<a href="/auth/login.html">Sign in</a><a href="/auth/register.html">Create account</a>');
    return;
  }

  const user = await readJson(res);
  if (!user.username) {
    paintAccount('<a href="/auth/login.html">Sign in</a>');
    return;
  }

  const desk = Number(user.is_admin) === 1 ? '<a href="/admin/">Desk</a>' : '';
  paintAccount(
    desk +
    '<span class="who">' + escapeHtml(user.username) + '</span>' +
    '<button type="button" class="linkish sign-out">Sign out</button>'
  );
}

function initMenu() {
  const btn = document.getElementById('menu-btn');
  const nav = document.getElementById('nav-links');
  if (!btn || !nav) return;
  btn.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? 'Close' : 'Menu';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initMenu();
  refreshAccount();
});
