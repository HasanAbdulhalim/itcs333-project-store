# Cart and admin fixes

These were fixed in the handlers. The contract tests do not cover every case below, so they are listed here as the behavior the store now has.

## m3 — `modules/m3_cart/handler.php`

- Adding a product that is already in the cart increases `qty` on the existing line and returns `200`. Extra lines for that same product are removed.
- `POST` and `PATCH` compare the quantity with `products.stock`. If it is higher, the response is `409 INSUFFICIENT_STOCK` with `product_id`, and the cart is not changed.

## m5 — `modules/m5_admin/handler.php`

- A logged-out call returns `401 AUTH_REQUIRED`.
- Deleting a product that is in `order_items` or `cart_items` returns `409 IN_USE` with `product_id`. It does not throw a database error.
- An unknown admin path returns `404 NOT_FOUND`.
- Create, update, and delete write a row to `admin_log`.
- The name-length check uses `mb_strlen` when that extension exists, and `strlen` otherwise.

## Frontend

- Cart reads are cache-busted, serialized, and guarded against stale responses. Quantity and remove failures remain visible to the user.
- Cart quantities are initialized from the API response after render so browser-restored values cannot overwrite them.
- Orders and order detail initialize after the shared page shell so their first render is reliable.
- Admin can restock an existing product through its existing update endpoint without changing the product's category, name, or price.
