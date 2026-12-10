import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  MessageSquareText,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CategoryBadge } from '../components/CategoryBadge';
import { useFinance } from '../context/FinanceContext';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  PaymentMethod,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import { categorizeTransaction } from '../utils/categorizer';
import {
  CsvColumnMapping,
  CsvPreviewRow,
  inferColumnMapping,
  parseCsvFileContent,
  previewRowsToTransactions,
  processCsvRows,
} from '../utils/csvParser';
import { isDuplicateTransaction } from '../utils/dateAndAmount';
import { formatDateDisplay, formatINR, generateId } from '../utils/formatters';
import { ParsedSmsDraft, parseMultipleSms } from '../utils/smsParser';

type ImportTab = 'csv' | 'sms';

const SAMPLE_CSV_CONTENT = `Txn Date,Narration,Debit,Credit,Payment Mode
10-12-2026,UPI/ZOMATO/9918231 Dinner Order,325.00,,UPI
09-12-2026,UPI/UBER/8841201 Airport Cab,480.00,,UPI
08-12-2026,POS/AMAZON INDIA/77123 Books and Stand,1299.00,,Debit Card
07-12-2026,UPI/ZEPTO/553120 Groceries,540.00,,UPI
05-12-2026,NEFT/FREELANCE PROJECT CREDIT,,6500.00,Net Banking
04-12-2026,UPI/UNKNOWN VENDOR 1122,, ,UPI
invalid-date,UPI/SWIGGY/112233,250.00,,UPI`;

const SAMPLE_SMS_MESSAGES = [
  'Your A/c XX1234 is debited by Rs.250.00 on 10-12-2026 for UPI payment to Zomato.',
  'UPI payment of INR 500 to Uber successful.',
  'Rs.1200 spent on your debit card at Amazon on 10-Dec-2026.',
  'Your account has been credited with Rs.5000.',
].join('\n');

export const ImportTransactionsPage: React.FC = () => {
  const { transactions, addTransactionsBatch, showToast, setActivePage } =
    useFinance();

  const [activeTab, setActiveTab] = useState<ImportTab>('csv');

  // --- CSV State ---
  const [csvFileName, setCsvFileName] = useState('');
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRawRows, setCsvRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [categoryOverrides, setCategoryOverrides] = useState<
    Record<number, TransactionCategory>
  >({});
  const [deselectedRowIndices, setDeselectedRowIndices] = useState<Set<number>>(
    new Set()
  );
  const [lastCsvImportedCount, setLastCsvImportedCount] = useState<number | null>(
    null
  );

  // --- SMS State ---
  const [smsInput, setSmsInput] = useState('');
  const [smsDrafts, setSmsDrafts] = useState<ParsedSmsDraft[]>([]);
  const [smsSavedCount, setSmsSavedCount] = useState<number | null>(null);

  // Compute CSV Preview
  const csvSummary = useMemo(() => {
    if (!mapping || csvRawRows.length === 0) return null;
    const result = processCsvRows(csvRawRows, mapping, transactions);
    const mergedRows: CsvPreviewRow[] = result.rows.map((row) => {
      const override = categoryOverrides[row.rowIndex];
      const isDeselected = deselectedRowIndices.has(row.rowIndex);
      return {
        ...row,
        category: override || row.category,
        categorizationMethod: override ? 'manual' : row.categorizationMethod,
        selected: row.status === 'valid' ? !isDeselected : false,
      };
    });
    return {
      ...result,
      rows: mergedRows,
    };
  }, [csvRawRows, mapping, transactions, categoryOverrides, deselectedRowIndices]);

  const handleCsvFileUpload = (file: File | undefined) => {
    if (!file) return;
    setCsvFileName(file.name);
    setCsvError(null);
    setLastCsvImportedCount(null);
    setCategoryOverrides({});
    setDeselectedRowIndices(new Set());

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseCsvFileContent(content);
      if (parsed.error) {
        setCsvError(parsed.error);
        setCsvHeaders([]);
        setCsvRawRows([]);
        setMapping(null);
        return;
      }
      setCsvHeaders(parsed.headers);
      setCsvRawRows(parsed.rows);
      setMapping(inferColumnMapping(parsed.headers));
    };
    reader.onerror = () => {
      setCsvError('Failed to read the selected CSV file.');
    };
    reader.readAsText(file);
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-bank-statement.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmCsvImport = () => {
    if (!csvSummary) return;
    const toImport = previewRowsToTransactions(csvSummary.rows);
    if (toImport.length === 0) {
      showToast('No valid rows selected to import.', 'warning');
      return;
    }
    addTransactionsBatch(toImport);
    setLastCsvImportedCount(toImport.length);
    showToast(
      `Imported ${toImport.length} transaction${toImport.length > 1 ? 's' : ''} from CSV.`,
      'success'
    );
  };

  const toggleCsvRowSelection = (rowIndex: number) => {
    setDeselectedRowIndices((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) {
        next.delete(rowIndex);
      } else {
        next.add(rowIndex);
      }
      return next;
    });
  };

  // --- SMS Handlers ---
  const handleParseSms = () => {
    setSmsSavedCount(null);
    if (!smsInput.trim()) {
      showToast('Please paste at least one UPI or bank SMS message.', 'warning');
      return;
    }
    const drafts = parseMultipleSms(smsInput);
    setSmsDrafts(drafts);
  };

  const updateSmsDraft = (
    id: string,
    patch: Partial<ParsedSmsDraft>,
    reAutoCategorize = false
  ) => {
    setSmsDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const updated = { ...d, ...patch };
        if (
          reAutoCategorize &&
          updated.categorizationMethod === 'automatic'
        ) {
          const effectiveType: TransactionType = updated.type || 'expense';
          const res = updated.merchant.trim()
            ? categorizeTransaction(
                updated.merchant,
                updated.rawText,
                effectiveType
              )
            : { category: 'Uncategorized' as TransactionCategory };
          updated.category = res.category;
        }
        return updated;
      })
    );
  };

  const isDraftComplete = (d: ParsedSmsDraft): boolean =>
    Boolean(
      d.status !== 'unrecognized' &&
        d.amount &&
        d.amount > 0 &&
        d.type &&
        d.merchant.trim() &&
        d.date &&
        d.paymentMethod
    );

  const handleSaveSmsDrafts = () => {
    const selectedDrafts = smsDrafts.filter((d) => d.selected);
    if (selectedDrafts.length === 0) {
      showToast('Select at least one parsed SMS transaction to save.', 'warning');
      return;
    }

    const incomplete = selectedDrafts.filter((d) => !isDraftComplete(d));
    if (incomplete.length > 0) {
      showToast(
        `${incomplete.length} selected SMS row${incomplete.length > 1 ? 's are' : ' is'} missing required details (merchant, date, type, amount, or method). Please complete or uncheck them.`,
        'error'
      );
      return;
    }

    const now = new Date().toISOString();
    const candidates: Transaction[] = [];
    let skippedDups = 0;

    for (const d of selectedDrafts) {
      const candidateTx: Transaction = {
        id: generateId('sms'),
        title: d.merchant.trim(),
        amount: Math.round((d.amount as number) * 100) / 100,
        date: d.date as string,
        type: d.type as TransactionType,
        category: d.category,
        paymentMethod: d.paymentMethod as PaymentMethod,
        description: d.rawText,
        source: 'SMS',
        categorizationMethod: d.categorizationMethod,
        createdAt: now,
      };

      if (
        isDuplicateTransaction(candidateTx, [...transactions, ...candidates])
      ) {
        skippedDups += 1;
        continue;
      }
      candidates.push(candidateTx);
    }

    if (candidates.length > 0) {
      addTransactionsBatch(candidates);
      setSmsSavedCount(candidates.length);
      showToast(
        `Saved ${candidates.length} transaction${candidates.length > 1 ? 's' : ''} from SMS${
          skippedDups > 0 ? ` (${skippedDups} duplicate skipped)` : ''
        }.`,
        'success'
      );
      // Remove saved drafts from list
      const savedTexts = new Set(candidates.map((c) => c.description));
      setSmsDrafts((prev) => prev.filter((d) => !savedTexts.has(d.rawText)));
    } else if (skippedDups > 0) {
      showToast(
        `Skipped ${skippedDups} duplicate transaction${skippedDups > 1 ? 's' : ''} already in your records.`,
        'info'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Privacy & Technical Scope Note */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 text-xs text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p className="leading-relaxed">
          <strong>Local Browser Processing:</strong> Web browsers cannot directly read your private SMS inbox or bank accounts. SpendSense supports{' '}
          <strong>CSV Bank Statement Upload</strong> and <strong>Paste UPI/Bank SMS</strong>, processing everything locally in your browser without external servers.
        </p>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('csv')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'csv'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Upload CSV Statement
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sms')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === 'sms'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <MessageSquareText className="h-4 w-4" />
          Paste SMS
        </button>
      </div>

      {/* TAB 1: CSV IMPORT */}
      {activeTab === 'csv' && (
        <div className="space-y-6">
          {/* File Upload Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Import Bank Statement (CSV)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Upload any bank or card CSV export. Map columns if needed, review auto-categorization, and skip duplicates automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-emerald-600" />
                Download Sample CSV
              </button>
            </div>

            <label
              htmlFor="csv-upload-input"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleCsvFileUpload(e.dataTransfer.files?.[0]);
              }}
              className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition-colors hover:border-emerald-400 hover:bg-emerald-50/30"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Upload className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-800">
                {csvFileName
                  ? `Loaded: ${csvFileName}`
                  : 'Click to upload CSV or drag & drop here'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Supports .csv files with single Amount or separate Debit / Credit columns
              </p>
              <input
                id="csv-upload-input"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleCsvFileUpload(e.target.files?.[0])}
                className="sr-only"
              />
            </label>

            {csvError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{csvError}</span>
              </div>
            )}
          </div>

          {/* Column Mapping */}
          {mapping && csvHeaders.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Column Mapping
                  </h3>
                  <p className="text-xs text-slate-500">
                    Adjust column mappings if your bank uses different header names.
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() =>
                      setMapping((m) => (m ? { ...m, amountMode: 'single' } : m))
                    }
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
                      mapping.amountMode === 'single'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Single Amount Column
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setMapping((m) =>
                        m ? { ...m, amountMode: 'debit_credit' } : m
                      )
                    }
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
                      mapping.amountMode === 'debit_credit'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Debit / Credit Columns
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Date Column *
                  </label>
                  <select
                    value={mapping.date}
                    onChange={(e) =>
                      setMapping({ ...mapping, date: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="">-- Select Date --</option>
                    {csvHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Description / Narration Column *
                  </label>
                  <select
                    value={mapping.description}
                    onChange={(e) =>
                      setMapping({ ...mapping, description: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="">-- Select Description --</option>
                    {csvHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Merchant / Title Column (optional)
                  </label>
                  <select
                    value={mapping.title}
                    onChange={(e) =>
                      setMapping({ ...mapping, title: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="">-- Same as Description --</option>
                    {csvHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {mapping.amountMode === 'single' ? (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Amount Column *
                      </label>
                      <select
                        value={mapping.amount}
                        onChange={(e) =>
                          setMapping({ ...mapping, amount: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                      >
                        <option value="">-- Select Amount --</option>
                        {csvHeaders.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Type Column (optional)
                      </label>
                      <select
                        value={mapping.type}
                        onChange={(e) =>
                          setMapping({ ...mapping, type: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                      >
                        <option value="">-- Auto-detect (Dr/Cr) --</option>
                        {csvHeaders.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Debit / Expense Column *
                      </label>
                      <select
                        value={mapping.debit}
                        onChange={(e) =>
                          setMapping({ ...mapping, debit: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                      >
                        <option value="">-- Select Debit --</option>
                        {csvHeaders.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Credit / Income Column *
                      </label>
                      <select
                        value={mapping.credit}
                        onChange={(e) =>
                          setMapping({ ...mapping, credit: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                      >
                        <option value="">-- Select Credit --</option>
                        {csvHeaders.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Payment Method Column (optional)
                  </label>
                  <select
                    value={mapping.paymentMethod}
                    onChange={(e) =>
                      setMapping({ ...mapping, paymentMethod: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="">-- Infer from narration --</option>
                    {csvHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Import Summary & Preview */}
          {csvSummary && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <span className="text-[11px] font-semibold uppercase text-slate-500">
                    Total Rows
                  </span>
                  <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                    {csvSummary.totalRows}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <span className="text-[11px] font-semibold uppercase text-emerald-700">
                    Parsed Valid
                  </span>
                  <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                    {csvSummary.validCount}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                  <span className="text-[11px] font-semibold uppercase text-amber-700">
                    Duplicates Skipped
                  </span>
                  <p className="mt-1 text-xl font-bold text-amber-700 tabular-nums">
                    {csvSummary.duplicateCount}
                  </p>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5">
                  <span className="text-[11px] font-semibold uppercase text-red-700">
                    Invalid Rows
                  </span>
                  <p className="mt-1 text-xl font-bold text-red-700 tabular-nums">
                    {csvSummary.invalidCount}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3.5 sm:col-span-1">
                  <span className="text-[11px] font-semibold uppercase text-slate-500">
                    Imported
                  </span>
                  <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                    {lastCsvImportedCount ?? 0}
                  </p>
                </div>
              </div>

              {lastCsvImportedCount !== null && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>
                      Successfully imported {lastCsvImportedCount} transaction
                      {lastCsvImportedCount > 1 ? 's' : ''}. Duplicates are now marked as skipped.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('transactions')}
                    className="text-xs font-semibold text-emerald-800 underline"
                  >
                    View Transactions →
                  </button>
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Preview & Review ({csvSummary.rows.length} rows)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Only checked valid rows will be imported. Invalid or duplicate rows are never imported.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleConfirmCsvImport}
                    disabled={
                      csvSummary.rows.filter((r) => r.status === 'valid' && r.selected)
                        .length === 0
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Import{' '}
                    {
                      csvSummary.rows.filter((r) => r.status === 'valid' && r.selected)
                        .length
                    }{' '}
                    Selected
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Include</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Merchant & Narration</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Method</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {csvSummary.rows.map((row) => {
                        const rowCats =
                          row.type === 'income'
                            ? [...INCOME_CATEGORIES, 'Uncategorized']
                            : [...EXPENSE_CATEGORIES, 'Uncategorized'];
                        return (
                          <tr
                            key={row.rowIndex}
                            className={
                              row.status === 'invalid'
                                ? 'bg-red-50/40'
                                : row.status === 'duplicate'
                                ? 'bg-amber-50/40'
                                : 'hover:bg-slate-50'
                            }
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                checked={row.selected}
                                disabled={row.status !== 'valid'}
                                onChange={() => toggleCsvRowSelection(row.rowIndex)}
                                aria-label={`Select row ${row.rowIndex}`}
                                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                            </td>
                            <td className="px-4 py-3">
                              {row.status === 'valid' && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                                  Valid
                                </span>
                              )}
                              {row.status === 'duplicate' && (
                                <div>
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                                    Duplicate
                                  </span>
                                  <p className="mt-0.5 text-[11px] text-amber-700">
                                    {row.reason}
                                  </p>
                                </div>
                              )}
                              {row.status === 'invalid' && (
                                <div>
                                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                                    Invalid
                                  </span>
                                  <p className="mt-0.5 text-[11px] text-red-600">
                                    {row.reason}
                                  </p>
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700 tabular-nums">
                              {row.date ? formatDateDisplay(row.date) : '—'}
                            </td>
                            <td className="max-w-xs px-4 py-3">
                              <p className="truncate font-semibold text-slate-900">
                                {row.title}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {row.description}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              {row.status === 'valid' ? (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={row.category}
                                    onChange={(e) =>
                                      setCategoryOverrides((prev) => ({
                                        ...prev,
                                        [row.rowIndex]: e.target
                                          .value as TransactionCategory,
                                      }))
                                    }
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                                  >
                                    {rowCats.map((cat) => (
                                      <option key={cat} value={cat}>
                                        {cat}
                                      </option>
                                    ))}
                                  </select>
                                  <CategoryBadge
                                    category={row.category}
                                    categorizationMethod={row.categorizationMethod}
                                    showMethod
                                  />
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                              {row.paymentMethod}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums">
                              {row.amount > 0 ? (
                                <span
                                  className={
                                    row.type === 'income'
                                      ? 'text-emerald-600'
                                      : 'text-slate-900'
                                  }
                                >
                                  {row.type === 'income' ? '+' : '-'}
                                  {formatINR(row.amount)}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PASTE SMS */}
      {activeTab === 'sms' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Paste UPI / Bank SMS Messages
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Paste one or multiple SMS messages (one per line). Missing fields are highlighted for manual review and never invented.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSmsInput(SAMPLE_SMS_MESSAGES);
                  setSmsSavedCount(null);
                }}
                className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                Load Example SMS Alerts
              </button>
            </div>

            <textarea
              rows={5}
              value={smsInput}
              onChange={(e) => setSmsInput(e.target.value)}
              placeholder={`Paste UPI or bank SMS alerts here (one per line), e.g.\nYour A/c XX1234 is debited by Rs.250.00 on 10-12-2026 for UPI payment to Zomato.\nUPI payment of INR 500 to Uber successful.`}
              aria-label="Paste SMS messages"
              className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Supports Indian Rupee formats (Rs., INR, ₹) and common HDFC, SBI, ICICI, Axis, GPay, PhonePe, Paytm alerts.
              </p>
              <button
                type="button"
                onClick={handleParseSms}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                <MessageSquareText className="h-4 w-4" />
                Extract Transactions
              </button>
            </div>
          </div>

          {smsSavedCount !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  Successfully saved {smsSavedCount} parsed SMS transaction
                  {smsSavedCount > 1 ? 's' : ''}.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('transactions')}
                className="text-xs font-semibold text-emerald-800 underline"
              >
                View Transactions →
              </button>
            </div>
          )}

          {smsDrafts.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Extracted Transaction Preview ({smsDrafts.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Verify extracted details, fill any missing fields highlighted in amber, then confirm & save.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveSmsDrafts}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm & Save Selected
                </button>
              </div>

              <div className="space-y-3">
                {smsDrafts.map((draft) => {
                  const isUnrecognized = draft.status === 'unrecognized';
                  const complete = isDraftComplete(draft);
                  const draftCats =
                    draft.type === 'income'
                      ? [...INCOME_CATEGORIES, 'Uncategorized']
                      : [...EXPENSE_CATEGORIES, 'Uncategorized'];
                  const todayIso = format(new Date(), 'yyyy-MM-dd');

                  return (
                    <div
                      key={draft.id}
                      className={`rounded-2xl border bg-white p-5 shadow-xs ${
                        isUnrecognized
                          ? 'border-red-200 bg-red-50/30'
                          : !complete
                          ? 'border-amber-200'
                          : 'border-slate-200/80'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            disabled={isUnrecognized}
                            onChange={(e) =>
                              updateSmsDraft(draft.id, {
                                selected: e.target.checked,
                              })
                            }
                            aria-label="Include parsed SMS transaction"
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600"
                          />
                          <div>
                            <p className="font-mono text-xs text-slate-700">
                              &ldquo;{draft.rawText}&rdquo;
                            </p>
                            {draft.issues.length > 0 && !complete && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {draft.issues.map((issue, idx) => (
                                  <span
                                    key={idx}
                                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                      isUnrecognized
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-amber-50 text-amber-800'
                                    }`}
                                  >
                                    <AlertTriangle className="h-3 w-3" />
                                    {issue}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isUnrecognized
                              ? 'bg-red-100 text-red-700'
                              : complete
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isUnrecognized
                            ? 'Unrecognized'
                            : complete
                            ? 'Ready to Save'
                            : 'Needs Review'}
                        </span>
                      </div>

                      {!isUnrecognized && (
                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                          <div className="lg:col-span-2">
                            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                              Merchant / Title *
                            </label>
                            <input
                              type="text"
                              value={draft.merchant}
                              onChange={(e) =>
                                updateSmsDraft(
                                  draft.id,
                                  { merchant: e.target.value },
                                  true
                                )
                              }
                              placeholder="Enter merchant or source..."
                              className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                                !draft.merchant.trim()
                                  ? 'border-amber-300 bg-amber-50/40'
                                  : 'border-slate-200 bg-white'
                              }`}
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                              Amount (₹) *
                            </label>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={draft.amount ?? ''}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                updateSmsDraft(draft.id, {
                                  amount:
                                    !Number.isNaN(val) && val > 0 ? val : null,
                                });
                              }}
                              className={`w-full rounded-xl border px-3 py-2 text-sm tabular-nums outline-none ${
                                !draft.amount
                                  ? 'border-amber-300 bg-amber-50/40'
                                  : 'border-slate-200 bg-white'
                              }`}
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                              Type *
                            </label>
                            <select
                              value={draft.type || ''}
                              onChange={(e) =>
                                updateSmsDraft(
                                  draft.id,
                                  {
                                    type: (e.target.value ||
                                      null) as TransactionType | null,
                                  },
                                  true
                                )
                              }
                              className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                                !draft.type
                                  ? 'border-amber-300 bg-amber-50/40'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <option value="">Select type...</option>
                              <option value="expense">Expense</option>
                              <option value="income">Income</option>
                            </select>
                          </div>

                          <div>
                            <div className="mb-1 flex items-center justify-between">
                              <label className="text-[11px] font-semibold uppercase text-slate-500">
                                Date *
                              </label>
                              {!draft.date && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSmsDraft(draft.id, { date: todayIso })
                                  }
                                  className="text-[11px] font-semibold text-emerald-600 hover:underline"
                                >
                                  Use today
                                </button>
                              )}
                            </div>
                            <input
                              type="date"
                              value={draft.date || ''}
                              onChange={(e) =>
                                updateSmsDraft(draft.id, {
                                  date: e.target.value || null,
                                })
                              }
                              className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                                !draft.date
                                  ? 'border-amber-300 bg-amber-50/40'
                                  : 'border-slate-200 bg-white'
                              }`}
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                              Method *
                            </label>
                            <select
                              value={draft.paymentMethod}
                              onChange={(e) =>
                                updateSmsDraft(draft.id, {
                                  paymentMethod: e.target.value as PaymentMethod,
                                })
                              }
                              className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                                !draft.paymentMethod
                                  ? 'border-amber-300 bg-amber-50/40'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <option value="">Select method...</option>
                              {PAYMENT_METHODS.map((pm) => (
                                <option key={pm} value={pm}>
                                  {pm}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2 lg:col-span-6">
                            <div className="flex flex-wrap items-center gap-3">
                              <label className="text-xs font-semibold text-slate-600">
                                Suggested Category:
                              </label>
                              <select
                                value={draft.category}
                                onChange={(e) =>
                                  updateSmsDraft(draft.id, {
                                    category: e.target
                                      .value as TransactionCategory,
                                    categorizationMethod: 'manual',
                                  })
                                }
                                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
                              >
                                {draftCats.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                              <CategoryBadge
                                category={draft.category}
                                categorizationMethod={draft.categorizationMethod}
                                showMethod
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
