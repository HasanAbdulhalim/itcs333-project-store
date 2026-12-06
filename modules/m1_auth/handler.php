<?php
declare(strict_types=1);

/**
 * m1_auth — register, login, logout, and the current session.
 * Contract: contracts/auth.md
 * Other modules read $_SESSION['user_id'] and $_SESSION['username'].
 */

$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo = db();

function auth_public_user(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'username' => (string) $row['username'],
        'is_admin' => (int) $row['is_admin'],
    ];
}

function auth_find_username(PDO $pdo, string $username): ?array
{
    $stmt = $pdo->prepare(
        'SELECT id, username, password_hash, is_admin FROM users WHERE username = ?'
    );
    $stmt->execute([$username]);
    $row = $stmt->fetch();
    return $row === false ? null : $row;
}

if ($method === 'POST' && $rest === '/register') {
    $body = json_body();
    $username = trim((string) ($body['username'] ?? ''));
    $password = (string) ($body['password'] ?? '');
    $isAdmin = !empty($body['is_admin']) ? 1 : 0;

    $fields = [];
    if ($username === '') {
        $fields['username'] = 'required';
    }
    if ($password === '') {
        $fields['password'] = 'required';
    }
    if ($fields) {
        send_error(422, 'VALIDATION', ['fields' => $fields]);
    }
    if (auth_find_username($pdo, $username)) {
        send_error(409, 'USERNAME_TAKEN');
    }

    $id = db_insert_and_get_id($pdo, 'users', [
        'username' => $username,
        'password_hash' => password_hash($password, PASSWORD_BCRYPT),
        'is_admin' => $isAdmin,
    ]);

    send_json(201, [
        'id' => $id,
        'username' => $username,
        'is_admin' => $isAdmin,
    ]);
}

if ($method === 'POST' && $rest === '/login') {
    $body = json_body();
    $username = trim((string) ($body['username'] ?? ''));
    $password = (string) ($body['password'] ?? '');
    $user = $username !== '' ? auth_find_username($pdo, $username) : null;

    $hash = is_array($user) ? (string) $user['password_hash'] : '';
    if (!$user || !password_verify($password, $hash)) {
        send_error(401, 'INVALID_CREDENTIALS');
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['id'];
    $_SESSION['username'] = (string) $user['username'];

    send_json(200, auth_public_user($user) + ['token' => session_id()]);
}

if ($method === 'POST' && $rest === '/logout') {
    $_SESSION = [];
    session_destroy();
    send_json(200, ['ok' => true]);
}

if ($method === 'GET' && $rest === '/me') {
    $userId = $_SESSION['user_id'] ?? null;
    if (!$userId) {
        send_error(401, 'AUTH_REQUIRED');
    }

    $stmt = $pdo->prepare('SELECT id, username, is_admin FROM users WHERE id = ?');
    $stmt->execute([(int) $userId]);
    $user = $stmt->fetch();
    if (!$user) {
        send_error(401, 'AUTH_REQUIRED');
    }

    send_json(200, auth_public_user($user));
}

send_error(404, 'NOT_FOUND');
