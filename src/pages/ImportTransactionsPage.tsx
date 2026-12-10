import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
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
  const [importingCsv, setImportingCsv] = useState(false);

  // --- SMS State ---
  const [smsInput, setSmsInput] = useState('');
  const [smsDrafts, setSmsDrafts] = useState<ParsedSmsDraft[]>([]);
  const [smsSavedCount, setSmsSavedCount] = useState<number | null>(null);
  const [savingSms, setSavingSms] = useState(false);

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

  const handleConfirmCsvImport = async () => {
    if (!csvSummary || importingCsv) return;
    const toImport = previewRowsToTransactions(csvSummary.rows);
    if (toImport.length === 0) {
      showToast('No valid rows selected to import.', 'warning');
      return;
    }

    setImportingCsv(true);
    const persisted = await addTransactionsBatch(toImport, {
      source: 'CSV',
      filename: csvFileName || null,
      rowsDetected: csvSummary.totalRows,
      rowsSkipped: csvSummary.totalRows - toImport.length,
    });
    setImportingCsv(false);

    if (persisted) {
      setLastCsvImportedCount(persisted.length);
      showToast(
        `Imported ${persisted.length} transaction${persisted.length > 1 ? 's' : ''} from CSV.`,
        'success'
      );
    }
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

  const handleSaveSmsDrafts = async () => {
    if (savingSms) return;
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
    const candidateDraftIds = new Set<string>();
    let skippedDups = 0;

    for (const d of selectedDrafts) {
      const sanitizedSummary = `${
        d.type === 'income' ? 'Credited' : 'Paid'
      } via ${d.paymentMethod} (${d.merchant.trim()})`;
      const candidateTx: Transaction = {
        id: generateId('sms'),
        title: d.merchant.trim(),
        amount: Math.round((d.amount as number) * 100) / 100,
        date: d.date as string,
        type: d.type as TransactionType,
        category: d.category,
        paymentMethod: d.paymentMethod as PaymentMethod,
        description: sanitizedSummary,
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
      candidateDraftIds.add(d.id);
    }

    if (candidates.length > 0) {
      setSavingSms(true);
      const persisted = await addTransactionsBatch(candidates, {
        source: 'SMS',
        filename: null,
        rowsDetected: smsDrafts.length,
        rowsSkipped: smsDrafts.length - candidates.length,
      });
      setSavingSms(false);

      if (persisted) {
        setSmsSavedCount(persisted.length);
        showToast(
          `Saved ${persisted.length} transaction${persisted.length > 1 ? 's' : ''} from SMS${
            skippedDups > 0 ? ` (${skippedDups} duplicate skipped)` : ''
          }.`,
          'success'
        );
        setSmsDrafts((prev) => prev.filter((d) => !candidateDraftIds.has(d.id)));
      }
    } else if (skippedDups > 0) {
      showToast(
        `Skipped ${skippedDups} duplicate transaction${skippedDups > 1 ? 's' : ''} already in your records.`,
        'info'
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#101D35] dark:text-white">
          Import Statements
        </h1>
        <p className="mt-0.5 text-[13px] font-medium text-[#607080] dark:text-[#8EB0A3]">
          Upload CSV bank statements or paste UPI/bank SMS alerts to preview and import transactions locally.
        </p>
      </div>

      {/* Privacy & Local Processing Note */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#C2EBDA] bg-[#E8F8F1] p-4 text-xs text-[#23364A] dark:border-[#1E5446] dark:bg-[#123B31] dark:text-[#D2E5DD]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#00866A] dark:text-[#66E3C2]" />
        <p className="leading-relaxed">
          <strong className="text-[#003F35] dark:text-white">Privacy-First Local Parsing:</strong> All CSV and SMS parsing runs locally in your browser. Raw SMS alert texts and full statement files are never uploaded—only validated transaction entries and import summary counts are saved to your account.
        </p>
      </div>

      {/* Dual Import Panels: CSV Drag-and-Drop & UPI SMS Parser */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Panel 1: CSV Drag & Drop Upload */}
        <section className="ss-card flex flex-col justify-between rounded-[20px] p-5">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F8F1] text-[#00866A] dark:bg-[#123B31] dark:text-[#66E3C2]">
                  <FileSpreadsheet className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#101D35] dark:text-white">
                    CSV Bank Statement Upload
                  </h2>
                  <p className="text-xs text-[#607080] dark:text-[#8EB0A3]">
                    Supports single Amount or Debit / Credit columns
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCEAE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#23364A] hover:bg-[#F3F8F5] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#D2E5DD]"
              >
                <Download className="h-3.5 w-3.5 text-[#00866A]" />
                Sample CSV
              </button>
            </div>

            <label
              htmlFor="csv-upload-input"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleCsvFileUpload(e.dataTransfer.files?.[0]);
              }}
              className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C2EBDA] bg-[#F7FAF8] px-5 py-9 text-center transition-colors hover:border-[#079B78] hover:bg-[#E8F8F1]/60 dark:border-[#1E5446] dark:bg-[#091E19]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#DDF5EB] text-[#00866A] dark:bg-[#123B31] dark:text-[#66E3C2]">
                <Upload className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#101D35] dark:text-white">
                {csvFileName
                  ? `Loaded: ${csvFileName}`
                  : 'Click to upload CSV or drag & drop here'}
              </p>
              <p className="mt-1 text-xs text-[#607080] dark:text-[#8EB0A3]">
                Preview rows, adjust column mappings, and auto-skip duplicates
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
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#FACCD2] bg-[#FDECEF] px-4 py-3 text-xs font-semibold text-[#B92430]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{csvError}</span>
              </div>
            )}
          </div>
        </section>

        {/* Panel 2: UPI / Bank SMS Text Parser */}
        <section className="ss-card flex flex-col justify-between rounded-[20px] p-5">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4FF] text-[#3195F2] dark:bg-[#122A42] dark:text-[#5BAEFF]">
                  <MessageSquareText className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#101D35] dark:text-white">
                    UPI / Bank SMS Parser
                  </h2>
                  <p className="text-xs text-[#607080] dark:text-[#8EB0A3]">
                    Paste one or more SMS alerts (one per line)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSmsInput(SAMPLE_SMS_MESSAGES);
                  setSmsSavedCount(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCEAE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#23364A] hover:bg-[#F3F8F5] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#D2E5DD]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#00866A]" />
                Example SMS
              </button>
            </div>

            <textarea
              rows={5}
              value={smsInput}
              onChange={(e) => setSmsInput(e.target.value)}
              placeholder={`Paste UPI or bank SMS alerts here (one per line), e.g.\nYour A/c XX1234 is debited by Rs.250.00 on 10-12-2026 for UPI payment to Zomato.\nUPI payment of INR 500 to Uber successful.`}
              aria-label="Paste SMS messages"
              className="mt-4 w-full rounded-2xl border border-[#DCEAE2] bg-[#F7FAF8] p-3.5 font-mono text-xs leading-relaxed text-[#101D35] outline-none focus:border-[#079B78] focus:bg-white focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#607080] dark:text-[#8EB0A3]">
              Missing fields are flagged for review and never guessed.
            </span>
            <button
              type="button"
              onClick={handleParseSms}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#079B78]"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              Extract Transactions
            </button>
          </div>
        </section>
      </div>

      {/* CSV Column Mapping & Preview */}
      {mapping && csvHeaders.length > 0 && (
        <div className="ss-card rounded-[20px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#101D35] dark:text-white">
                CSV Column Mapping
              </h3>
              <p className="text-xs text-[#607080] dark:text-[#8EB0A3]">
                Adjust column mappings if your bank uses different header names.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-[#F3F8F5] p-1 text-xs font-semibold dark:bg-[#091E19]">
              <button
                type="button"
                onClick={() =>
                  setMapping((m) => (m ? { ...m, amountMode: 'single' } : m))
                }
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  mapping.amountMode === 'single'
                    ? 'bg-white text-[#101D35] shadow-xs dark:bg-[#123B31] dark:text-white'
                    : 'text-[#607080]'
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
                    ? 'bg-white text-[#101D35] shadow-xs dark:bg-[#123B31] dark:text-white'
                    : 'text-[#607080]'
                }`}
              >
                Debit / Credit Columns
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                Date Column *
              </label>
              <select
                value={mapping.date}
                onChange={(e) => setMapping({ ...mapping, date: e.target.value })}
                className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
              <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                Description / Narration Column *
              </label>
              <select
                value={mapping.description}
                onChange={(e) =>
                  setMapping({ ...mapping, description: e.target.value })
                }
                className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
              <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                Merchant / Title Column (optional)
              </label>
              <select
                value={mapping.title}
                onChange={(e) =>
                  setMapping({ ...mapping, title: e.target.value })
                }
                className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
                  <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                    Amount Column *
                  </label>
                  <select
                    value={mapping.amount}
                    onChange={(e) =>
                      setMapping({ ...mapping, amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
                  <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                    Type Column (optional)
                  </label>
                  <select
                    value={mapping.type}
                    onChange={(e) =>
                      setMapping({ ...mapping, type: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
                  <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                    Debit / Expense Column *
                  </label>
                  <select
                    value={mapping.debit}
                    onChange={(e) =>
                      setMapping({ ...mapping, debit: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
                  <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                    Credit / Income Column *
                  </label>
                  <select
                    value={mapping.credit}
                    onChange={(e) =>
                      setMapping({ ...mapping, credit: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
              <label className="mb-1 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                Payment Method Column (optional)
              </label>
              <select
                value={mapping.paymentMethod}
                onChange={(e) =>
                  setMapping({ ...mapping, paymentMethod: e.target.value })
                }
                className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-sm text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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

      {csvSummary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="ss-card rounded-2xl p-3.5">
              <span className="text-[11px] font-bold uppercase text-[#607080]">
                Total Rows
              </span>
              <p className="mt-1 text-xl font-extrabold text-[#101D35] tabular-nums dark:text-white">
                {csvSummary.totalRows}
              </p>
            </div>
            <div className="rounded-2xl border border-[#C2EBDA] bg-[#E8F8F1] p-3.5 dark:border-[#1E5446] dark:bg-[#123B31]">
              <span className="text-[11px] font-bold uppercase text-[#00866A] dark:text-[#66E3C2]">
                Parsed Valid
              </span>
              <p className="mt-1 text-xl font-extrabold text-[#049B70] tabular-nums">
                {csvSummary.validCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[#FFE0B5] bg-[#FFF4E5] p-3.5 dark:border-[#5C4118] dark:bg-[#3A2810]/50">
              <span className="text-[11px] font-bold uppercase text-[#B86300]">
                Duplicates Skipped
              </span>
              <p className="mt-1 text-xl font-extrabold text-[#FFA32A] tabular-nums">
                {csvSummary.duplicateCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[#FACCD2] bg-[#FDECEF] p-3.5 dark:border-[#5C2229] dark:bg-[#3A171C]/50">
              <span className="text-[11px] font-bold uppercase text-[#B92430]">
                Invalid Rows
              </span>
              <p className="mt-1 text-xl font-extrabold text-[#F04450] tabular-nums">
                {csvSummary.invalidCount}
              </p>
            </div>
            <div className="ss-card col-span-2 rounded-2xl p-3.5 sm:col-span-1">
              <span className="text-[11px] font-bold uppercase text-[#607080]">
                Imported
              </span>
              <p className="mt-1 text-xl font-extrabold text-[#101D35] tabular-nums dark:text-white">
                {lastCsvImportedCount ?? 0}
              </p>
            </div>
          </div>

          {lastCsvImportedCount !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C2EBDA] bg-[#E8F8F1] px-4 py-3 text-sm text-[#003F35]">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[#049B70]" />
                <span>
                  Successfully imported {lastCsvImportedCount} transaction
                  {lastCsvImportedCount > 1 ? 's' : ''}. Duplicates are now marked as skipped.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('transactions')}
                className="text-xs font-bold text-[#00866A] underline"
              >
                View Transactions →
              </button>
            </div>
          )}

          <div className="ss-card overflow-hidden rounded-[20px]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF5F0] px-5 py-4 dark:border-[#16372F]">
              <div>
                <h3 className="font-display text-sm font-bold text-[#101D35] dark:text-white">
                  CSV Preview &amp; Review ({csvSummary.rows.length} rows)
                </h3>
                <p className="text-xs text-[#607080] dark:text-[#8EB0A3]">
                  Only checked valid rows will be imported.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleConfirmCsvImport()}
                disabled={
                  importingCsv ||
                  csvSummary.rows.filter((r) => r.status === 'valid' && r.selected)
                    .length === 0
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:bg-[#B6C1CA]"
              >
                {importingCsv ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {importingCsv
                  ? 'Importing...'
                  : `Import ${
                      csvSummary.rows.filter((r) => r.status === 'valid' && r.selected)
                        .length
                    } Selected`}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EDF5F0] bg-[#F7FAF8] font-bold uppercase tracking-wider text-[#607080] dark:border-[#16372F] dark:bg-[#0B211C] dark:text-[#8EB0A3]">
                    <th className="px-4 py-3">Include</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Merchant &amp; Narration</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF5F0] dark:divide-[#16372F]">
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
                            ? 'bg-[#FDECEF]/40'
                            : row.status === 'duplicate'
                            ? 'bg-[#FFF4E5]/40'
                            : 'hover:bg-[#F7FAF8] dark:hover:bg-[#112F28]'
                        }
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            disabled={row.status !== 'valid'}
                            onChange={() => toggleCsvRowSelection(row.rowIndex)}
                            aria-label={`Select row ${row.rowIndex}`}
                            className="h-4 w-4 rounded border-[#C2EBDA] text-[#00866A] focus:ring-[#079B78]"
                          />
                        </td>
                        <td className="px-4 py-3">
                          {row.status === 'valid' && (
                            <span className="inline-flex rounded-full bg-[#E8F8F1] px-2 py-0.5 font-semibold text-[#00866A]">
                              Valid
                            </span>
                          )}
                          {row.status === 'duplicate' && (
                            <div>
                              <span className="inline-flex rounded-full bg-[#FFF4E5] px-2 py-0.5 font-semibold text-[#B86300]">
                                Duplicate
                              </span>
                              <p className="mt-0.5 text-[11px] text-[#B86300]">
                                {row.reason}
                              </p>
                            </div>
                          )}
                          {row.status === 'invalid' && (
                            <div>
                              <span className="inline-flex rounded-full bg-[#FDECEF] px-2 py-0.5 font-semibold text-[#F04450]">
                                Invalid
                              </span>
                              <p className="mt-0.5 text-[11px] text-[#F04450]">
                                {row.reason}
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#23364A] tabular-nums dark:text-[#D2E5DD]">
                          {row.date ? formatDateDisplay(row.date) : '—'}
                        </td>
                        <td className="max-w-xs px-4 py-3">
                          <p className="truncate font-bold text-[#101D35] dark:text-white">
                            {row.title}
                          </p>
                          <p className="truncate text-[11px] text-[#607080] dark:text-[#8EB0A3]">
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
                                className="rounded-lg border border-[#DCEAE2] bg-white px-2 py-1 text-xs text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
                            <span className="text-[#B6C1CA]">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[#607080] dark:text-[#8EB0A3]">
                          {row.paymentMethod}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-extrabold tabular-nums">
                          {row.amount > 0 ? (
                            <span
                              className={
                                row.type === 'income'
                                  ? 'text-[#049B70]'
                                  : 'text-[#F04450]'
                              }
                            >
                              {row.type === 'income' ? '+' : '-'}
                              {formatINR(row.amount)}
                            </span>
                          ) : (
                            <span className="text-[#B6C1CA]">—</span>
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

      {/* SMS Extracted Drafts Preview */}
      {smsSavedCount !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C2EBDA] bg-[#E8F8F1] px-4 py-3 text-sm text-[#003F35]">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-[#049B70]" />
            <span>
              Successfully saved {smsSavedCount} parsed SMS transaction
              {smsSavedCount > 1 ? 's' : ''}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('transactions')}
            className="text-xs font-bold text-[#00866A] underline"
          >
            View Transactions →
          </button>
        </div>
      )}

      {smsDrafts.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#101D35] dark:text-white">
                Extracted SMS Transaction Preview ({smsDrafts.length})
              </h3>
              <p className="text-xs text-[#607080] dark:text-[#8EB0A3]">
                Verify extracted details, fill any missing fields highlighted in amber, then confirm &amp; save.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveSmsDrafts()}
              disabled={savingSms}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingSms ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {savingSms ? 'Saving...' : 'Confirm & Save Selected'}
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
                  className={`ss-card rounded-[20px] p-5 ${
                    isUnrecognized
                      ? 'border-[#FACCD2]'
                      : !complete
                      ? 'border-[#FFE0B5]'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF5F0] pb-3 dark:border-[#16372F]">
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
                        className="mt-1 h-4 w-4 rounded border-[#C2EBDA] text-[#00866A]"
                      />
                      <div>
                        <p className="font-mono text-xs text-[#23364A] dark:text-[#D2E5DD]">
                          &ldquo;{draft.rawText}&rdquo;
                        </p>
                        {draft.issues.length > 0 && !complete && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {draft.issues.map((issue, idx) => (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  isUnrecognized
                                    ? 'bg-[#FDECEF] text-[#F04450]'
                                    : 'bg-[#FFF4E5] text-[#B86300]'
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
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isUnrecognized
                          ? 'bg-[#FDECEF] text-[#F04450]'
                          : complete
                          ? 'bg-[#E8F8F1] text-[#00866A]'
                          : 'bg-[#FFF4E5] text-[#B86300]'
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
                        <label className="mb-1 block text-[11px] font-bold uppercase text-[#607080]">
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
                          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none dark:bg-[#091E19] dark:text-white ${
                            !draft.merchant.trim()
                              ? 'border-[#FFA32A] bg-[#FFF4E5]/40'
                              : 'border-[#DCEAE2] bg-white dark:border-[#1C4238]'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-[#607080]">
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
                              amount: !Number.isNaN(val) && val > 0 ? val : null,
                            });
                          }}
                          className={`w-full rounded-xl border px-3 py-2 text-sm tabular-nums outline-none dark:bg-[#091E19] dark:text-white ${
                            !draft.amount
                              ? 'border-[#FFA32A] bg-[#FFF4E5]/40'
                              : 'border-[#DCEAE2] bg-white dark:border-[#1C4238]'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-[#607080]">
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
                          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none dark:bg-[#091E19] dark:text-white ${
                            !draft.type
                              ? 'border-[#FFA32A] bg-[#FFF4E5]/40'
                              : 'border-[#DCEAE2] bg-white dark:border-[#1C4238]'
                          }`}
                        >
                          <option value="">Select type...</option>
                          <option value="expense">Expense</option>
                          <option value="income">Income</option>
                        </select>
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-[11px] font-bold uppercase text-[#607080]">
                            Date *
                          </label>
                          {!draft.date && (
                            <button
                              type="button"
                              onClick={() =>
                                updateSmsDraft(draft.id, { date: todayIso })
                              }
                              className="text-[11px] font-bold text-[#00866A] hover:underline"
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
                          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none dark:bg-[#091E19] dark:text-white ${
                            !draft.date
                              ? 'border-[#FFA32A] bg-[#FFF4E5]/40'
                              : 'border-[#DCEAE2] bg-white dark:border-[#1C4238]'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase text-[#607080]">
                          Method *
                        </label>
                        <select
                          value={draft.paymentMethod}
                          onChange={(e) =>
                            updateSmsDraft(draft.id, {
                              paymentMethod: e.target.value as PaymentMethod,
                            })
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none dark:bg-[#091E19] dark:text-white ${
                            !draft.paymentMethod
                              ? 'border-[#FFA32A] bg-[#FFF4E5]/40'
                              : 'border-[#DCEAE2] bg-white dark:border-[#1C4238]'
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
                          <label className="text-xs font-semibold text-[#607080]">
                            Suggested Category:
                          </label>
                          <select
                            value={draft.category}
                            onChange={(e) =>
                              updateSmsDraft(draft.id, {
                                category: e.target.value as TransactionCategory,
                                categorizationMethod: 'manual',
                              })
                            }
                            className="rounded-xl border border-[#DCEAE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#101D35] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
  );
};
