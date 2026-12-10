import {
  CategorizationMethod,
  PaymentMethod,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import { categorizeTransaction } from './categorizer';
import { parseFlexibleAmount, parseFlexibleDate } from './dateAndAmount';
import { generateId } from './formatters';

export interface ParsedSmsDraft {
  id: string;
  rawText: string;
  status: 'ready' | 'needs_review' | 'unrecognized';
  amount: number | null;
  type: TransactionType | null;
  merchant: string;
  date: string | null;
  paymentMethod: PaymentMethod | '';
  category: TransactionCategory;
  categorizationMethod: CategorizationMethod;
  issues: string[];
  selected: boolean;
}

const AMOUNT_PATTERNS = [
  /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  /(?:debited|credited|paid|spent|sent|received|withdrawn|payment)\s+(?:by|of|with|for)?\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|₹)/i,
];

const DATE_EXTRACT_PATTERNS = [
  /\b(\d{4}-\d{2}-\d{2})\b/,
  /\b(\d{1,2}[-/.](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-/.]\d{2,4})\b/i,
  /\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{2,4})\b/i,
  /\b(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\b/,
];

function extractAmount(text: string): number | null {
  for (const pattern of AMOUNT_PATTERNS) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const parsed = parseFlexibleAmount(match[1]);
      if (parsed && parsed > 0) return parsed;
    }
  }
  return null;
}

function extractDate(text: string): string | null {
  for (const pattern of DATE_EXTRACT_PATTERNS) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const parsed = parseFlexibleDate(match[1]);
      if (parsed) return parsed;
    }
  }
  return null;
}

function extractType(text: string): TransactionType | null {
  const hasDebit =
    /\b(debited|spent|paid|sent|withdrawn|purchase|debited by|payment to|payment of|txn of|deducted)\b/i.test(
      text
    );
  const hasCredit =
    /\b(credited|received|deposited|refunded|cashback|salary credited|reversed)\b/i.test(text);

  if (hasCredit && !hasDebit) return 'income';
  if (hasDebit && !hasCredit) return 'expense';
  if (hasCredit && hasDebit) {
    // Prefer whichever appears earlier as the primary verb
    const creditIdx = text.search(/\b(credited|received|deposited|refunded)\b/i);
    const debitIdx = text.search(/\b(debited|spent|paid|sent|withdrawn)\b/i);
    return creditIdx < debitIdx ? 'income' : 'expense';
  }
  // UPI payment without explicit verb defaults to expense only if "to <merchant>" exists
  if (/\bupi\b/i.test(text) && /\bto\s+[a-z0-9]/i.test(text)) {
    return 'expense';
  }
  return null;
}

function extractPaymentMethod(text: string): PaymentMethod | '' {
  if (/\bupi\b|vpa|gpay|google pay|phonepe|paytm|bhim|@[a-z]{2,}/i.test(text)) {
    return 'UPI';
  }
  if (/credit\s*card|\bcc\b/i.test(text)) {
    return 'Credit Card';
  }
  if (/debit\s*card|\bdc\b|\bpos\b|atm\s*card/i.test(text)) {
    return 'Debit Card';
  }
  if (/neft|imps|rtgs|net\s*banking|netbanking/i.test(text)) {
    return 'Net Banking';
  }
  if (/atm\s*withdrawal|\bcash\b/i.test(text)) {
    return 'Cash';
  }
  return '';
}

function cleanMerchantCandidate(raw: string): string {
  let cleaned = raw
    .replace(/\b(?:on|at|via|ref|utr|txn|upi|successful|success|completed|available|bal|balance|info|vpa)\b.*$/i, '')
    .replace(/[.,;:!?]+$/, '')
    .trim();

  // Strip UPI VPA domain e.g. swiggy@icici -> swiggy
  if (cleaned.includes('@')) {
    cleaned = cleaned.split('@')[0].replace(/[._-]+/g, ' ').trim();
  }

  // Reject generic noise words if nothing real left
  if (!cleaned || /^(your|a\/c|account|bank|card|upi|payment|rs|inr)$/i.test(cleaned)) {
    return '';
  }

  // Normalize single lowercase word or ALL CAPS merchant name
  if (cleaned === cleaned.toLowerCase() || cleaned === cleaned.toUpperCase()) {
    return cleaned
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  return cleaned;
}

function extractMerchant(text: string, type: TransactionType | null): string {
  const patterns: RegExp[] = [
    // "... at Amazon on 10-Dec-2026" or "... at Swiggy."
    /\bat\s+([A-Za-z0-9&._@ -]{2,40}?)(?=\s+(?:on|for|via|ref|utr|using|dated)\b|[.,;!?]|$)/i,
    // "... to VPA swiggy@okaxis" or "... to Zomato."
    /\bto\s+(?:vpa\s+)?([A-Za-z0-9&._@ -]{2,40}?)(?=\s+(?:on|for|via|ref|utr|using|successful|completed|dated)\b|[.,;!?]|$)/i,
    // "... towards Salary." or "... towards Electricity Bill"
    /\btowards\s+([A-Za-z0-9&._@ -]{2,40}?)(?=\s+(?:on|for|via|ref|utr|dated)\b|[.,;!?]|$)/i,
    // "... from Employer Name" (for income)
    /\bfrom\s+([A-Za-z0-9&._@ -]{2,40}?)(?=\s+(?:on|for|via|ref|utr|dated)\b|[.,;!?]|$)/i,
    // "... for UPI payment to Zomato" -> second capture or "... for Swiggy order"
    /\bfor\s+(?!upi\b|rs\b|inr\b|a\/c\b)([A-Za-z0-9&._@ -]{2,40}?)(?=\s+(?:on|via|ref|utr|dated)\b|[.,;!?]|$)/i,
  ];

  // If "for UPI payment to <Merchant>" is present, prioritize "to <Merchant>" first
  if (/\bpayment\s+to\s+/i.test(text)) {
    const payTo = text.match(
      /\bpayment\s+to\s+([A-Za-z0-9&._@ -]{2,40}?)(?=\s+(?:on|for|via|ref|utr|successful|completed|dated)\b|[.,;!?]|$)/i
    );
    if (payTo && payTo[1]) {
      const cleaned = cleanMerchantCandidate(payTo[1]);
      if (cleaned) return cleaned;
    }
  }

  for (const pattern of patterns) {
    // Skip "from <bank A/c>" when expense
    if (pattern.source.startsWith('\\bfrom') && type !== 'income') continue;
    const match = text.match(pattern);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (/^(?:a\/c|account|your|hdfc|sbi|icici|axis|kotak)\b/i.test(candidate)) {
        continue;
      }
      const cleaned = cleanMerchantCandidate(candidate);
      if (cleaned) return cleaned;
    }
  }

  return '';
}

export function parseSingleSms(rawLine: string): ParsedSmsDraft {
  const rawText = rawLine.trim();
  const amount = extractAmount(rawText);
  const type = extractType(rawText);
  const date = extractDate(rawText);
  const paymentMethod = extractPaymentMethod(rawText);
  const merchant = extractMerchant(rawText, type);

  const issues: string[] = [];

  if (!amount) {
    issues.push('Amount could not be detected.');
  }
  if (!type) {
    issues.push('Transaction type (Income/Expense) could not be determined.');
  }
  if (!merchant) {
    issues.push('Merchant / title not found in SMS — please enter manually.');
  }
  if (!date) {
    issues.push('Date not found in SMS — please select transaction date.');
  }
  if (!paymentMethod) {
    issues.push('Payment method not mentioned — please confirm.');
  }

  // If neither amount nor transaction type nor merchant was detected, treat as unrecognized
  if (!amount && !type && !merchant) {
    return {
      id: generateId('sms'),
      rawText,
      status: 'unrecognized',
      amount: null,
      type: null,
      merchant: '',
      date,
      paymentMethod: '',
      category: 'Uncategorized',
      categorizationMethod: 'automatic',
      issues: ['Message does not resemble a recognizable bank or UPI transaction alert.'],
      selected: false,
    };
  }

  const effectiveType: TransactionType = type || 'expense';
  const catResult = merchant
    ? categorizeTransaction(merchant, rawText, effectiveType)
    : { category: 'Uncategorized' as TransactionCategory };

  const status: ParsedSmsDraft['status'] =
    amount && type && merchant && date && paymentMethod ? 'ready' : 'needs_review';

  return {
    id: generateId('sms'),
    rawText,
    status,
    amount,
    type,
    merchant,
    date,
    paymentMethod,
    category: catResult.category,
    categorizationMethod: 'automatic',
    issues,
    selected: Boolean(amount),
  };
}

export function parseMultipleSms(inputText: string): ParsedSmsDraft[] {
  const lines = inputText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines.map(parseSingleSms);
}
