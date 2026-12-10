import Papa from 'papaparse';
import {
  CategorizationMethod,
  PaymentMethod,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import { categorizeTransaction } from './categorizer';
import {
  getDuplicateKeyVariants,
  parseFlexibleAmount,
  parseFlexibleDate,
} from './dateAndAmount';
import { generateId } from './formatters';

export interface CsvColumnMapping {
  date: string;
  description: string;
  title: string; // optional separate merchant/title column
  amountMode: 'single' | 'debit_credit';
  amount: string;
  debit: string;
  credit: string;
  type: string; // optional column when amountMode === 'single'
  paymentMethod: string; // optional column
}

export interface CsvParseRawResult {
  headers: string[];
  rows: Record<string, string>[];
  error: string | null;
}

export interface CsvPreviewRow {
  rowIndex: number;
  status: 'valid' | 'duplicate' | 'invalid';
  reason?: string;
  date: string;
  title: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  categorizationMethod: CategorizationMethod;
  paymentMethod: PaymentMethod;
  selected: boolean;
}

export interface CsvProcessSummary {
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  rows: CsvPreviewRow[];
}

export function parseCsvFileContent(csvText: string): CsvParseRawResult {
  const trimmed = csvText.trim();
  if (!trimmed) {
    return {
      headers: [],
      rows: [],
      error: 'The uploaded CSV file is empty.',
    };
  }

  const parsed = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  });

  const headers = (parsed.meta.fields || []).filter((h) => h.length > 0);
  if (headers.length === 0) {
    return {
      headers: [],
      rows: [],
      error: 'Could not detect column headers in the CSV file.',
    };
  }

  const rows = (parsed.data || []).filter((row) =>
    Object.values(row).some((val) => typeof val === 'string' && val.trim() !== '')
  );

  if (rows.length === 0) {
    return {
      headers,
      rows: [],
      error: 'The CSV file contains headers but no transaction rows.',
    };
  }

  return { headers, rows, error: null };
}

function findHeader(headers: string[], candidates: string[]): string {
  const lowerHeaders = headers.map((h) => ({ raw: h, lower: h.toLowerCase() }));
  for (const cand of candidates) {
    const exact = lowerHeaders.find((h) => h.lower === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = lowerHeaders.find((h) => h.lower.includes(cand));
    if (partial) return partial.raw;
  }
  return '';
}

export function inferColumnMapping(headers: string[]): CsvColumnMapping {
  const dateCol = findHeader(headers, [
    'transaction date',
    'txn date',
    'date',
    'value date',
    'posted date',
  ]);
  const titleCol = findHeader(headers, ['merchant', 'title', 'payee', 'name']);
  const descCol =
    findHeader(headers, [
      'description',
      'narration',
      'particulars',
      'remarks',
      'details',
      'memo',
    ]) || titleCol;

  const debitCol = findHeader(headers, ['debit', 'withdrawal', 'dr', 'debit amount', 'paid out']);
  const creditCol = findHeader(headers, ['credit', 'deposit', 'cr', 'credit amount', 'paid in']);
  const amountCol = findHeader(headers, ['amount', 'amt', 'txn amount', 'transaction amount']);
  const typeCol = findHeader(headers, ['type', 'dr/cr', 'cr/dr', 'transaction type', 'txn type']);
  const methodCol = findHeader(headers, ['payment method', 'payment mode', 'mode', 'channel']);

  const useDebitCredit = Boolean(debitCol && creditCol && !amountCol) || Boolean(debitCol && creditCol);

  return {
    date: dateCol,
    description: descCol,
    title: titleCol !== descCol ? titleCol : '',
    amountMode: useDebitCredit ? 'debit_credit' : 'single',
    amount: amountCol,
    debit: debitCol,
    credit: creditCol,
    type: typeCol,
    paymentMethod: methodCol,
  };
}

export function inferPaymentMethodFromText(text: string): PaymentMethod {
  const lower = text.toLowerCase();
  if (/\bupi\b|gpay|google pay|phonepe|paytm|bhim|@ok|@ybl|@ibl|@axl/.test(lower)) {
    return 'UPI';
  }
  if (/credit card|\bcc\b/.test(lower)) {
    return 'Credit Card';
  }
  if (/debit card|\bdc\b|\bpos\b|atm/.test(lower)) {
    return 'Debit Card';
  }
  if (/neft|imps|rtgs|net banking|netbanking/.test(lower)) {
    return 'Net Banking';
  }
  if (/\bcash\b/.test(lower)) {
    return 'Cash';
  }
  return 'Net Banking';
}

export function extractMerchantTitle(rawTitle: string, rawDescription: string): string {
  const source = (rawTitle || rawDescription).trim();
  if (!source) return '';

  // Handle bank-style UPI/MERCHANT/12345 strings
  if (source.toUpperCase().startsWith('UPI/')) {
    const parts = source.split('/').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const candidate = parts[1].replace(/[@_]/g, ' ').trim();
      if (candidate && !/^\d+$/.test(candidate)) {
        return toTitleCase(candidate);
      }
    }
  }

  // Handle UPI-MERCHANT-REF style
  if (/^UPI[-:]/i.test(source)) {
    const parts = source.split(/[-:]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2 && !/^\d+$/.test(parts[1])) {
      return toTitleCase(parts[1]);
    }
  }

  return source.length > 48 ? `${source.slice(0, 45).trim()}...` : source;
}

function toTitleCase(value: string): string {
  return value
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function parsePaymentMethodValue(raw: string | undefined, fallbackText: string): PaymentMethod {
  if (raw) {
    const lower = raw.trim().toLowerCase();
    if (lower.includes('upi')) return 'UPI';
    if (lower.includes('credit')) return 'Credit Card';
    if (lower.includes('debit')) return 'Debit Card';
    if (lower.includes('cash')) return 'Cash';
    if (lower.includes('net') || lower.includes('bank') || lower.includes('neft') || lower.includes('imps')) {
      return 'Net Banking';
    }
  }
  return inferPaymentMethodFromText(fallbackText);
}

export function processCsvRows(
  rows: Record<string, string>[],
  mapping: CsvColumnMapping,
  existingTransactions: Transaction[]
): CsvProcessSummary {
  const existingKeys = new Set<string>();
  for (const tx of existingTransactions) {
    for (const k of getDuplicateKeyVariants(tx)) {
      existingKeys.add(k);
    }
  }

  const seenInFileKeys = new Set<string>();
  const previewRows: CsvPreviewRow[] = [];

  let validCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;

  rows.forEach((row, idx) => {
    const rowNumber = idx + 1;
    const rawDate = mapping.date ? row[mapping.date] : '';
    const parsedDate = parseFlexibleDate(rawDate);

    const rawDesc = mapping.description ? (row[mapping.description] || '').trim() : '';
    const rawTitleCol = mapping.title ? (row[mapping.title] || '').trim() : '';
    const combinedText = `${rawTitleCol} ${rawDesc}`.trim();

    if (!parsedDate) {
      invalidCount += 1;
      previewRows.push({
        rowIndex: rowNumber,
        status: 'invalid',
        reason: rawDate ? `Invalid date "${rawDate}"` : 'Missing date',
        date: '',
        title: rawTitleCol || rawDesc || 'Unknown',
        description: rawDesc,
        amount: 0,
        type: 'expense',
        category: 'Uncategorized',
        categorizationMethod: 'automatic',
        paymentMethod: 'Net Banking',
        selected: false,
      });
      return;
    }

    if (!combinedText) {
      invalidCount += 1;
      previewRows.push({
        rowIndex: rowNumber,
        status: 'invalid',
        reason: 'Missing description / merchant',
        date: parsedDate,
        title: 'Unknown',
        description: '',
        amount: 0,
        type: 'expense',
        category: 'Uncategorized',
        categorizationMethod: 'automatic',
        paymentMethod: 'Net Banking',
        selected: false,
      });
      return;
    }

    let amount: number | null = null;
    let txType: TransactionType = 'expense';

    if (mapping.amountMode === 'debit_credit') {
      const rawDebit = mapping.debit ? row[mapping.debit] : '';
      const rawCredit = mapping.credit ? row[mapping.credit] : '';
      const debitVal = parseFlexibleAmount(rawDebit);
      const creditVal = parseFlexibleAmount(rawCredit);

      if (debitVal && creditVal) {
        invalidCount += 1;
        previewRows.push({
          rowIndex: rowNumber,
          status: 'invalid',
          reason: 'Both debit and credit have values in the same row',
          date: parsedDate,
          title: extractMerchantTitle(rawTitleCol, rawDesc),
          description: rawDesc,
          amount: 0,
          type: 'expense',
          category: 'Uncategorized',
          categorizationMethod: 'automatic',
          paymentMethod: 'Net Banking',
          selected: false,
        });
        return;
      }

      if (debitVal) {
        amount = debitVal;
        txType = 'expense';
      } else if (creditVal) {
        amount = creditVal;
        txType = 'income';
      }
    } else {
      const rawAmt = mapping.amount ? row[mapping.amount] : '';
      amount = parseFlexibleAmount(rawAmt);

      const rawType = mapping.type ? (row[mapping.type] || '').trim().toLowerCase() : '';
      if (rawType) {
        if (/(credit|\bcr\b|income|deposit)/i.test(rawType)) {
          txType = 'income';
        } else if (/(debit|\bdr\b|expense|withdrawal)/i.test(rawType)) {
          txType = 'expense';
        }
      } else if (rawAmt) {
        if (/\bcr\b|credit/i.test(rawAmt) || /^\+/.test(rawAmt.trim())) {
          txType = 'income';
        } else {
          txType = 'expense';
        }
      }
    }

    if (!amount || amount <= 0) {
      invalidCount += 1;
      previewRows.push({
        rowIndex: rowNumber,
        status: 'invalid',
        reason: 'Missing or invalid transaction amount',
        date: parsedDate,
        title: extractMerchantTitle(rawTitleCol, rawDesc),
        description: rawDesc,
        amount: 0,
        type: txType,
        category: 'Uncategorized',
        categorizationMethod: 'automatic',
        paymentMethod: 'Net Banking',
        selected: false,
      });
      return;
    }

    const title = extractMerchantTitle(rawTitleCol, rawDesc);
    const description = rawDesc || rawTitleCol;
    const rawMethod = mapping.paymentMethod ? row[mapping.paymentMethod] : undefined;
    const paymentMethod = parsePaymentMethodValue(rawMethod, `${title} ${description}`);
    const { category } = categorizeTransaction(title, description, txType);

    const candidate = {
      date: parsedDate,
      amount,
      title,
      description,
      type: txType,
    };
    const keys = getDuplicateKeyVariants(candidate);
    const isDupExisting = keys.some((k) => existingKeys.has(k));
    const isDupInFile = keys.some((k) => seenInFileKeys.has(k));

    if (isDupExisting || isDupInFile) {
      duplicateCount += 1;
      previewRows.push({
        rowIndex: rowNumber,
        status: 'duplicate',
        reason: isDupExisting ? 'Matches an existing saved transaction' : 'Duplicate row inside CSV',
        date: parsedDate,
        title,
        description,
        amount,
        type: txType,
        category,
        categorizationMethod: 'automatic',
        paymentMethod,
        selected: false,
      });
      return;
    }

    for (const k of keys) {
      seenInFileKeys.add(k);
    }

    validCount += 1;
    previewRows.push({
      rowIndex: rowNumber,
      status: 'valid',
      date: parsedDate,
      title,
      description,
      amount,
      type: txType,
      category,
      categorizationMethod: 'automatic',
      paymentMethod,
      selected: true,
    });
  });

  return {
    totalRows: rows.length,
    validCount,
    duplicateCount,
    invalidCount,
    rows: previewRows,
  };
}

export function previewRowsToTransactions(rows: CsvPreviewRow[]): Transaction[] {
  const now = new Date().toISOString();
  return rows
    .filter((r) => r.status === 'valid' && r.selected)
    .map((r) => ({
      id: generateId('csv'),
      title: r.title,
      amount: r.amount,
      date: r.date,
      type: r.type,
      category: r.category,
      paymentMethod: r.paymentMethod,
      description: r.description,
      source: 'CSV',
      categorizationMethod: r.categorizationMethod,
      createdAt: now,
    }));
}

function sanitizeCsvCell(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function transactionsToCsv(transactions: Transaction[]): string {
  const rows = transactions.map((tx) => ({
    Date: tx.date,
    Title: sanitizeCsvCell(tx.title),
    Type: tx.type,
    Category: tx.category,
    Amount: tx.amount,
    PaymentMethod: tx.paymentMethod,
    Description: sanitizeCsvCell(tx.description),
    Source: tx.source,
    CategorizationMethod: tx.categorizationMethod,
  }));
  return Papa.unparse(rows);
}
