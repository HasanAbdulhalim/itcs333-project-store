<?php
declare(strict_types=1);

/**
 * Apache/XAMPP only. The built-in test server does not load this file.
 * Keeps the shop database inside the project instead of the system temp folder.
 */
$root = dirname(__DIR__);
$dir = $root . DIRECTORY_SEPARATOR . 'data';
if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
    throw new RuntimeException('Unable to create the project data directory.');
}
putenv('DB_DRIVER=sqlite');
putenv('DB_PATH=' . $dir . DIRECTORY_SEPARATOR . 'store.sqlite');
