<?php
declare(strict_types=1);

/**
 * m5_admin — product management and sales reporting.
 * Contract: contracts/admin.md
 */

$rest = $GLOBALS['__route']['rest'] ?? '';
$method= http_method();
$pdo= db();
$userId= $_SESSION['user_id'] ?? null;
if ($userId === null) {
    send_error(401, 'AUTH_REQUIRED');
}
$stmt= $pdo->prepare('SELECT id, is_admin FROM users WHERE id= ?');
$stmt->execute([(int) $userId]);
$user= $stmt->fetch();
if ($user === false) {
    send_error(401, 'AUTH_REQUIRED');
}
if ((int) $user['is_admin'] !== 1) {
    send_error(403, 'FORBIDDEN');
}
if($method === 'POST' && $rest === '/products') {
    $body= json_body();
    $categoryId= $body['category_id'] ?? null;
    $name= trim((string) ($body['name'] ?? ''));
    $price= $body['price'] ?? null;
    $stock= $body['stock'] ?? 0;
    $fields= [];
    if ($name === '') {
        $fields['name'] = 'required';
    }
    else if (admin_text_length($name) > 100) {
        $fields['name'] = 'name must not exceed 100 characters';
    }
    if (!is_numeric($price) ||  $price < 0) {
        $fields['price'] = 'price must be a non-negative number';
    }
    if(filter_var($stock, FILTER_VALIDATE_INT) === false || $stock < 0) {
        $fields['stock'] = 'stock must be a non-negative integer';
    }
    if(filter_var($categoryId, FILTER_VALIDATE_INT) === false || $categoryId < 1) {
        $fields['category_id'] = 'category_id must be a positive integer';
    }
    if(!isset($fields['category_id'])) {
        $stmt= $pdo->prepare('SELECT id FROM categories WHERE id= ?');
        $stmt->execute([(int) $categoryId]);
        if ($stmt->fetch() === false) {
            $fields['category_id'] = 'The category does not exist';
        }
    }
    if (!empty($fields)) {
        send_error(422, 'VALIDATION', ['fields' => $fields]);
    }
    $id= db_insert_and_get_id($pdo, 'products', ['category_id' => (int) $categoryId, 'name' => $name, 'price' => (float) $price, 'stock' => (int) $stock]);
    admin_log_write($pdo, (int) $userId, 'create product ' . $id);
    $stmt= $pdo->prepare('SELECT id, category_id, name, price, stock FROM products WHERE id= ?');
    $stmt->execute([$id]);
    $product= $stmt->fetch();
    send_json(201,['id' => (int)$product['id'], 'category_id' => (int) $product['category_id'], 'name' => $product['name'], 'price' => (float) $product['price'], 'stock' => (int) $product['stock']]);

}
else if($method === 'PUT' && preg_match('#^/products/([^/]+)$#', $rest, $matches)) {
    $id= param_id($matches[1]);
    if($id === null) {
        send_error(404, 'NOT_FOUND');
    }
    $stmt= $pdo->prepare('SELECT id FROM products WHERE id= ?');
    $stmt->execute([$id]);
    if ($stmt->fetch() === false) {
        send_error(404, 'NOT_FOUND');
    }
    $body= json_body();
    $categoryId= $body['category_id'] ?? null;
    $name= trim((string) ($body['name'] ?? ''));
    $price= $body['price'] ?? null;
    $stock= $body['stock'] ?? 0;
    $stockDelta= $body['stock_delta'] ?? null;
    $fields= [];
    if ($name === '') {
        $fields['name'] = 'required';
    }
    else if (admin_text_length($name) > 100) {
        $fields['name'] = 'name must not exceed 100 characters';
    }
    if (!is_numeric($price) ||  $price < 0) {
        $fields['price'] = 'price must be a non-negative number';
    }
    if ($stockDelta !== null && (filter_var($stockDelta, FILTER_VALIDATE_INT) === false || $stockDelta < 1)) {
        $fields['stock_delta'] = 'stock_delta must be a positive integer';
    }
    if ($stockDelta === null && (filter_var($stock, FILTER_VALIDATE_INT) === false || $stock < 0)) {
        $fields['stock'] = 'stock must be a non-negative integer';
    }
    if(filter_var($categoryId, FILTER_VALIDATE_INT) === false || $categoryId < 1) {
        $fields['category_id'] = 'category_id must be a positive integer';
    }
    if(!isset($fields['category_id'])) {
        $stmt= $pdo->prepare('SELECT id FROM categories WHERE id= ?');
        $stmt->execute([(int) $categoryId]);
        if ($stmt->fetch() === false) {
            $fields['category_id'] = 'The category does not exist';
        }
    }
    if (!empty($fields)) {
        send_error(422, 'VALIDATION', ['fields' => $fields]);
    }
    if ($stockDelta !== null) {
        $stmt= $pdo->prepare('UPDATE products SET category_id= ?, name= ?, price= ?, stock= stock + ? WHERE id= ?');
        $stmt->execute([(int) $categoryId, $name, (float) $price, (int) $stockDelta, $id]);
    } else {
        $stmt= $pdo->prepare('UPDATE products SET category_id= ?, name= ?, price= ?, stock= ? WHERE id= ?');
        $stmt->execute([(int) $categoryId, $name, (float) $price, (int) $stock, $id]);
    }
    admin_log_write($pdo, (int) $userId, 'update product ' . $id);
    $stmt= $pdo->prepare('SELECT id, category_id, name, price, stock FROM products WHERE id= ?');
    $stmt->execute([$id]);
    $product= $stmt->fetch();
    send_json(200, ['id' => (int)$product['id'], 'category_id' => (int) $product['category_id'], 'name' => $product['name'], 'price' => (float) $product['price'], 'stock' => (int) $product['stock']]);
}
else if($method === 'DELETE' && preg_match('#^/products/([^/]+)$#', $rest, $matches)) {
    $id= param_id($matches[1]);
    if($id === null) {
        send_error(404, 'NOT_FOUND');
    }
    $stmt= $pdo->prepare('SELECT id FROM products WHERE id= ?');
    $stmt->execute([$id]);
    if ($stmt->fetch() === false) {
        send_error(404, 'NOT_FOUND');
    }
    $stmt= $pdo->prepare('SELECT id FROM order_items WHERE product_id = ?');
    $stmt->execute([$id]);
    $ordered = $stmt->fetch();
    $stmt= $pdo->prepare('SELECT id FROM cart_items WHERE product_id = ?');
    $stmt->execute([$id]);
    $inCart = $stmt->fetch();
    if ($ordered !== false || $inCart !== false) {
        send_error(409, 'IN_USE', ['product_id' => $id]);
    }
    try {
        $stmt= $pdo->prepare('DELETE FROM products WHERE id= ?');
        $stmt->execute([$id]);
    } catch (PDOException $e) {
        send_error(409, 'IN_USE', ['product_id' => $id]);
    }
    admin_log_write($pdo, (int) $userId, 'delete product ' . $id);
    send_json(200, ['deleted' => true]);
}
else if($method === 'GET' && $rest === '/reports/sales') {
    $stmt= $pdo->prepare('SELECT order_id, user_id, total, created_at FROM v_sales');
    $stmt->execute();
    $rows= $stmt->fetchAll();
    $revenue= array_sum(array_column($rows, 'total'));
    $data= array_map(function($row) {
        return [
            'order_id' => (int)$row['order_id'],
            'user_id' => (int)$row['user_id'],
            'total' => (float)$row['total'],
            'created_at' => $row['created_at'],
        ];
    }, $rows);
    send_json(200, ['data' => $data, 'revenue' => (float)$revenue]);
}
else {
    send_error(404, 'NOT_FOUND');
}

function admin_text_length(string $value): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($value);
    }
    return strlen($value);
}

function admin_log_write(PDO $pdo, int $adminId, string $action): void
{
    db_insert_and_get_id($pdo, 'admin_log', [
        'admin_id' => $adminId,
        'action' => $action,
        'created_at' => gmdate('Y-m-d\TH:i:s\Z'),
    ]);
}
