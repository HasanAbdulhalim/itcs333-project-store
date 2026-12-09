'use strict';

const PRODUCT_MEDIA = {
  1: '/media/notebook.jpg',
  2: '/media/pen.jpg',
  3: '/media/usb.jpg',
  4: '/media/book.jpg',
  5: '/media/headphones.jpg'
};

const CATEGORY_MEDIA = {
  1: '/media/line-stationery.jpg',
  2: '/media/line-electronics.jpg',
  3: '/media/line-books.jpg'
};

const LINE_NAMES = {
  1: 'Stationery',
  2: 'Electronics',
  3: 'Books'
};

function productImage(product) {
  if (!product) return '';
  const id = Number(product.id != null ? product.id : product.product_id);
  return PRODUCT_MEDIA[id] || '';
}

function lineName(categoryId) {
  return LINE_NAMES[Number(categoryId)] || 'Campus';
}

function tileFallback(name, categoryId) {
  return '<div class="tile-fallback"><small>' + escapeHtml(lineName(categoryId)) +
    '</small><strong>' + escapeHtml(name) + '</strong></div>';
}
