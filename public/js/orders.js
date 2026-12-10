'use strict';

function goToLogin(next) {
  window.location.href = '/auth/login.html?next=' + encodeURIComponent(next);
}

async function mountOrders() {
  const root = document.getElementById('orders-root');
  if (!root) return;
  const res = await apiFetch('/api/orders');
  if (!res) {
    root.innerHTML = '<p class="quiet">Orders cannot be loaded right now.</p>';
    return;
  }
  if (res.status === 401) {
    goToLogin('/orders/');
    return;
  }
  const body = await readJson(res);
  const rows = Array.isArray(body.data) ? body.data : [];
  if (!rows.length) {
    root.innerHTML = '<p class="quiet">No orders yet. <a href="/catalog/">Start with the range</a></p>';
    return;
  }
  root.innerHTML =
    '<div class="table-scroll"><table class="ledger"><thead><tr><th>Order</th><th>Placed</th><th>Total</th></tr></thead><tbody>' +
    rows.map((order) =>
      '<tr><td><a href="/orders/order.html?id=' + encodeURIComponent(order.id) + '">' +
      String(order.id).padStart(2, '0') + '</a></td><td>' + escapeHtml(order.created_at) +
      '</td><td>' + money(order.total) + ' BHD</td></tr>'
    ).join('') +
    '</tbody></table></div>';
}

async function mountOrder() {
  const root = document.getElementById('order-root');
  if (!root) return;
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id) {
    root.innerHTML = '<p class="quiet"><a href="/orders/">Back to orders</a></p>';
    return;
  }
  const [orderRes, productRes] = await Promise.all([
    apiFetch('/api/orders/' + encodeURIComponent(id)),
    apiFetch('/api/catalog/products')
  ]);
  if (!orderRes) {
    root.innerHTML = '<p class="quiet">This order cannot be loaded right now.</p>';
    return;
  }
  if (orderRes.status === 401) {
    goToLogin('/orders/order.html?id=' + id);
    return;
  }
  if (orderRes.status === 403 || orderRes.status === 404) {
    root.innerHTML = '<p class="quiet">That order is not available. <a href="/orders/">Back to orders</a></p>';
    return;
  }
  const order = await readJson(orderRes);
  const products = productRes && productRes.ok ? await readJson(productRes) : { data: [] };
  const names = {};
  (products.data || []).forEach((row) => { names[row.id] = row.name; });
  document.title = 'Order ' + order.id + ' — Campus';
  root.innerHTML =
    '<p class="crumb"><a href="/orders/">Orders</a> / ' + String(order.id).padStart(2, '0') + '</p>' +
    '<h1>Order ' + String(order.id).padStart(2, '0') + '.</h1>' +
    '<p class="meta">' + escapeHtml(order.created_at) + '</p>' +
    '<div class="table-scroll"><table class="ledger"><thead><tr><th>Piece</th><th>Qty</th><th>Price</th></tr></thead><tbody>' +
    (order.items || []).map((item) => {
      const name = names[item.product_id] || ('Piece ' + item.product_id);
      return '<tr><td>' + escapeHtml(name) + '</td><td>' + Number(item.qty) +
        '</td><td>' + money(item.unit_price) + ' BHD</td></tr>';
    }).join('') +
    '</tbody></table></div>' +
    '<p class="sum">' + money(order.total) + ' <span>BHD</span></p>';
}

document.addEventListener('DOMContentLoaded', () => {
  window.setTimeout(() => {
    if (document.body.dataset.page === 'orders') mountOrders();
    if (document.body.dataset.page === 'order') mountOrder();
  }, 150);
});
