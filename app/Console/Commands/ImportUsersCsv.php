<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\CsvImportService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Throwable;

class ImportUsersCsv extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:import-users-csv
                            {--file= : CSV file to process (e.g. --file users.csv)}
                            {--dry-run : Parse and validate without importing}
                            {--create-table : Create/rebuild the users table}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Import users from a CSV file into the PostgreSQL database';

    /**
     * Execute the console command.
     */
    public function handle(CsvImportService $csvImportService): int
    {
        // Handle --create-table option
        if ($this->option('create-table')) {
            $this->newLine();
            $this->info('--> Rebuilding database tables...');
            Artisan::call('migrate:fresh', ['--force' => true]);
            $this->info('--> Users table created/rebuilt successfully.');
            $this->newLine();

            // If only --create-table was requested without a file, exit cleanly
            if (!$this->option('file')) {
                return self::SUCCESS;
            }
        }

        $fileOption = $this->option('file');

        if (!$fileOption) {
            $this->newLine();
            $this->error(' [ERROR] Missing required option: --file <filename>');
            $this->newLine();
            $this->line(' Usage:');
            $this->line('   php user_upload.php --file <filename> [options]');
            $this->newLine();
            $this->line(' Options:');
            $this->line('   --file <filename>    CSV file to process');
            $this->line('   --dry-run            Parse and validate without importing');
            $this->line('   --create-table       Create/rebuild the users table');
            $this->line('   --help               Display available options');
            $this->newLine();
            $this->line(' Examples:');
            $this->line('   php user_upload.php --file users.csv');
            $this->line('   php user_upload.php --file users.csv --dry-run');
            $this->line('   php user_upload.php --create-table');
            $this->newLine();
            return self::FAILURE;
        }

        // Resolve absolute or relative path
        $filePath = file_exists($fileOption) ? $fileOption : base_path($fileOption);

        if (!file_exists($filePath) || !is_readable($filePath)) {
            $this->newLine();
            $this->error(" [ERROR] The file at '{$fileOption}' does not exist or is not readable.");
            $this->newLine();
            return self::FAILURE;
        }

        $isDryRun = (bool) $this->option('dry-run');

        $this->newLine();
        $this->line(' ╔══════════════════════════════════════════════════════════════════════╗');
        $this->line(' ║                     MOODLE USER IMPORT CLI                           ║');
        $this->line(' ╚══════════════════════════════════════════════════════════════════════╝');
        $this->line("  File : " . basename($filePath) . " (" . $filePath . ")");
        $this->line("  Mode : " . ($isDryRun ? '<comment>DRY-RUN (Validation only - No DB changes)</comment>' : '<info>STANDARD IMPORT (Persisting to Database)</info>'));
        $this->newLine();

        $this->line(' Parsing and validating records...');

        try {
            $result = $csvImportService->process($filePath);
        } catch (Throwable $e) {
            $this->newLine();
            $this->error(" [ERROR] Processing failed: " . $e->getMessage());
            $this->newLine();
            return self::FAILURE;
        }

        // Display Summary Table
        $this->newLine();
        $this->table(
            ['Metric', 'Count'],
            [
                ['Users found (Total processed)', $result['total']],
                ['Valid records', $result['valid_count']],
                ['Invalid records', $result['invalid_count']],
            ]
        );
        $this->newLine();

        // Display Invalid Records Table
        if (!empty($result['invalid_records'])) {
            $this->warn(" --- Invalid Records (" . count($result['invalid_records']) . ") ---");
            $tableRows = [];
            foreach ($result['invalid_records'] as $invalid) {
                $tableRows[] = [
                    $invalid['row'],
                    $invalid['raw_data']['name'] !== '' ? $invalid['raw_data']['name'] : '<empty>',
                    $invalid['raw_data']['surname'] !== '' ? $invalid['raw_data']['surname'] : '<empty>',
                    $invalid['raw_data']['email'] !== '' ? $invalid['raw_data']['email'] : '<empty>',
                    implode('; ', $invalid['errors']),
                ];
            }
            $this->table(['Row', 'Name', 'Surname', 'Email', 'Error(s)'], $tableRows);
            $this->newLine();
        }

        // Handle Dry-Run Exit
        if ($isDryRun) {
            $this->line(' <comment>[DRY-RUN COMPLETE]</comment> Parsing and validation finished.');
            $this->line(' Database was not modified.');
            $this->newLine();
            return self::SUCCESS;
        }

        if ($result['valid_count'] === 0) {
            $this->line(' <comment>[NOTICE]</comment> No valid records found to import.');
            $this->newLine();
            return self::SUCCESS;
        }

        $this->line(" Importing {$result['valid_count']} valid records into the database...");

        $now = now();
        $recordsToInsert = [];
        foreach ($result['valid_records'] as $valid) {
            $recordsToInsert[] = [
                'name'       => $valid['name'],
                'surname'    => $valid['surname'],
                'email'      => $valid['email'],
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        // Bulk insert in chunks for safety and speed
        foreach (array_chunk($recordsToInsert, 500) as $chunk) {
            User::insert($chunk);
        }

        $this->newLine();
        $this->info(" [SUCCESS] Successfully imported {$result['valid_count']} users into the database.");
        $this->newLine();

        return self::SUCCESS;
    }
}
