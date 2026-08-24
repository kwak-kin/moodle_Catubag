<?php

use App\Http\Controllers\ProfileController;
use App\Http\Controllers\UserImportController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
});

Route::get('/import', [UserImportController::class, 'index'])->name('import.index');
Route::post('/import/preview', [UserImportController::class, 'preview'])->name('import.preview');
Route::post('/import', [UserImportController::class, 'import'])->name('import.store');
Route::post('/import/confirm', [UserImportController::class, 'import'])->name('import.confirm');

Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
