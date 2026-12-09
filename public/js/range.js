'use strict';

function pieceCard(product) {
  const src = productImage(product);
  const image = src
    ? '<img src="' + src + '" alt="">'
    : tileFallback(product.name, product.category_id);
  return (
    '<a class="piece" href="/catalog/product.html?id=' + encodeURIComponent(product.id) + '">' +
      '<div class="piece-media">' + image + '</div>' +
      '<div class="piece-copy">' +
        '<h3>' + escapeHtml(product.name) + '</h3>' +
        '<p><span>' + money(product.price) + ' BHD</span><span>' + escapeHtml(stockLabel(product.stock)) + '</span></p>' +
      '</div>' +
    '</a>'
  );
}

async function loadProductList(list, categoryId, q, featured) {
  if (!list) return;
  const params = new URLSearchParams();
  if (categoryId) params.set('category_id', String(categoryId));
  if (q) params.set('q', q);
  const path = '/api/catalog/products' + (params.toString() ? '?' + params.toString() : '');
  const res = await apiFetch(path);
  if (!res) {
    list.innerHTML = '<p class="quiet">The range is unavailable right now.</p>';
    return;
  }
  const body = await readJson(res);
  let rows = Array.isArray(body.data) ? body.data : [];
  if (featured) rows = rows.filter((product) => PRODUCT_MEDIA[Number(product.id)]);
  if (!rows.length) {
    list.innerHTML = '<p class="quiet">Nothing in the range matches that.</p>';
    return;
  }
  list.innerHTML = rows.map(pieceCard).join('');
}

async function mountHome() {
  const lines = document.getElementById('line-list');
  const list = document.getElementById('product-list');
  if (lines) {
    const res = await apiFetch('/api/catalog/categories');
    if (res) {
      const body = await readJson(res);
      const rows = Array.isArray(body.data) ? body.data : [];
      lines.innerHTML = rows.map((cat, index) => {
        const src = CATEGORY_MEDIA[cat.id] || '';
        const num = String(index + 1).padStart(2, '0');
        const photo = src ? '<img src="' + src + '" alt="">' : '';
        return (
          '<a class="series" href="/catalog/?category=' + encodeURIComponent(cat.id) + '">' +
            photo +
            '<span class="series-label"><small>' + num + '</small><strong>' + escapeHtml(cat.name) + '</strong></span>' +
          '</a>'
        );
      }).join('');
    }
  }
  await loadProductList(list, '', '', true);
}

function mountCatalog() {
  const list = document.getElementById('product-list');
  const filters = document.getElementById('filter-row');
  const form = document.getElementById('search-form');
  const input = document.getElementById('q');
  if (!list) return;

  const initial = new URLSearchParams(window.location.search);
  let category = initial.get('category') || '';
  let q = initial.get('q') || '';
  if (input) input.value = q;

  function syncUrl() {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (q) params.set('q', q);
    const next = params.toString();
    history.replaceState(null, '', next ? '?' + next : window.location.pathname);
  }

  function paintFilters() {
    if (!filters) return;
    filters.querySelectorAll('button').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.category === category ? 'true' : 'false');
    });
  }

  async function refresh() {
    syncUrl();
    paintFilters();
    await loadProductList(list, category, q);
  }

  if (filters) {
    filters.addEventListener('click', (event) => {
      const btn = event.target.closest('button');
      if (!btn) return;
      category = btn.dataset.category || '';
      refresh();
    });
  }

  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      q = input ? input.value.trim() : '';
      refresh();
    });
  }

  refresh();
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.body.dataset.page === 'home') mountHome();
  if (document.body.dataset.page === 'catalog') mountCatalog();
});
