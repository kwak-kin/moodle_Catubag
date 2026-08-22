<?php

namespace App\Services;

use Exception;

class CsvImportService
{
    /**
     * Process a CSV file for import.
     *
     * @param string $filePath
     * @return void
     * @throws Exception
     */
    public function process(string $filePath): void
    {
        if (!file_exists($filePath) || !is_readable($filePath)) {
            throw new Exception("Missing or unreadable CSV file.");
        }
        
        // Skeleton complete. Parsing and validation logic will go here in Phase 2.
    }
}