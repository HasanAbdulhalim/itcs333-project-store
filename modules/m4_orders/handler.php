<?php
declare(strict_types=1);

/**
 * m4_orders — checkout, order history, and one order.
 * Contract: contracts/orders.md
 * Reads cart_items for the signed-in user. Does not include the cart module.
 */

$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo = db();

function orders_user_id(): int
{
    if (empty($_SESSION['user_id'])) {
        send_error(401, 'AUTH_REQUIRED');
    }

    return (int) $_SESSION['user_id'];
}

function orders_is_admin(PDO $pdo, int $userId): bool
{
    $stmt = $pdo->prepare('SELECT is_admin FROM users WHERE id = ?');
    $stmt->execute([$userId]);
    $row = $stmt->fetch();

    return $row !== false && (int) $row['is_admin'] === 1;
}

function orders_items(PDO $pdo, int $orderId): array
{
    $stmt = $pdo->prepare(
        'SELECT product_id, qty, unit_price FROM order_items WHERE order_id = ? ORDER BY id'
    );
    $stmt->execute([$orderId]);

    return array_map(static function (array $row): array {
        return [
            'product_id' => (int) $row['product_id'],
            'qty' => (int) $row['qty'],
            'unit_price' => (float) $row['unit_price'],
        ];
    }, $stmt->fetchAll());
}

function orders_full(PDO $pdo, array $order): array
{
    return [
        'id' => (int) $order['id'],
        'user_id' => (int) $order['user_id'],
        'total' => (float) $order['total'],
        'created_at' => (string) $order['created_at'],
        'items' => orders_items($pdo, (int) $order['id']),
    ];
}

if ($method === 'POST' && ($rest === '' || $rest === '/')) {
    $userId = orders_user_id();
    $stmt = $pdo->prepare(
        'SELECT c.product_id, c.qty, p.price, p.stock
         FROM cart_items c
         JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ?
         ORDER BY c.id'
    );
    $stmt->execute([$userId]);
    $lines = $stmt->fetchAll();
    if (!$lines) {
        send_error(400, 'CART_EMPTY');
    }

    $needed = [];
    foreach ($lines as $line) {
        $productId = (int) $line['product_id'];
        if (!isset($needed[$productId])) {
            $needed[$productId] = ['qty' => 0, 'stock' => (int) $line['stock']];
        }
        $needed[$productId]['qty'] += (int) $line['qty'];
    }
    foreach ($needed as $productId => $need) {
        if ($need['qty'] > $need['stock']) {
            send_error(409, 'INSUFFICIENT_STOCK', ['product_id' => (int) $productId]);
        }
    }

    $total = 0.0;
    foreach ($lines as $line) {
        $total += (float) $line['price'] * (int) $line['qty'];
    }
    $total = round($total, 2);
    $createdAt = gmdate('Y-m-d\TH:i:s\Z');

    $pdo->beginTransaction();
    try {
        $orderId = db_insert_and_get_id($pdo, 'orders', [
            'user_id' => $userId,
            'total' => $total,
            'created_at' => $createdAt,
        ]);
        $insertItem = $pdo->prepare(
            'INSERT INTO order_items (order_id, product_id, qty, unit_price) VALUES (?, ?, ?, ?)'
        );
        $lowerStock = $pdo->prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
        foreach ($lines as $line) {
            $insertItem->execute([
                $orderId,
                (int) $line['product_id'],
                (int) $line['qty'],
                (float) $line['price'],
            ]);
            $lowerStock->execute([(int) $line['qty'], (int) $line['product_id']]);
        }
        $clear = $pdo->prepare('DELETE FROM cart_items WHERE user_id = ?');
        $clear->execute([$userId]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    send_json(201, orders_full($pdo, [
        'id' => $orderId,
        'user_id' => $userId,
        'total' => $total,
        'created_at' => $createdAt,
    ]));
}

if ($method === 'GET' && ($rest === '' || $rest === '/')) {
    $userId = orders_user_id();
    $stmt = $pdo->prepare(
        'SELECT id, total, created_at FROM orders WHERE user_id = ? ORDER BY id DESC'
    );
    $stmt->execute([$userId]);
    $rows = array_map(static function (array $row): array {
        return [
            'id' => (int) $row['id'],
            'total' => (float) $row['total'],
            'created_at' => (string) $row['created_at'],
        ];
    }, $stmt->fetchAll());
    send_json(200, ['data' => $rows]);
}

if ($method === 'GET' && preg_match('#^/(\d+)$#', $rest, $match)) {
    $userId = orders_user_id();
    $stmt = $pdo->prepare('SELECT id, user_id, total, created_at FROM orders WHERE id = ?');
    $stmt->execute([(int) $match[1]]);
    $order = $stmt->fetch();
    if (!$order) {
        send_error(404, 'NOT_FOUND');
    }
    if ((int) $order['user_id'] !== $userId && !orders_is_admin($pdo, $userId)) {
        send_error(403, 'FORBIDDEN');
    }
    send_json(200, orders_full($pdo, $order));
}

send_error(404, 'NOT_FOUND');
