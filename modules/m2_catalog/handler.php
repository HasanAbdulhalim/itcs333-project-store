<?php
declare(strict_types=1);

/**
 * m2_catalog — read-only product list, product detail, and categories.
 * Contract: contracts/catalog.md
 * Writes to products happen in m5_admin, not here.
 */

$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo = db();

function catalog_product(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'category_id' => (int) $row['category_id'],
        'name' => (string) $row['name'],
        'price' => (float) $row['price'],
        'stock' => (int) $row['stock'],
    ];
}

if ($method === 'GET' && $rest === '/products') {
    $sql = 'SELECT id, category_id, name, price, stock FROM products WHERE 1 = 1';
    $args = [];

    if (isset($_GET['category_id']) && is_numeric((string) $_GET['category_id'])) {
        $sql .= ' AND category_id = ?';
        $args[] = (int) $_GET['category_id'];
    }

    $query = trim((string) ($_GET['q'] ?? ''));
    if ($query !== '') {
        $sql .= ' AND LOWER(name) LIKE ?';
        $args[] = '%' . strtolower($query) . '%';
    }

    $sql .= ' ORDER BY id';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($args);

    send_json(200, [
        'data' => array_map('catalog_product', $stmt->fetchAll()),
    ]);
}

if ($method === 'GET' && preg_match('#^/products/(\d+)$#', $rest, $match)) {
    $stmt = $pdo->prepare(
        'SELECT id, category_id, name, price, stock FROM products WHERE id = ?'
    );
    $stmt->execute([(int) $match[1]]);
    $row = $stmt->fetch();
    if (!$row) {
        send_error(404, 'NOT_FOUND');
    }
    send_json(200, catalog_product($row));
}

if ($method === 'GET' && $rest === '/categories') {
    $rows = $pdo->query('SELECT id, name FROM categories ORDER BY id')->fetchAll();
    $data = array_map(static function (array $row): array {
        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
        ];
    }, $rows);
    send_json(200, ['data' => $data]);
}

send_error(404, 'NOT_FOUND');
