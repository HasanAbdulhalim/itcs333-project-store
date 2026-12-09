<?php
declare(strict_types=1);

/**
 * m3_cart — per-user cart operations.
 * Contract: contracts/cart.md
 */

$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo = db();

function m3_cart_require_user(): int
{
    if (empty($_SESSION['user_id'])) {
        send_error(401, 'AUTH_REQUIRED');
    }

    return (int) $_SESSION['user_id'];
}

function m3_cart_positive_int($value): ?int
{
    if (is_int($value)) {
        return $value > 0 ? $value : null;
    }
    if (!is_string($value) || $value === '' || !ctype_digit($value)) {
        return null;
    }

    $number = (int) $value;
    return $number > 0 ? $number : null;
}

function m3_cart_line(array $row): array
{
    $unitPrice = (float) $row['price'];
    $qty = (int) $row['qty'];

    return [
        'id' => (int) $row['id'],
        'product_id' => (int) $row['product_id'],
        'qty' => $qty,
        'unit_price' => $unitPrice,
        'subtotal' => round($unitPrice * $qty, 2),
    ];
}

if ($rest === '/') {
    $rest = '';
}

if ($method === 'GET' && $rest === '') {
    $userId = m3_cart_require_user();
    $stmt = $pdo->prepare(
        'SELECT c.id, c.product_id, c.qty, p.price
         FROM cart_items c
         JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ?
         ORDER BY c.id'
    );
    $stmt->execute([$userId]);

    $lines = array_map('m3_cart_line', $stmt->fetchAll());
    $total = round(array_sum(array_column($lines, 'subtotal')), 2);
    send_json(200, ['data' => $lines, 'total' => $total]);
}

if ($method === 'POST' && $rest === '') {
    $userId = m3_cart_require_user();
    $body = json_body();
    $productId = m3_cart_positive_int($body['product_id'] ?? null);
    $qty = m3_cart_positive_int($body['qty'] ?? null);

    if ($productId === null) {
        send_error(422, 'VALIDATION', ['fields' => ['product_id' => 'required']]);
    }
    if ($qty === null) {
        send_error(422, 'VALIDATION', ['fields' => ['qty' => 'must be >= 1']]);
    }

    $stmt = $pdo->prepare('SELECT id, price, stock FROM products WHERE id = ?');
    $stmt->execute([$productId]);
    $product = $stmt->fetch();
    if (!$product) {
        send_error(404, 'PRODUCT_NOT_FOUND');
    }

    $stmt = $pdo->prepare(
        'SELECT id, qty FROM cart_items WHERE user_id = ? AND product_id = ? ORDER BY id'
    );
    $stmt->execute([$userId, $productId]);
    $existing = $stmt->fetchAll();
    $already = 0;
    foreach ($existing as $line) {
        $already += (int) $line['qty'];
    }
    if ($already + $qty > (int) $product['stock']) {
        send_error(409, 'INSUFFICIENT_STOCK', ['product_id' => $productId]);
    }

    if ($existing) {
        $id = (int) $existing[0]['id'];
        $qty = $already + $qty;
        $stmt = $pdo->prepare('UPDATE cart_items SET qty = ? WHERE id = ? AND user_id = ?');
        $stmt->execute([$qty, $id, $userId]);
        if (count($existing) > 1) {
            $stmt = $pdo->prepare(
                'DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND id <> ?'
            );
            $stmt->execute([$userId, $productId, $id]);
        }
        send_json(200, m3_cart_line([
            'id' => $id,
            'product_id' => $productId,
            'qty' => $qty,
            'price' => $product['price'],
        ]));
    }

    $id = db_insert_and_get_id($pdo, 'cart_items', [
        'user_id' => $userId,
        'product_id' => $productId,
        'qty' => $qty,
    ]);

    send_json(201, m3_cart_line([
        'id' => $id,
        'product_id' => $productId,
        'qty' => $qty,
        'price' => $product['price'],
    ]));
}

if ($method === 'PATCH' && preg_match('#^/(\d+)$#', $rest, $match)) {
    $userId = m3_cart_require_user();
    $id = m3_cart_positive_int($match[1]);
    $body = json_body();
    $qty = m3_cart_positive_int($body['qty'] ?? null);

    if ($qty === null) {
        send_error(422, 'VALIDATION', ['fields' => ['qty' => 'must be >= 1']]);
    }

    $stmt = $pdo->prepare(
        'SELECT c.id, c.product_id, p.price, p.stock
         FROM cart_items c
         JOIN products p ON p.id = c.product_id
         WHERE c.id = ? AND c.user_id = ?'
    );
    $stmt->execute([$id, $userId]);
    $row = $stmt->fetch();
    if (!$row) {
        send_error(404, 'NOT_FOUND');
    }

    $stmt = $pdo->prepare(
        'SELECT COALESCE(SUM(qty), 0) AS qty
         FROM cart_items
         WHERE user_id = ? AND product_id = ? AND id <> ?'
    );
    $stmt->execute([$userId, $row['product_id'], $id]);
    $other = (int) $stmt->fetch()['qty'];
    if ($other + $qty > (int) $row['stock']) {
        send_error(409, 'INSUFFICIENT_STOCK', ['product_id' => (int) $row['product_id']]);
    }

    $stmt = $pdo->prepare('UPDATE cart_items SET qty = ? WHERE id = ? AND user_id = ?');
    $stmt->execute([$qty, $id, $userId]);

    send_json(200, m3_cart_line([
        'id' => $id,
        'product_id' => $row['product_id'],
        'qty' => $qty,
        'price' => $row['price'],
    ]));
}

if ($method === 'DELETE' && preg_match('#^/(\d+)$#', $rest, $match)) {
    $userId = m3_cart_require_user();
    $id = m3_cart_positive_int($match[1]);
    $stmt = $pdo->prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $userId]);
    if ($stmt->rowCount() === 0) {
        send_error(404, 'NOT_FOUND');
    }

    send_json(200, ['deleted' => true]);
}

send_error(404, 'NOT_FOUND');
