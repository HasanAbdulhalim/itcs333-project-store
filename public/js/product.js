'use strict';

function safeNext(raw) {
  if (!raw || raw.charAt(0) !== '/' || raw.charAt(1) === '/') return '/';
  return raw;
}

async function mountProduct() {
  const root = document.getElementById('product-root');
  if (!root) return;
  if (root.productAbort) root.productAbort.abort();
  const controller = new AbortController();
  root.productAbort = controller;
  const mountId = Number(root.dataset.mountId || 0) + 1;
  root.dataset.mountId = String(mountId);

  const id = new URLSearchParams(window.location.search).get('id');
  if (!id) {
    root.innerHTML = '<div class="empty"><h1>Choose a piece.</h1><p>Open something from the range to see it here.</p><a class="btn btn-line" href="/catalog/">Back to the range</a></div>';
    return;
  }

  const [productRes, categoryRes] = await Promise.all([
    apiFetch('/api/catalog/products/' + encodeURIComponent(id) + '?ts=' + Date.now(), {
      signal: controller.signal,
      headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
    }),
    apiFetch('/api/catalog/categories', { signal: controller.signal })
  ]);
  if (Number(root.dataset.mountId) !== mountId) return;

  if (!productRes) {
    root.innerHTML = '<p class="quiet">This piece cannot be loaded right now.</p>';
    return;
  }
  if (productRes.status === 404) {
    root.innerHTML = '<div class="empty"><h1>Not in the range.</h1><p>This piece is not part of the store.</p><a class="btn btn-line" href="/catalog/">Back to the range</a></div>';
    return;
  }

  const product = await readJson(productRes);
  if (Number(root.dataset.mountId) !== mountId) return;
  let categoryName = 'Range';
  if (categoryRes && categoryRes.ok) {
    const cats = await readJson(categoryRes);
    const match = (cats.data || []).find((c) => Number(c.id) === Number(product.category_id));
    if (match) categoryName = match.name;
  }

  const src = productImage(product);
  const photo = src
    ? '<img src="' + src + '" alt="' + escapeHtml(product.name) + '">'
    : tileFallback(product.name, product.category_id);
  const ref = String(product.id).padStart(2, '0');
  const unavailable = Number(product.stock) <= 0;

  document.title = product.name + ' — Campus';

  root.innerHTML =
    '<p class="crumb"><a href="/catalog/">The range</a> / ' + escapeHtml(categoryName) + '</p>' +
    '<div class="detail">' +
      '<div class="shot">' + photo + '</div>' +
      '<div>' +
        '<p class="eyebrow">' + escapeHtml(categoryName) + '</p>' +
        '<h1>' + escapeHtml(product.name) + '</h1>' +
        '<p class="price-line">' + money(product.price) + ' <span>BHD</span></p>' +
        '<form class="buy" id="buy-form">' +
          '<input id="qty" type="number" min="1" value="1" aria-label="Quantity"' + (unavailable ? ' disabled' : '') + '>' +
          '<button class="btn btn-dark" type="submit"' + (unavailable ? ' disabled' : '') + '>Add to cart</button>' +
        '</form>' +
        '<p class="form-note" id="buy-note"></p>' +
        '<table class="specs">' +
          '<tr><th>Line</th><td>' + escapeHtml(categoryName) + '</td></tr>' +
          '<tr><th>Available</th><td>' + escapeHtml(String(product.stock)) + '</td></tr>' +
          '<tr><th>Reference</th><td>' + escapeHtml(ref) + '</td></tr>' +
        '</table>' +
      '</div>' +
    '</div>';

  const form = document.getElementById('buy-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const note = document.getElementById('buy-note');
    note.textContent = '';
    const qty = Math.max(1, parseInt(document.getElementById('qty').value, 10) || 1);
    const res = await apiFetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ product_id: Number(product.id), qty: qty })
    });
    if (!res) return;
    if (res.status === 401) {
      const next = '/catalog/product.html?id=' + encodeURIComponent(product.id);
      window.location.href = '/auth/login.html?next=' + encodeURIComponent(safeNext(next));
      return;
    }
    if (res.ok) {
      note.style.color = '#1a1a1a';
      note.innerHTML = 'Added. <a href="/cart/">Review the cart</a>';
      return;
    }
    const body = await readJson(res);
    if (res.status === 501 || body.error === 'NOT_IMPLEMENTED' || body.error === 'MODULE_UNAVAILABLE') {
      showBanner('The cart is not open yet. That part of the store is still being built.');
      return;
    }
    note.textContent = 'Could not add this piece.';
  });

  window.setTimeout(async () => {
    if (Number(root.dataset.mountId) !== mountId) return;
    const res = await apiFetch('/api/catalog/products/' + encodeURIComponent(id) + '?verify=' + Date.now(), {
      cache: 'reload',
      signal: controller.signal,
      headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
    });
    if (!res || !res.ok || Number(root.dataset.mountId) !== mountId) return;
    const latest = await readJson(res);
    const rows = root.querySelectorAll('.specs tr');
    const availableRow = Array.from(rows).find((row) => row.querySelector('th')?.textContent === 'Available');
    const available = availableRow ? availableRow.querySelector('td') : null;
    if (available) available.textContent = String(latest.stock);
    const unavailable = Number(latest.stock) <= 0;
    const qty = document.getElementById('qty');
    const button = form.querySelector('button[type="submit"]');
    if (qty) qty.disabled = unavailable;
    if (button) button.disabled = unavailable;
  }, 350);
}

document.addEventListener('DOMContentLoaded', () => {
  window.setTimeout(mountProduct, 150);
});
