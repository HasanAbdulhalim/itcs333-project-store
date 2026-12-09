'use strict';

async function mountDesk() {
  const root = document.getElementById('desk-root');
  if (!root) return;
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

  const cats = await apiFetch('/api/catalog/categories');
  const catBody = cats && cats.ok ? await readJson(cats) : { data: [] };
  const lineOptions = (catBody.data || []).map((line) =>
    '<option value="' + Number(line.id) + '">' + escapeHtml(line.name) + '</option>'
  ).join('') || '<option value="1">Stationery</option>';

  root.innerHTML =
    '<div class="desk-grid">' +
      '<form id="desk-form">' +
        '<h2>Add a piece</h2>' +
        '<div class="field"><label for="category_id">Line</label>' +
          '<select id="category_id" name="category_id">' + lineOptions + '</select></div>' +
        '<div class="field"><label for="name">Name</label><input id="name" name="name" type="text" required></div>' +
        '<div class="field"><label for="price">Price</label><input id="price" name="price" type="number" min="0" step="0.01" required></div>' +
        '<div class="field"><label for="stock">Stock</label><input id="stock" name="stock" type="number" min="0" step="1" value="0"></div>' +
        '<button class="btn btn-dark" type="submit">Add the piece</button>' +
        '<p class="form-note" id="desk-note"></p>' +
      '</form>' +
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
      loadSales();
      return;
    }
    note.style.color = '#8d1d18';
    note.textContent = body.error === 'FORBIDDEN' ? 'This account cannot add pieces.' : 'Check the fields and try again.';
  });

  loadSales();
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

document.addEventListener('DOMContentLoaded', mountDesk);
