<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\CsvImportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class UserImportController extends Controller
{
    /**
     * Render the Import Inertia React page.
     */
    public function index(): Response
    {
        return Inertia::render('Import');
    }

    /**
     * Preview and validate the uploaded CSV file.
     */
    public function preview(Request $request, CsvImportService $csvImportService): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:10240'],
        ], [
            'file.required' => 'Please select a CSV file to upload.',
            'file.mimes'    => 'The file must be a CSV format (.csv or .txt).',
            'file.max'      => 'The file size must not exceed 10MB.',
        ]);

        try {
            $filePath = $request->file('file')->getRealPath();
            $result = $csvImportService->process($filePath);

            return response()->json([
                'success' => true,
                'data'    => $result,
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Import confirmed valid records into the database.
     */
    public function import(Request $request): JsonResponse
    {
        $records = $request->input('records') ?? $request->input('users') ?? $request->input('valid_records') ?? [];

        $validator = Validator::make(['records' => $records], [
            'records'            => ['required', 'array', 'min:1'],
            'records.*.name'     => ['required', 'string', 'max:255'],
            'records.*.surname'  => ['required', 'string', 'max:255'],
            'records.*.email'    => ['required', 'email', 'max:255'],
        ], [
            'records.required' => 'No records provided for import.',
            'records.min'      => 'At least one valid record is required to import.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors'  => $validator->errors(),
                'message' => 'Invalid record data provided.',
            ], 422);
        }

        $now = now();
        $recordsToInsert = [];
        $importedCount = 0;

        foreach ($records as $record) {
            $recordsToInsert[] = [
                'name'       => $record['name'],
                'surname'    => $record['surname'],
                'email'      => $record['email'],
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        try {
            // Bulk insert in chunks for performance
            foreach (array_chunk($recordsToInsert, 500) as $chunk) {
                User::insert($chunk);
                $importedCount += count($chunk);
            }

            return response()->json([
                'success'        => true,
                'message'        => "Successfully imported {$importedCount} users.",
                'imported_count' => $importedCount,
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to import records: ' . $e->getMessage(),
            ], 500);
        }
    }
}
