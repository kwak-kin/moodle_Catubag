<?php

namespace App\Services;

use App\Models\User;
use Exception;
use Illuminate\Support\Facades\Validator;

class CsvImportService
{
    /**
     * Process and validate a CSV file for user import.
     *
     * @param string $filePath
     * @return array{
     *     total: int,
     *     valid_count: int,
     *     invalid_count: int,
     *     valid_records: array<int, array{row: int, name: string, surname: string, email: string}>,
     *     invalid_records: array<int, array{row: int, raw_data: array{name: string, surname: string, email: string}, errors: array<int, string>}>
     * }
     * @throws Exception
     */
    public function process(string $filePath): array
    {
        if (!file_exists($filePath) || !is_readable($filePath)) {
            throw new Exception("Missing or unreadable CSV file.");
        }

        $handle = fopen($filePath, 'r');
        if ($handle === false) {
            throw new Exception("Unable to open CSV file.");
        }

        $validRecords = [];
        $invalidRecords = [];
        $seenEmails = [];
        $rowNumber = 1;

        try {
            // Read first row and check for header
            $firstRow = fgetcsv($handle, 0, ',', '"', '\\');
            if ($firstRow === false) {
                return [
                    'total' => 0,
                    'valid_count' => 0,
                    'invalid_count' => 0,
                    'valid_records' => [],
                    'invalid_records' => [],
                ];
            }

            $trimmedFirstRow = array_map(
                fn($val) => strtolower(trim((string)$val, "\xEF\xBB\xBF \t\n\r\0\x0B")),
                $firstRow
            );

            $isHeader = ($trimmedFirstRow[0] ?? '') === 'name'
                && ($trimmedFirstRow[1] ?? '') === 'surname'
                && ($trimmedFirstRow[2] ?? '') === 'email';

            if ($isHeader) {
                $rowNumber = 2;
            } else {
                rewind($handle);
                $rowNumber = 1;
            }

            while (($row = fgetcsv($handle, 0, ',', '"', '\\')) !== false) {
                // Skip empty lines
                if ($row === [null] || empty(array_filter($row, fn($val) => $val !== null && trim((string)$val) !== ''))) {
                    $rowNumber++;
                    continue;
                }

                $rawName = isset($row[0]) ? trim((string)$row[0]) : '';
                $rawSurname = isset($row[1]) ? trim((string)$row[1]) : '';
                $rawEmail = isset($row[2]) ? trim((string)$row[2]) : '';

                $rawData = [
                    'name' => $rawName,
                    'surname' => $rawSurname,
                    'email' => $rawEmail,
                ];

                // Data Transformations
                $name = ucfirst(strtolower($rawName));
                $surname = ucfirst(strtolower($rawSurname));
                $email = strtolower($rawEmail);

                // Validation using Laravel Validator
                $validator = Validator::make([
                    'name' => $name,
                    'surname' => $surname,
                    'email' => $email,
                ], [
                    'name' => ['required', 'string'],
                    'surname' => ['required', 'string'],
                    'email' => ['required', 'email'],
                ], [
                    'name.required' => 'The name field is required.',
                    'surname.required' => 'The surname field is required.',
                    'email.required' => 'The email field is required.',
                    'email.email' => 'The email must be a valid email address.',
                ]);

                $errors = [];

                if ($validator->fails()) {
                    $errors = $validator->errors()->all();
                }

                // Check Email Uniqueness (Batch duplicate & Database duplicate)
                if (!empty($email) && !$validator->errors()->has('email')) {
                    if (in_array($email, $seenEmails, true)) {
                        $errors[] = "Duplicate email address found in the current CSV batch: {$email}";
                    } else {
                        $seenEmails[] = $email;

                        if (User::where('email', $email)->exists()) {
                            $errors[] = "The email '{$email}' already exists in the database.";
                        }
                    }
                }

                if (empty($errors)) {
                    $validRecords[] = [
                        'row' => $rowNumber,
                        'name' => $name,
                        'surname' => $surname,
                        'email' => $email,
                    ];
                } else {
                    $invalidRecords[] = [
                        'row' => $rowNumber,
                        'raw_data' => $rawData,
                        'errors' => $errors,
                    ];
                }

                $rowNumber++;
            }
        } finally {
            fclose($handle);
        }

        return [
            'total' => count($validRecords) + count($invalidRecords),
            'valid_count' => count($validRecords),
            'invalid_count' => count($invalidRecords),
            'valid_records' => $validRecords,
            'invalid_records' => $invalidRecords,
        ];
    }
}