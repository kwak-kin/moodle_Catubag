import React, { useState, useMemo, useRef } from 'react';
import { Head } from '@inertiajs/react';
import axios from 'axios';

export default function Import() {
    const [file, setFile] = useState(null);
    const [previewData, setPreviewData] = useState(null);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [loadingImport, setLoadingImport] = useState(false);
    const [importSuccess, setImportSuccess] = useState(null);
    const [errorMessage, setErrorMessage] = useState(null);
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [isDragging, setIsDragging] = useState(false);

    const fileInputRef = useRef(null);
    const dragCounter = useRef(0);

    // Format file size nicely
    const formatFileSize = (bytes) => {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    // Download Sample CSV template
    const downloadSampleCsv = () => {
        const csvContent = "data:text/csv;charset=utf-8,name,surname,email\nJohn,Doe,john.doe@example.com\nJane,Smith,jane.smith@example.com\nAlex,Taylor,alex.taylor@example.com";
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "sample_users.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Process and send file to server for preview validation
    const processFile = async (selectedFile) => {
        if (!selectedFile) return;

        // Check if valid CSV or text file
        const fileName = selectedFile.name.toLowerCase();
        const isValidExtension = fileName.endsWith('.csv') || fileName.endsWith('.txt');
        const isValidMime = selectedFile.type === 'text/csv' || selectedFile.type === 'text/plain' || selectedFile.type === 'application/vnd.ms-excel' || selectedFile.type === '';

        if (!isValidExtension && !isValidMime) {
            setErrorMessage('Invalid file format. Please upload a valid .csv or .txt file.');
            return;
        }

        setFile(selectedFile);
        setErrorMessage(null);
        setImportSuccess(null);
        setPreviewData(null);
        setLoadingPreview(true);

        const formData = new FormData();
        formData.append('file', selectedFile);

        try {
            const response = await axios.post('/import/preview', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });

            if (response.data?.success) {
                setPreviewData(response.data.data);
            } else {
                setErrorMessage(response.data?.message || 'Failed to parse CSV file.');
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'An error occurred while uploading and parsing the CSV file.';
            setErrorMessage(msg);
        } finally {
            setLoadingPreview(false);
        }
    };

    // Handle file input change
    const handleFileChange = (e) => {
        const selectedFile = e.target.files && e.target.files[0];
        if (selectedFile) {
            processFile(selectedFile);
        }
    };

    // Drag & Drop handlers
    const handleDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter.current += 1;
        if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter.current -= 1;
        if (dragCounter.current <= 0) {
            setIsDragging(false);
            dragCounter.current = 0;
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        dragCounter.current = 0;

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const droppedFile = e.dataTransfer.files[0];
            processFile(droppedFile);
        }
    };

    // Final import confirmation of valid records
    const handleImport = async () => {
        if (!previewData || previewData.valid_records.length === 0) return;

        setLoadingImport(true);
        setErrorMessage(null);

        try {
            const response = await axios.post('/import', {
                records: previewData.valid_records,
            });

            if (response.data?.success) {
                setImportSuccess(response.data.message || `Successfully imported ${previewData.valid_count} users.`);
            } else {
                setErrorMessage(response.data?.message || 'Failed to import users.');
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'An error occurred during import.';
            setErrorMessage(msg);
        } finally {
            setLoadingImport(false);
        }
    };

    // Reset entire import state
    const handleReset = () => {
        setFile(null);
        setPreviewData(null);
        setImportSuccess(null);
        setErrorMessage(null);
        setStatusFilter('all');
        setSearchTerm('');
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Merge valid and invalid records ordered by row number
    const allRecords = useMemo(() => {
        if (!previewData) return [];

        const valid = (previewData.valid_records || []).map((r) => ({
            row: r.row,
            name: r.name,
            surname: r.surname,
            email: r.email,
            isValid: true,
            status: 'Valid',
            errors: [],
        }));

        const invalid = (previewData.invalid_records || []).map((r) => ({
            row: r.row,
            name: r.raw_data?.name || '',
            surname: r.raw_data?.surname || '',
            email: r.raw_data?.email || '',
            isValid: false,
            status: 'Error',
            errors: r.errors || [],
        }));

        return [...valid, ...invalid].sort((a, b) => a.row - b.row);
    }, [previewData]);

    // Filtered records based on status tab and search term
    const filteredRecords = useMemo(() => {
        return allRecords.filter((record) => {
            const matchesFilter =
                statusFilter === 'all' ||
                (statusFilter === 'valid' && record.isValid) ||
                (statusFilter === 'invalid' && !record.isValid);

            const searchLower = searchTerm.toLowerCase();
            const matchesSearch =
                !searchTerm ||
                record.name.toLowerCase().includes(searchLower) ||
                record.surname.toLowerCase().includes(searchLower) ||
                record.email.toLowerCase().includes(searchLower);

            return matchesFilter && matchesSearch;
        });
    }, [allRecords, statusFilter, searchTerm]);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
            <Head title="CSV User Import" />

            {/* Top Navigation Bar */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <div className="bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white p-2.5 rounded-xl shadow-sm">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-none">
                                User Import Portal
                            </h1>
                            <p className="text-xs text-slate-500 mt-0.5">CSV Batch Upload & Validation</p>
                        </div>
                    </div>

                    <div className="flex items-center space-x-3">
                        <button
                            type="button"
                            onClick={downloadSampleCsv}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer border border-slate-200"
                        >
                            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            <span>Download Sample CSV</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
                
                {/* Upload Card Section */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6 md:p-8 mb-8 transition-all">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6 pb-5 border-b border-slate-100">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">Upload CSV File</h2>
                            <p className="text-sm text-slate-500 mt-1">
                                Drag and drop your user spreadsheet or click to browse. The file will be validated automatically.
                            </p>
                        </div>
                        <div className="flex items-center flex-wrap gap-2 text-xs">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                Required Columns: <code className="ml-1 text-indigo-600 font-semibold">name, surname, email</code>
                            </span>
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                Max Size: 10MB
                            </span>
                        </div>
                    </div>

                    {/* Drag and Drop Zone / Active File Area */}
                    {!file ? (
                        <div
                            onDragEnter={handleDragEnter}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 group ${
                                isDragging
                                    ? 'border-indigo-500 bg-indigo-50/70 ring-4 ring-indigo-500/20 scale-[1.005] shadow-inner'
                                    : 'border-slate-300 hover:border-indigo-500 hover:bg-slate-50/80 bg-slate-50/40'
                            }`}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".csv,text/csv,text/plain"
                                onChange={handleFileChange}
                                className="hidden"
                            />

                            <div className="flex flex-col items-center justify-center space-y-4">
                                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110 shadow-sm ${
                                    isDragging ? 'bg-indigo-600 text-white animate-bounce' : 'bg-indigo-50 text-indigo-600'
                                }`}>
                                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                    </svg>
                                </div>

                                <div className="space-y-1">
                                    <p className="text-base font-semibold text-slate-800">
                                        <span className="text-indigo-600 underline underline-offset-2 decoration-indigo-300 group-hover:decoration-indigo-600">
                                            Click to browse
                                        </span>{' '}
                                        or drag and drop your file here
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Supports CSV and TXT files with standard comma-separated values
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div
                            onDragEnter={handleDragEnter}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            className={`relative border-2 ${
                                isDragging ? 'border-indigo-500 bg-indigo-50/80 ring-4 ring-indigo-500/20' : 'border-slate-200 bg-slate-50/60'
                            } rounded-2xl p-6 transition-all duration-200`}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".csv,text/csv,text/plain"
                                onChange={handleFileChange}
                                className="hidden"
                            />

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center space-x-4">
                                    <div className="w-14 h-14 bg-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center flex-shrink-0 font-bold text-sm shadow-xs border border-indigo-200">
                                        CSV
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center space-x-2">
                                            <h3 className="text-base font-bold text-slate-900 truncate">
                                                {file.name}
                                            </h3>
                                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 flex-shrink-0">
                                                {formatFileSize(file.size)}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500 mt-1 flex items-center space-x-1">
                                            {loadingPreview ? (
                                                <span className="text-indigo-600 flex items-center">
                                                    <svg className="animate-spin -ml-0.5 mr-1.5 h-3.5 w-3.5 text-indigo-600" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                    </svg>
                                                    Analyzing file content...
                                                </span>
                                            ) : previewData ? (
                                                <span className="text-emerald-700 font-medium flex items-center">
                                                    <svg className="w-3.5 h-3.5 mr-1 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
                                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                    </svg>
                                                    Validation complete ({previewData.total} rows parsed)
                                                </span>
                                            ) : (
                                                <span>File selected. Ready to preview.</span>
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center space-x-2 flex-shrink-0 self-end sm:self-center">
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 rounded-xl border border-slate-300 shadow-xs transition-colors cursor-pointer"
                                    >
                                        Choose Another
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleReset}
                                        className="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl border border-rose-200 transition-colors cursor-pointer"
                                    >
                                        Remove
                                    </button>
                                </div>
                            </div>

                            {/* Drop hint when dragging over active card */}
                            {isDragging && (
                                <div className="mt-3 text-center text-xs font-semibold text-indigo-600 animate-pulse">
                                    Release to replace this file with the new CSV
                                </div>
                            )}
                        </div>
                    )}

                    {/* Progress Indicator when parsing */}
                    {loadingPreview && (
                        <div className="mt-6 p-4 rounded-xl bg-indigo-50/70 border border-indigo-100 flex items-center space-x-3 text-sm text-indigo-900">
                            <svg className="animate-spin h-5 w-5 text-indigo-600 flex-shrink-0" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            <div>
                                <p className="font-semibold">Validating CSV data...</p>
                                <p className="text-xs text-indigo-700">Checking column headers, emails, capitalization, and batch duplicate constraints.</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Error Banner */}
                {errorMessage && (
                    <div className="mb-8 rounded-2xl bg-rose-50 p-5 border border-rose-200 flex items-start space-x-3 shadow-xs">
                        <div className="p-1 bg-rose-100 rounded-lg text-rose-600">
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="flex-1">
                            <h3 className="text-sm font-bold text-rose-900">Upload / Validation Error</h3>
                            <p className="text-sm text-rose-700 mt-0.5">{errorMessage}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setErrorMessage(null)}
                            className="text-rose-400 hover:text-rose-600 p-1"
                        >
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                        </button>
                    </div>
                )}

                {/* Import Success Banner */}
                {importSuccess && (
                    <div className="mb-8 rounded-2xl bg-emerald-50 p-6 border border-emerald-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center space-x-3">
                            <div className="p-2 bg-emerald-100 rounded-xl text-emerald-600">
                                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-emerald-900">Import Process Completed Successfully</h3>
                                <p className="text-sm text-emerald-700 mt-0.5">{importSuccess}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleReset}
                            className="px-4 py-2 text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 rounded-xl transition-colors cursor-pointer border border-emerald-300 shadow-xs"
                        >
                            Import Another CSV
                        </button>
                    </div>
                )}

                {/* Preview Results Section */}
                {previewData && (
                    <div className="space-y-6">
                        {/* Summary Metrics Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Total Records
                                    </p>
                                    <p className="mt-1 text-3xl font-extrabold text-slate-900">
                                        {previewData.total}
                                    </p>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                </div>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-xs flex items-center justify-between bg-gradient-to-br from-white to-emerald-50/30">
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                        Valid & Ready
                                    </p>
                                    <p className="mt-1 text-3xl font-extrabold text-emerald-600">
                                        {previewData.valid_count}
                                    </p>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-rose-200 shadow-xs flex items-center justify-between bg-gradient-to-br from-white to-rose-50/30">
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
                                        Invalid / Errors
                                    </p>
                                    <p className="mt-1 text-3xl font-extrabold text-rose-600">
                                        {previewData.invalid_count}
                                    </p>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* Table Container Card */}
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
                            {/* Filter Bar & Import Button Toolbar */}
                            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/50">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setStatusFilter('all')}
                                        className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                                            statusFilter === 'all'
                                                ? 'bg-slate-900 text-white shadow-xs'
                                                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                                        }`}
                                    >
                                        All Records ({allRecords.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStatusFilter('valid')}
                                        className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                                            statusFilter === 'valid'
                                                ? 'bg-emerald-600 text-white shadow-xs'
                                                : 'bg-white text-emerald-700 hover:bg-emerald-50 border border-emerald-200'
                                        }`}
                                    >
                                        Valid ({previewData.valid_count})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStatusFilter('invalid')}
                                        className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                                            statusFilter === 'invalid'
                                                ? 'bg-rose-600 text-white shadow-xs'
                                                : 'bg-white text-rose-700 hover:bg-rose-50 border border-rose-200'
                                        }`}
                                    >
                                        Errors ({previewData.invalid_count})
                                    </button>
                                </div>

                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                    <div className="relative">
                                        <input
                                            type="text"
                                            placeholder="Search by name or email..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            className="text-xs px-3.5 py-2 pl-9 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 w-full sm:w-60 bg-white"
                                        />
                                        <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                        {searchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchTerm('')}
                                                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                                            >
                                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                                </svg>
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleImport}
                                        disabled={loadingImport || previewData.valid_count === 0 || importSuccess !== null}
                                        className={`inline-flex items-center justify-center space-x-2 px-5 py-2 text-sm font-bold rounded-xl shadow-sm transition-all ${
                                            previewData.valid_count > 0 && !importSuccess && !loadingImport
                                                ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-700 hover:to-indigo-600 text-white cursor-pointer hover:shadow-md'
                                                : 'bg-slate-200 cursor-not-allowed text-slate-400'
                                        }`}
                                    >
                                        {loadingImport ? (
                                            <>
                                                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                </svg>
                                                <span>Importing Users...</span>
                                            </>
                                        ) : importSuccess ? (
                                            <>
                                                <svg className="w-4 h-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                </svg>
                                                <span>Users Imported</span>
                                            </>
                                        ) : (
                                            <>
                                                <span>Import {previewData.valid_count} Users</span>
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                                </svg>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Data Table */}
                            <div className="overflow-x-auto max-h-[520px]">
                                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                    <thead className="bg-slate-50 sticky top-0 z-10">
                                        <tr>
                                            <th className="px-6 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider w-16">
                                                Row
                                            </th>
                                            <th className="px-6 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">
                                                Name
                                            </th>
                                            <th className="px-6 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">
                                                Surname
                                            </th>
                                            <th className="px-6 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">
                                                Email Address
                                            </th>
                                            <th className="px-6 py-3.5 font-bold text-slate-700 text-xs uppercase tracking-wider">
                                                Status & Details
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 bg-white">
                                        {filteredRecords.length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="px-6 py-12 text-center text-slate-500">
                                                    <div className="flex flex-col items-center justify-center space-y-2">
                                                        <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        <p className="text-sm font-semibold">No records match your filter criteria.</p>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredRecords.map((record, index) => (
                                                <tr
                                                    key={`${record.row}-${index}`}
                                                    className={`transition-colors ${
                                                        record.isValid
                                                            ? 'hover:bg-slate-50/80'
                                                            : 'bg-rose-50/40 hover:bg-rose-50/70'
                                                    }`}
                                                >
                                                    <td className="px-6 py-3.5 text-xs font-mono text-slate-500 font-bold">
                                                        #{record.row}
                                                    </td>
                                                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                                                        {record.name || <span className="text-slate-400 italic">Empty</span>}
                                                    </td>
                                                    <td className="px-6 py-3.5 text-slate-700">
                                                        {record.surname || <span className="text-slate-400 italic">Empty</span>}
                                                    </td>
                                                    <td className="px-6 py-3.5 text-slate-700 font-mono text-xs">
                                                        {record.email || <span className="text-slate-400 italic">Empty</span>}
                                                    </td>
                                                    <td className="px-6 py-3.5">
                                                        {record.isValid ? (
                                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                                                <svg className="w-3 h-3 mr-1 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
                                                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                                </svg>
                                                                Valid Record
                                                            </span>
                                                        ) : (
                                                            <div className="space-y-1">
                                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                                                                    <svg className="w-3 h-3 mr-1 text-rose-600" fill="currentColor" viewBox="0 0 20 20">
                                                                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                                                    </svg>
                                                                    Invalid
                                                                </span>
                                                                {record.errors.map((err, errIdx) => (
                                                                    <div key={errIdx} className="text-xs text-rose-600 font-medium flex items-start space-x-1">
                                                                        <span className="text-rose-400 font-bold">•</span>
                                                                        <span>{err}</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
