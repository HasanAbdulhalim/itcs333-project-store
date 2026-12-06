'use strict';

function safeNext(raw) {
  if (!raw || raw.charAt(0) !== '/' || raw.charAt(1) === '/') return '/';
  return raw;
}

function fieldMessage(el, text) {
  if (!el) return;
  el.textContent = text || '';
}

async function submitAuth(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const mode = form.dataset.mode;
  const note = document.getElementById('form-note');
  const username = form.username.value.trim();
  const password = form.password.value;
  fieldMessage(note, '');

  if (!username || !password) {
    fieldMessage(note, 'Enter a name and a password.');
    return;
  }

  const path = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
  const res = await apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ username: username, password: password })
  });
  if (!res) return;

  const body = await readJson(res);

  if (mode === 'register' && res.status === 201) {
    const login = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    });
    if (login && login.status === 200) {
      window.location.href = '/';
      return;
    }
    window.location.href = '/auth/login.html';
    return;
  }

  if (mode === 'login' && res.status === 200) {
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));
    window.location.href = next;
    return;
  }

  if (res.status === 409) {
    fieldMessage(note, 'That name is already registered.');
    return;
  }
  if (res.status === 401) {
    fieldMessage(note, 'Those details do not match an account.');
    return;
  }
  if (res.status === 422 && body.fields) {
    const parts = Object.keys(body.fields).map((key) => key + ' is ' + body.fields[key]);
    fieldMessage(note, parts.join('. ') + '.');
    return;
  }
  fieldMessage(note, 'Something went wrong. Try again.');
}

function initPasswordToggle() {
  document.querySelectorAll('[data-show-pass]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.getAttribute('data-show-pass'));
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.textContent = showing ? 'Show' : 'Hide';
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('auth-form');
  if (form) form.addEventListener('submit', submitAuth);
  initPasswordToggle();
});
