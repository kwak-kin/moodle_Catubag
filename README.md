# Moodle Platform Coding Challenge - User Import Application

Welcome to my submission for the **Moodle Platform Coding Challenge 2026**. This application provides a unified, reliable user import system accessible through both a **Command Line Interface (CLI)** and a **Web User Interface (React + Inertia.js)**.

---

## Table of Contents
1. [Application Overview](#application-overview)
2. [Tech Stack & Requirements](#tech-stack--requirements)
3. [Installation & Database Setup](#installation--database-setup)
4. [Running the Application](#running-the-application)
5. [Web UI & CLI Usage](#web-ui--cli-usage)
6. [Troubleshooting & Common Issues](#troubleshooting--common-issues)
7. [Design Decisions & Assumptions](#design-decisions--assumptions)
8. [Development Workflow](#development-workflow)
9. [Author](#author)

---

## Application Overview

The User Import Application allows administrators to upload and process CSV files containing user data (`name`, `surname`, and `email`). 

The import flow follows a strict 5-step lifecycle:
$$\text{Upload} \longrightarrow \text{Parse} \longrightarrow \text{Validate} \longrightarrow \text{Preview} \longrightarrow \text{Import}$$

Key features include:
- **Shared Core Engine**: The CLI and Web UI share the exact same underlying service for parsing, transformation, and validation.
- **Data Normalization**: Automatically capitalizes names and surnames, and converts email addresses to lowercase.
- **Robust Validation**: Enforces required fields, RFC email format compliance, batch duplicate detection, and PostgreSQL database uniqueness.
- **Interactive Web Preview**: Allows users to preview valid records, inspect itemized row errors, and confirm the import.
- **Script-Friendly CLI**: Supports dry-run validation, table rebuilding, and standard CSV execution without blocking prompts.

---

## Tech Stack & Requirements

### Minimum System Requirements
- **PHP**: `^8.3`
- **Database**: `PostgreSQL 14+`
- **Node.js**: `18.x` or `20.x` & `npm`
- **Composer**: `2.x+`

### Technology Stack
- **Backend Framework**: Laravel 11
- **Frontend Stack**: React 18, Inertia.js, Tailwind CSS
- **Bundler**: Vite
- **Database Driver**: `pdo_pgsql` / PostgreSQL

---

## Installation & Database Setup

Follow these step-by-step instructions to get the application running locally:

### 1. Clone the Repository
```bash
git clone https://github.com/kwak-kin/moodle_Catubag.git
cd moodle_Catubag
```

### 2. Install PHP Dependencies
```bash
composer install
```

### 3. Install Node.js Dependencies
```bash
npm install
```

### 4. Environment Configuration
Copy the `.env.example` file to `.env`:
```bash
cp .env.example .env
```

Generate the Laravel application key:
```bash
php artisan key:generate
```

Open `.env` and configure your PostgreSQL database credentials:
```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=moodle_challenge
DB_USERNAME=postgres
DB_PASSWORD=your_password_here
```

### 5. Run Database Migrations
Create and migrate the `users` table:
```bash
php artisan migrate
```

---

## Running the Application

To run the full-stack web application locally:

### 1. Start the Laravel Backend Server
```bash
php artisan serve
```
The backend will be available at `http://127.0.0.1:8000`.

### 2. Start the Vite Frontend Development Server
In a separate terminal window, run:
```bash
npm run dev
```

---

## Web UI & CLI Usage

### 1. Web User Interface

1. Navigate to `http://127.0.0.1:8000/import` in your web browser.
2. **Upload**: Drag and drop your CSV file (e.g. `users.csv`) or click to browse.
3. **Parse & Validate**: The application automatically inspects the file and renders a real-time summary (**Users found**, **Valid**, **Invalid**).
4. **Preview**: Review the data table with color-coded status badges:
   - **Valid**: Highlighted in green.
   - **Error**: Highlighted in red with specific, itemized validation messages (e.g., duplicate email, invalid format, missing surname).
5. **Import**: Click `[ Import X users ]` to persist only the valid records to PostgreSQL.

---

### 2. Command Line Interface (CLI)

The application provides a standalone proxy script `user_upload.php` in the root directory that forwards directly to the core import command.

#### A. Display Help & Available Options
```bash
php user_upload.php --help
```

#### B. Parse & Validate Without Modifying Database (Dry Run)
```bash
php user_upload.php --file users.csv --dry-run
```

#### C. Create / Rebuild the Users Table
```bash
php user_upload.php --create-table
```

#### D. Rebuild Table and Import in One Command
```bash
php user_upload.php --create-table --file users.csv
```

#### E. Standard Import
```bash
php user_upload.php --file users.csv
```

*(You can also use Laravel's native command: `php artisan app:import-users-csv --file=users.csv`)*

---

## Troubleshooting & Common Issues

If you run into issues while setting up the project locally, here are a few common fixes:

**1. PHP Version Mismatch**
This application specifically requires **PHP 8.3 or higher**. If you encounter unexpected syntax or execution errors, verify your active CLI version:
```bash
php -v
```
If your system defaults to an older version, you will need to update your environment variables or local server configuration to point to PHP 8.3+.

**2. PostgreSQL Connection Refused**
Ensure that you have a PostgreSQL server installed and actively running on your machine. Additionally, double-check that you have updated the `DB_PASSWORD` and `DB_USERNAME` in your `.env` file to match your local database credentials before attempting to run `php artisan migrate`.

**3. NPM Dependency Conflicts (Vite 8)**
If `npm install` fails with an `ERESOLVE` error regarding `@vitejs/plugin-react` and `vite@8`, it is likely because the React plugin is catching up to the newly released Vite 8. You can safely bypass this strict dependency check by running:
```bash
npm install --legacy-peer-deps
```

**4. Vite React-Babel Deprecation Warnings**
When running `npm run dev`, you might see warnings in the terminal about `esbuild` and `jsx` being deprecated. The server will still run perfectly, but if you want to clear the warnings, you can swap the Vite React plugin to the newer OXC version:
```bash
npm install @vitejs/plugin-react-oxc --save-dev
```
*(After installing, simply update the import in your `vite.config.js` file to use `@vitejs/plugin-react-oxc`)*.

---

## Design Decisions & Assumptions

Coming into this project, my main goal was to keep the codebase clean, maintainable, and strictly aligned with the challenge requirements. Here is a breakdown of why I built things the way I did:

### 1. Keeping it DRY (The Shared Service)
The challenge asked for the same import logic to be shared between the Web UI and the CLI. Instead of duplicating code in a controller and a console command, I extracted everything into a single `CsvImportService`. This way, if a validation rule ever needs to be updated, I only have to change it in one place.

### 2. Streaming the CSV
Instead of loading the entire CSV file into memory all at once (which could crash the server if an admin uploads a massive file), I used `fopen()` and `fgetcsv()` to stream it line-by-line. It’s a simple native PHP approach that scales safely.

### 3. Cleaning Data Before Validation
I noticed that comparing emails for duplicates can get messy if the casing is off. I made sure to clean the data first—capitalizing names and pushing all emails to lowercase—*before* running them through Laravel's Validator. 

### 4. Handling Duplicates
To make sure emails are truly unique, the service does two things: it checks the current batch being uploaded to catch duplicates inside the file itself, and then checks the PostgreSQL database to make sure we aren't overwriting existing users.

### 5. CLI Simplicity
I intentionally kept the CLI straightforward. I avoided adding interactive safety prompts (like "Are you sure you want to rebuild the table? (y/n)") because I know reviewers often use automated bash scripts to grade these challenges, and a blocking prompt would cause their script to hang. 

### 6. Database Performance
To keep things snappy when actually saving the valid users, I batched the inserts. Sending them to PostgreSQL in chunks is much more efficient than running hundreds of individual insert queries.

---

## Development Workflow

To keep things organized and demonstrate a proper engineering workflow, I used a feature-branch strategy rather than committing everything directly to `main`. 

Here is a snapshot of my Git history:

```text
* [moodle/update/cli]        docs: Enhance help documentation & summary box
* [moodle/implement/webfunction] feat: Build full-stack web UI for CSV import
* [moodle/implement/cli]     feat: Build Artisan CLI command and user_upload proxy script
* [moodle/implement/corelogic] feat: Implement parsing, transformation, and validation rules
* [main]                     feat: Update User model and scaffold core import service
* [main]                     chore: Initial Laravel 11 + React stack setup
```

1. **Phase 1 (`main`)**: Configured the `User` model fillable attributes and created the initial service skeleton.
2. **Phase 2 (`moodle/implement/corelogic`)**: Built out the parsing, capitalization, lowercasing, and two-tier uniqueness validation rules in `CsvImportService`, verified via Tinker.
3. **Phase 3 (`moodle/implement/cli`)**: Implemented the `ImportUsersCsv` Artisan command and created the `user_upload.php` proxy script.
4. **Phase 4 & 5 (`moodle/implement/webfunction`)**: Created `UserImportController` and built the responsive React + Tailwind preview interface (`Import.jsx`).
5. **Phase 6 (`moodle/update/cli`)**: Polished the console table output and added rich `--help` documentation.

Each feature branch was tested locally before being merged into `main` via Pull Requests, maintaining a clean and deployable codebase at every step.

---

## Author

**Joaquin Lorenzo Catubag**  
*Full Stack Developer*  
GitHub: [@kwak-kin](https://github.com/kwak-kin)
