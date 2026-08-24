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
 *   php user_upload.php --create-table --file users.csv
 */

$args = array_slice($argv, 1);

// Intercept --help or -h to show clean help text matching the Moodle challenge specification
if (in_array('--help', $args, true) || in_array('-h', $args, true)) {
    echo PHP_EOL;
    echo "======================================================================" . PHP_EOL;
    echo "               MOODLE USER IMPORT APPLICATION (CLI)                   " . PHP_EOL;
    echo "======================================================================" . PHP_EOL;
    echo PHP_EOL;
    echo "Description:" . PHP_EOL;
    echo "  Parses, transforms, validates, and imports user data from a CSV file" . PHP_EOL;
    echo "  into the PostgreSQL users database table." . PHP_EOL;
    echo PHP_EOL;
    echo "Usage:" . PHP_EOL;
    echo "  php user_upload.php --file <filename> [options]" . PHP_EOL;
    echo PHP_EOL;
    echo "Options:" . PHP_EOL;
    echo "  --file <filename>    CSV file to process" . PHP_EOL;
    echo "  --dry-run            Parse and validate without importing" . PHP_EOL;
    echo "  --create-table       Create/rebuild the users table" . PHP_EOL;
    echo "  --help               Display available options" . PHP_EOL;
    echo PHP_EOL;
    echo "Examples:" . PHP_EOL;
    echo "  # Import users from CSV into the database" . PHP_EOL;
    echo "  php user_upload.php --file users.csv" . PHP_EOL;
    echo PHP_EOL;
    echo "  # Parse and validate without inserting into database" . PHP_EOL;
    echo "  php user_upload.php --file users.csv --dry-run" . PHP_EOL;
    echo PHP_EOL;
    echo "  # Create/rebuild the users table" . PHP_EOL;
    echo "  php user_upload.php --create-table" . PHP_EOL;
    echo PHP_EOL;
    echo "  # Rebuild the table and import users in one command" . PHP_EOL;
    echo "  php user_upload.php --create-table --file users.csv" . PHP_EOL;
    echo "======================================================================" . PHP_EOL;
    echo PHP_EOL;
    exit(0);
}

$escapedArgs = array_map('escapeshellarg', $args);
$artisanPath = __DIR__ . DIRECTORY_SEPARATOR . 'artisan';

$command = 'php ' . escapeshellarg($artisanPath) . ' app:import-users-csv ' . implode(' ', $escapedArgs);

passthru($command, $returnVar);
exit($returnVar);
