<?php

/**
 * Proxy script for CSV user import CLI command.
 * Forwards arguments to Laravel Artisan command: php artisan app:import-users-csv
 *
 * Usage examples:
 *   php user_upload.php --help
 *   php user_upload.php --file users.csv
 *   php user_upload.php --file users.csv --dry-run
 *   php user_upload.php --create-table
 */

$args = array_slice($argv, 1);
$escapedArgs = array_map('escapeshellarg', $args);
$artisanPath = __DIR__ . DIRECTORY_SEPARATOR . 'artisan';

$command = 'php ' . escapeshellarg($artisanPath) . ' app:import-users-csv ' . implode(' ', $escapedArgs);

passthru($command, $returnVar);
exit($returnVar);
