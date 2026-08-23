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
                            {--file= : CSV file to process}
                            {--dry-run : Parse and validate without importing}
                            {--create-table : Create/rebuild the users table}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Import users from a CSV file into the database with validation and transformation';

    /**
     * Execute the console command.
     */
    public function handle(CsvImportService $csvImportService): int
    {
        // Handle --create-table option
        if ($this->option('create-table')) {
            $this->info('Rebuilding database tables...');
            Artisan::call('migrate:fresh', ['--force' => true]);
            $this->line(Artisan::output());
            $this->info('Users table created/rebuilt successfully.');

            // If only --create-table was requested without a file, exit cleanly
            if (!$this->option('file')) {
                return self::SUCCESS;
            }
        }

        $fileOption = $this->option('file');

        if (!$fileOption) {
            $this->error('Missing required option: --file <filename>');
            $this->line('Run with --help for more information.');
            return self::FAILURE;
        }

        // Resolve absolute or relative path
        $filePath = file_exists($fileOption) ? $fileOption : base_path($fileOption);

        if (!file_exists($filePath) || !is_readable($filePath)) {
            $this->error("The file at '{$fileOption}' does not exist or is not readable.");
            return self::FAILURE;
        }

        $this->info("Parsing and validating CSV: {$filePath}");

        try {
            $result = $csvImportService->process($filePath);
        } catch (Throwable $e) {
            $this->error("Error processing CSV: " . $e->getMessage());
            return self::FAILURE;
        }

        // Display summary
        $this->newLine();
        $this->info("=== CSV Import Summary ===");
        $this->line("Users found: " . $result['total']);
        $this->line("Valid:       " . $result['valid_count']);
        $this->line("Invalid:     " . $result['invalid_count']);
        $this->newLine();

        // Display invalid records table if any
        if (!empty($result['invalid_records'])) {
            $this->warn("--- Invalid Records ---");
            $tableRows = [];
            foreach ($result['invalid_records'] as $invalid) {
                $tableRows[] = [
                    $invalid['row'],
                    $invalid['raw_data']['name'] ?? '',
                    $invalid['raw_data']['surname'] ?? '',
                    $invalid['raw_data']['email'] ?? '',
                    implode('; ', $invalid['errors']),
                ];
            }
            $this->table(['Row', 'Name', 'Surname', 'Email', 'Error(s)'], $tableRows);
            $this->newLine();
        }

        $isDryRun = (bool) $this->option('dry-run');

        if ($isDryRun) {
            $this->comment("[DRY-RUN] Validation complete. No records were written to the database.");
            return self::SUCCESS;
        }

        if ($result['valid_count'] === 0) {
            $this->warn("No valid records found to import.");
            return self::SUCCESS;
        }

        $this->info("Importing {$result['valid_count']} valid records into the database...");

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

        // Chunk bulk insert for high performance and safety
        foreach (array_chunk($recordsToInsert, 500) as $chunk) {
            User::insert($chunk);
        }

        $this->info("Successfully imported {$result['valid_count']} users into the database.");
        return self::SUCCESS;
    }
}
