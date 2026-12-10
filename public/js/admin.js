'use strict';

async function mountDesk() {
  const root = document.getElementById('desk-root');
  if (!root) return;
  if (root.deskAbort) root.deskAbort.abort();
  const controller = new AbortController();
  root.deskAbort = controller;
  const mountId = Number(root.dataset.mountId || 0) + 1;
  root.dataset.mountId = String(mountId);

  const me = await apiFetch('/api/auth/me');
  if (!me || me.status === 401) {
    window.location.href = '/auth/login.html?next=' + encodeURIComponent('/admin/');
    return;
  }
  const user = await readJson(me);
  if (Number(user.is_admin) !== 1) {
    root.innerHTML = '<p class="quiet">This desk is for the store account.</p>';
    return;
  }

  const cats = await apiFetch('/api/catalog/categories', { signal: controller.signal });
  if (Number(root.dataset.mountId) !== mountId) return;
  const products = await apiFetch('/api/catalog/products?ts=' + Date.now(), {
    signal: controller.signal,
    headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
  });
  if (Number(root.dataset.mountId) !== mountId) return;
  const catBody = cats && cats.ok ? await readJson(cats) : { data: [] };
  const productBody = products && products.ok ? await readJson(products) : { data: [] };
  const lineOptions = (catBody.data || []).map((line) =>
    '<option value="' + Number(line.id) + '">' + escapeHtml(line.name) + '</option>'
  ).join('') || '<option value="1">Stationery</option>';
  const productOptions = (productBody.data || []).map((product) =>
    '<option value="' + Number(product.id) + '">' +
      escapeHtml(product.name) + ' (' + Number(product.stock) + ' in stock)' +
    '</option>'
  ).join('');

  root.innerHTML =
    '<div class="desk-grid">' +
      '<div>' +
        '<form id="desk-form">' +
          '<h2>Add a piece</h2>' +
          '<div class="field"><label for="category_id">Line</label>' +
            '<select id="category_id" name="category_id">' + lineOptions + '</select></div>' +
          '<div class="field"><label for="name">Name</label><input id="name" name="name" type="text" required></div>' +
          '<div class="field"><label for="price">Price</label><input id="price" name="price" type="number" min="0" step="0.01" required></div>' +
          '<div class="field"><label for="stock">Stock</label><input id="stock" name="stock" type="number" min="0" step="1" value="0"></div>' +
          '<button class="btn btn-dark" type="submit">Add the piece</button>' +
          '<p class="form-note" id="desk-note" role="status" aria-live="polite"></p>' +
        '</form>' +
        '<form id="restock-form">' +
          '<h2>Restock a piece</h2>' +
          '<div class="field"><label for="restock-product">Piece</label>' +
            '<select id="restock-product" name="product_id"' + (productOptions ? '' : ' disabled') + '>' +
              (productOptions || '<option value="">No pieces available</option>') +
            '</select></div>' +
          '<div class="field"><label for="restock-qty">Add to stock</label>' +
            '<input id="restock-qty" name="qty" type="number" min="1" step="1" value="1" required' +
              (productOptions ? '' : ' disabled') + '></div>' +
          '<button class="btn btn-dark" type="submit"' + (productOptions ? '' : ' disabled') + '>Restock</button>' +
          '<p class="form-note" id="restock-note" role="status" aria-live="polite"></p>' +
        '</form>' +
      '</div>' +
      '<div>' +
        '<h2>Sales</h2>' +
        '<div id="sales-root"><p class="quiet">Loading the report.</p></div>' +
      '</div>' +
    '</div>';

  document.getElementById('desk-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const note = document.getElementById('desk-note');
    note.textContent = '';
    const form = event.currentTarget;
    const res = await apiFetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: Number(form.category_id.value),
        name: form.name.value.trim(),
        price: Number(form.price.value),
        stock: Number(form.stock.value)
      })
    });
    if (!res) return;
    const body = await readJson(res);
    if (res.status === 201) {
      note.style.color = '#1a1a1a';
      note.textContent = body.name + ' is in the range.';
      form.name.value = '';
      await refreshRestockOptions();
      loadSales();
      return;
    }
    note.style.color = '#8d1d18';
    note.textContent = body.error === 'FORBIDDEN' ? 'This account cannot add pieces.' : 'Check the fields and try again.';
  });

  document.getElementById('restock-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const note = document.getElementById('restock-note');
    const productId = Number(form.product_id.value);
    const amount = Number(form.qty.value);
    note.style.color = '#8d1d18';
    note.textContent = '';

    if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(amount) || amount < 1) {
      note.textContent = 'Choose a piece and enter a positive whole number.';
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    const current = await apiFetch('/api/catalog/products/' + encodeURIComponent(productId));
    if (!current || !current.ok) {
      button.disabled = false;
      note.textContent = 'The piece could not be loaded.';
      return;
    }

    const product = await readJson(current);
    const res = await apiFetch('/api/admin/products/' + encodeURIComponent(productId), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: Number(product.category_id),
        name: product.name,
        price: Number(product.price),
        stock_delta: amount
      })
    });
    button.disabled = false;
    if (!res) {
      note.textContent = 'The restock service is unavailable.';
      return;
    }

    const body = await readJson(res);
    if (!res.ok) {
      note.textContent = body.error === 'FORBIDDEN'
        ? 'This account cannot restock pieces.'
        : 'The piece could not be restocked.';
      return;
    }

    note.style.color = '#1a1a1a';
    note.textContent = body.name + ' now has ' + body.stock + ' in stock.';
    form.qty.value = '1';
    const option = form.product_id.querySelector('option[value="' + productId + '"]');
    if (option) option.textContent = body.name + ' (' + body.stock + ' in stock)';
  });

  loadSales();
}

async function refreshRestockOptions() {
  const select = document.getElementById('restock-product');
  const qty = document.getElementById('restock-qty');
  const button = document.querySelector('#restock-form button[type="submit"]');
  if (!select || !qty || !button) return;

  const res = await apiFetch('/api/catalog/products');
  if (!res || !res.ok) return;
  const body = await readJson(res);
  const rows = Array.isArray(body.data) ? body.data : [];
  select.innerHTML = rows.map((product) =>
    '<option value="' + Number(product.id) + '">' +
      escapeHtml(product.name) + ' (' + Number(product.stock) + ' in stock)' +
    '</option>'
  ).join('') || '<option value="">No pieces available</option>';
  const disabled = rows.length === 0;
  select.disabled = disabled;
  qty.disabled = disabled;
  button.disabled = disabled;
}

async function loadSales() {
  const host = document.getElementById('sales-root');
  if (!host) return;
  const res = await apiFetch('/api/admin/reports/sales');
  if (!res) {
    host.innerHTML = '<p class="quiet">The report is unavailable.</p>';
    return;
  }
  const body = await readJson(res);
  if (!res.ok) {
    host.innerHTML = '<p class="quiet">The report could not be opened.</p>';
    return;
  }
  const rows = Array.isArray(body.data) ? body.data : [];
  host.innerHTML =
    '<p class="sum">' + money(body.revenue || 0) + ' <span>BHD</span></p>' +
    (rows.length
      ? '<div class="table-scroll"><table class="ledger"><thead><tr><th>Order</th><th>When</th><th>Total</th></tr></thead><tbody>' +
        rows.map((row) =>
          '<tr><td>' + Number(row.order_id) + '</td><td>' + escapeHtml(row.created_at) +
          '</td><td>' + money(row.total) + ' BHD</td></tr>'
        ).join('') + '</tbody></table></div>'
      : '<p class="quiet">No sales yet.</p>');
}

document.addEventListener('DOMContentLoaded', () => {
  window.setTimeout(mountDesk, 150);
});
