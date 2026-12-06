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

async function refreshAccount() {
  const slot = document.getElementById('nav-account');
  if (!slot) return;

  const res = await apiFetch('/api/auth/me');
  if (!res || res.status === 401) {
    slot.innerHTML = '<a href="/auth/login.html">Sign in</a><a href="/auth/register.html">Create account</a>';
    return;
  }

  const user = await readJson(res);
  if (!user.username) {
    slot.innerHTML = '<a href="/auth/login.html">Sign in</a>';
    return;
  }

  const admin = Number(user.is_admin) === 1 ? ' · Admin' : '';
  slot.innerHTML =
    '<span class="who">' + escapeHtml(user.username) + escapeHtml(admin) + '</span>' +
    '<button type="button" class="linkish" id="sign-out">Sign out</button>';

  document.getElementById('sign-out').addEventListener('click', async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  });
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
