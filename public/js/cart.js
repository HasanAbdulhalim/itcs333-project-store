'use strict';

function productMap(rows) {
  const map = {};
  (rows || []).forEach((row) => { map[row.id] = row; });
  return map;
}

async function mountCart() {
  const root = document.getElementById('cart-root');
  if (!root) return;

  const [cartRes, productRes] = await Promise.all([
    apiFetch('/api/cart'),
    apiFetch('/api/catalog/products')
  ]);

  if (!cartRes) {
    root.innerHTML = '<p class="quiet">The cart cannot be loaded right now.</p>';
    return;
  }
  if (cartRes.status === 401) {
    window.location.href = '/auth/login.html?next=' + encodeURIComponent('/cart/');
    return;
  }

  const cart = await readJson(cartRes);
  const products = productRes && productRes.ok ? await readJson(productRes) : { data: [] };
  const names = productMap(products.data);
  const lines = Array.isArray(cart.data) ? cart.data : [];

  if (!lines.length) {
    root.innerHTML = '<p class="quiet">The cart is empty. <a href="/catalog/">Look at the range</a></p>';
    return;
  }

  root.innerHTML =
    '<div class="table-scroll"><table class="ledger"><thead><tr><th></th><th>Piece</th><th>Qty</th><th>Amount</th><th></th></tr></thead><tbody>' +
    lines.map((line) => {
      const product = names[line.product_id];
      const name = product ? product.name : ('Piece ' + line.product_id);
      const src = productImage(product || { product_id: line.product_id });
      const photo = src
        ? '<img class="thumb" src="' + src + '" alt="">'
        : '<span class="thumb thumb-fallback" aria-hidden="true"></span>';
      return '<tr data-id="' + line.id + '">' +
        '<td>' + photo + '</td>' +
        '<td><a href="/catalog/product.html?id=' + encodeURIComponent(line.product_id) + '">' + escapeHtml(name) + '</a></td>' +
        '<td><input class="qty" type="number" min="1" value="' + Number(line.qty) + '" aria-label="Quantity"></td>' +
        '<td>' + money(line.subtotal) + ' BHD</td>' +
        '<td><button type="button" class="linkish remove">Remove</button></td>' +
      '</tr>';
    }).join('') +
    '</tbody></table></div>' +
    '<div class="checkout">' +
      '<p class="sum">' + money(cart.total) + ' <span>BHD</span></p>' +
      '<button class="btn btn-dark" type="button" id="place-order">Place the order</button>' +
    '</div>' +
    '<p class="form-note" id="cart-note"></p>';

  if (!root.dataset.wired) {
    root.dataset.wired = '1';
    root.addEventListener('change', async (event) => {
      const input = event.target.closest('.qty');
      if (!input) return;
      const row = input.closest('tr');
      const qty = Math.max(1, parseInt(input.value, 10) || 1);
      const res = await apiFetch('/api/cart/' + row.dataset.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qty: qty })
      });
      if (res && res.ok) mountCart();
    });
    root.addEventListener('click', async (event) => {
      if (event.target.closest('.remove')) {
        const row = event.target.closest('tr');
        const res = await apiFetch('/api/cart/' + row.dataset.id, { method: 'DELETE' });
        if (res && res.ok) mountCart();
        return;
      }
      if (!event.target.closest('#place-order')) return;
      const note = document.getElementById('cart-note');
      note.textContent = '';
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      if (!res) return;
      const body = await readJson(res);
      if (res.status === 201) {
        window.location.href = '/orders/order.html?id=' + encodeURIComponent(body.id);
        return;
      }
      if (body.error === 'CART_EMPTY') note.textContent = 'The cart is empty.';
      else if (body.error === 'INSUFFICIENT_STOCK') note.textContent = 'Not enough stock for one of these pieces.';
      else note.textContent = 'The order could not be placed.';
    });
  }
}

document.addEventListener('DOMContentLoaded', mountCart);
