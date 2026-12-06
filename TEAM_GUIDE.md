# Campus Marketplace — team guide

This file is for the rest of the group. Modules **m1_auth** and **m2_catalog** are implemented, including the storefront pages for sign-in and the product range. Cart, orders, and admin are still yours.

The project is graded per module. Your contract tests run against stubs of the other modules, so you can build your part without waiting for a teammate. Do not edit `tests/`, `stubs/`, `src/`, `.github/`, or `contracts/`. The grader replaces those with the instructor copies.

## What is done

| Module | Owner files | Status |
|---|---|---|
| m1_auth | `modules/m1_auth/handler.php`, `public/auth/` | Done. Register, login, logout, current user. |
| m2_catalog | `modules/m2_catalog/handler.php`, `public/catalog/`, home page | Done. Product list, one product, categories, search, category filter. |
| m3_cart | `modules/m3_cart/handler.php` | Not started. Handler still returns 501. |
| m4_orders | `modules/m4_orders/handler.php` | Not started. Handler still returns 501. |
| m5_admin | `modules/m5_admin/handler.php` | Optional for a team of four. Left unassigned. |

Shared storefront (safe to extend, do not break `apiFetch`):

- `public/index.html` — home
- `public/css/site.css` — the visual system
- `public/app.js` — `apiFetch`, `showBanner`, `escapeHtml`, `readJson`
- `public/js/shell.js` — header account slot (sign in / sign out)
- `public/js/media.js` — photo paths for the five seeded products
- `public/media/` — photographs

Seeded logins (password for both is `password`):

- `student` — normal shopper
- `admin` — `is_admin` is 1

## How the two finished modules behave

### Accounts — `/api/auth/`

Passwords are stored with `password_hash` (bcrypt, so the hash starts with `$2y$`). A successful login calls `session_regenerate_id(true)` and sets `$_SESSION['user_id']` and `$_SESSION['username']`. Cart and orders should treat a missing `user_id` as `401 AUTH_REQUIRED`.

| Request | Success | Errors |
|---|---|---|
| `POST /api/auth/register` | `201` `{ id, username, is_admin }` | `409 USERNAME_TAKEN`, `422 VALIDATION` |
| `POST /api/auth/login` | `200` `{ id, username, is_admin, token }` | `401 INVALID_CREDENTIALS` |
| `POST /api/auth/logout` | `200` `{ ok: true }` | — |
| `GET /api/auth/me` | `200` `{ id, username, is_admin }` | `401 AUTH_REQUIRED` |

`is_admin` on register is optional. The sign-up page does not send it, so new accounts are students. The seeded admin stays admin.

Pages: `/auth/login.html`, `/auth/register.html`. After register, the page logs the person in and returns home. Login honors `?next=` only when it is a path on this site (starts with `/` and not `//`).

### Catalogue — `/api/catalog/`

Read only. Creating or editing products belongs to admin, not this module.

| Request | Success | Errors |
|---|---|---|
| `GET /api/catalog/products` | `200` `{ data: [ product, ... ] }` | — |
| `GET /api/catalog/products?category_id=2` | same, filtered | — |
| `GET /api/catalog/products?q=notebook` | same, name search, case-insensitive | — |
| `GET /api/catalog/products/{id}` | `200` product | `404 NOT_FOUND` |
| `GET /api/catalog/categories` | `200` `{ data: [ { id, name } ] }` | — |

Product shape: `{ id, category_id, name, price, stock }`.

Pages: `/` (home), `/catalog/` (filters and search), `/catalog/product.html?id=1`.

The product page posts `{ product_id, qty }` to `POST /api/cart`. Until the cart module exists, that returns 501 and the page shows a banner instead of crashing. If the shopper is not signed in, it sends them to login and back to the same product. When your cart returns `201`, the page already says the piece was added. You do not need to change the product page for the happy path.

## What you still build

Fill your name and student id in `TEAM.md`. Suggested split for the four of us: auth and catalogue are taken; one person takes cart; one person takes orders; admin stays optional.

### Cart — `modules/m3_cart/handler.php`

Contract: `contracts/cart.md`. Needs a signed-in user. Read the price from the `products` table with your own SQL. Do not `include` the catalogue handler.

- `GET /api/cart` — lines plus `total`. `401` if logged out.
- `POST /api/cart` — body `{ product_id, qty }`. `201` line, `404 PRODUCT_NOT_FOUND`, `422` if qty < 1.
- `PATCH /api/cart/{id}` — new qty.
- `DELETE /api/cart/{id}` — `{ deleted: true }`.

Line shape: `{ id, product_id, qty, unit_price, subtotal }`.

Add a page at `public/cart/index.html`. Reuse the header, footer, and classes from the existing pages (`btn`, `wrap`, `specs`). Link it from the header in every HTML file (the header markup is copied on each page; update each copy).

### Orders — `modules/m4_orders/handler.php`

Contract: `contracts/orders.md`. Checkout reads `cart_items` for the current user, writes `orders` and `order_items`, lowers `products.stock`, then clears that user's cart. If the cart is empty: `400 CART_EMPTY`. If stock is too low: `409 INSUFFICIENT_STOCK` with `product_id`. `GET /api/orders/{id}` is only for the owner (or you can allow an admin). Anyone else gets `403`. Missing order: `404`.

Use `db_insert_and_get_id()` from `src/db.php`. Do not call `lastInsertId()` yourself if you can use that helper. Keep SQL portable: lowercase names, prepared statements, no `ENUM`, no `ON DUPLICATE KEY`, no backticks, no `NOW()`.

### Admin — optional

`contracts/admin.md`. Only an admin (`is_admin = 1`) may call it; everyone else gets `403`. Product create / update / delete, plus `GET /api/admin/reports/sales`, which reads the `v_sales` view. Skip this module if the team stays at four people and you want a finished shopper path (browse, cart, checkout).

## Visual system — keep the store looking like one site

The storefront is deliberately quiet: white page, black text, one blue (`#1c69d4`) for links and field focus, full-bleed photographs, light headlines, square corners, almost no shadow. It follows the same kind of layout as a premium car site (large photo, short headline, black button, spec table). It is not a BMW site and it does not use their logo.

Please stay inside `public/css/site.css` instead of adding a second look (no purple gradients, no rounded “app” cards, no new font).

Useful classes:

- `btn btn-dark` — black action
- `btn btn-light` / `btn btn-ghost` / `btn btn-line`
- `field` + underline `input`
- `wrap`, `page-title`, `specs`, `quiet`, `form-note`
- `error-banner` — `showBanner()` fills this when a module returns 503

Typeface is [Sora](https://fonts.google.com/specimen/Sora), weights 300 and 400. Prices on screen are shown as BHD. The API itself has no currency field; BHD is display only.

Photos for the five seeded products live in `public/js/media.js`. If admin later adds a product, the card still renders; it just has a grey image panel until someone adds a file.

## Run it

PHP is required. From the project folder, with the built-in server:

```bash
php -S 127.0.0.1:8080 -t public public/api.php
```

Then open `http://127.0.0.1:8080/`.

On this machine XAMPP PHP is `C:\xampp\php\php.exe`. Set `DB_DRIVER=sqlite` and `DB_PATH` to a file path if you want a database you can delete and recreate. The first request creates the schema and seed.

Official tests use Linux (`setsid`), which is what CI uses. They do not run under Windows PHP. Docker:

```bash
docker run --rm -v "$PWD:/app" -w /app php:8.2-cli bash -lc \
  "apt-get update -qq && apt-get install -y -qq unzip git procps curl >/dev/null && \
   curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer && \
   composer install --working-dir=tests --no-interaction && \
   ./run_tests.sh --module m3_cart"
```

Swap `m3_cart` for `m4_orders` or `m5_admin`.

```bash
./run_tests.sh --module m1_auth
./run_tests.sh --module m2_catalog
```

`./run_tests.sh --all` will fail until cart, orders, and admin are real, because integration expects the full shop. That is expected right now. Lint is `./run_tests.sh --lint`.

## Rules that affect your grade

- Talk to other modules through the JSON contracts and the shared database, not by including their PHP files.
- Your page must keep working if another module returns 503. Use `apiFetch()`.
- Prepared statements only.
- Each person defends the module they wrote.

## Arabic summary

اللي خلص:

- وحدة الحساب: تسجيل، دخول، خروج، ومعرفة المستخدم الحالي. كلمة السر تتخزن مشفرة. الجلسة تحفظ رقم المستخدم.
- وحدة المنتجات: قائمة المنتجات، منتج واحد، التصنيفات، البحث، والتصفية حسب التصنيف.
- صفحات الموقع: الرئيسية، تسجيل الدخول، إنشاء حساب، قائمة المنتجات، وصفحة المنتج. الشكل هادي وأبيض وأسود، قريب من مواقع السيارات، مو شكل بنفسجي جاهز.

اللي باقي عليكم:

- السلة (`m3_cart`): عرض، إضافة، تعديل الكمية، حذف. لازم المستخدم يكون داخل.
- الطلبات (`m4_orders`): الشراء من السلة، إنقاص المخزون، سجل الطلبات.
- الأدمن (`m5_admin`): اختياري. تقدرون تتركونه.
- عبّوا أسماءكم في `TEAM.md`.
- لا تعدلون ملفات `tests` و `stubs` و `src` و `contracts`.

زر "Add to cart" في صفحة المنتج ينادي واجهة السلة. لما تخلصون السلة، الزر يشتغل بدون ما تغيرون صفحة المنتج. إذا السلة مو جاهزة، الصفحة تعرض رسالة وما تنهار.
