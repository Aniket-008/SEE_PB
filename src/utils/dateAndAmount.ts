import { format, isValid, parse } from 'date-fns';
import { Transaction, TransactionType } from '../types/finance';

const DATE_FORMATS = [
  'yyyy-MM-dd',
  'dd-MM-yyyy',
  'dd/MM/yyyy',
  'dd.MM.yyyy',
  'dd-MMM-yyyy',
  'dd MMM yyyy',
  'dd-MMM-yy',
  'dd/MMM/yyyy',
  'dd-MM-yy',
  'dd/MM/yy',
  'yyyy/MM/dd',
  'MMM dd, yyyy',
  'MMMM dd, yyyy',
];

export function parseFlexibleDate(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Exact ISO date prefix
  const isoPrefix = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (isoPrefix) {
    const parsed = parse(isoPrefix[0].slice(0, 10), 'yyyy-MM-dd', new Date());
    if (isValid(parsed)) return format(parsed, 'yyyy-MM-dd');
  }

  for (const fmt of DATE_FORMATS) {
    const parsed = parse(cleaned, fmt, new Date());
    if (isValid(parsed)) {
      const year = parsed.getFullYear();
      if (year >= 2000 && year <= 2100) {
        return format(parsed, 'yyyy-MM-dd');
      }
    }
  }

  // Fallback for MM/DD/YYYY only when month <= 12 and day > 12
  const slashMatch = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    if (first <= 12 && second > 12 && second <= 31 && year >= 2000 && year <= 2100) {
      const parsed = parse(cleaned, 'MM/dd/yyyy', new Date());
      if (isValid(parsed)) return format(parsed, 'yyyy-MM-dd');
    }
  }

  return null;
}

export function parseFlexibleAmount(raw: string | number | undefined | null): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : null;
  }

  const str = raw.trim();
  if (!str) return null;

  // Strip currency markers, commas, Dr/Cr tags, parentheses
  const cleaned = str
    .replace(/(?:rs\.?|inr|₹)/gi, '')
    .replace(/\b(?:cr|dr|credit|debit)\b/gi, '')
    .replace(/,/g, '')
    .replace(/[()]/g, '')
    .trim();

  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) {
    return null;
  }

  const num = Math.abs(parseFloat(cleaned));
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100) / 100;
}

export function buildDuplicateKey(tx: {
  date: string;
  amount: number;
  title?: string;
  description?: string;
  type: TransactionType;
}): string {
  const normText = (tx.description || tx.title || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const normTitle = (tx.title || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const label = normText || normTitle;
  return `${tx.date}|${tx.amount.toFixed(2)}|${tx.type}|${label}`;
}

export function getDuplicateKeyVariants(tx: {
  date: string;
  amount: number;
  title?: string;
  description?: string;
  type: TransactionType;
}): string[] {
  const keys = new Set<string>();
  const normDesc = (tx.description || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const normTitle = (tx.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (normDesc) {
    keys.add(`${tx.date}|${tx.amount.toFixed(2)}|${tx.type}|${normDesc}`);
  }
  if (normTitle) {
    keys.add(`${tx.date}|${tx.amount.toFixed(2)}|${tx.type}|${normTitle}`);
  }
  return Array.from(keys);
}

export function isDuplicateTransaction(
  candidate: {
    date: string;
    amount: number;
    title?: string;
    description?: string;
    type: TransactionType;
  },
  existingTransactions: Transaction[]
): boolean {
  const candidateKeys = getDuplicateKeyVariants(candidate);
  if (candidateKeys.length === 0) return false;

  const existingKeys = new Set<string>();
  for (const tx of existingTransactions) {
    for (const key of getDuplicateKeyVariants(tx)) {
      existingKeys.add(key);
    }
  }

  return candidateKeys.some((k) => existingKeys.has(k));
}
