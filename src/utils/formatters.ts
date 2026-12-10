import { format, parseISO, isValid } from 'date-fns';
import { CategoryMeta, TransactionCategory } from '../types/finance';

export function formatINR(amount: number, showDecimals = false): string {
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : absVal % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(absVal);

  return amount < 0 ? `-${formatted}` : formatted;
}

export function formatIndianNumber(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactINR(amount: number): string {
  const abs = Math.abs(amount);
  const prefix = amount < 0 ? '-₹' : '₹';
  if (abs >= 10000000) {
    return `${prefix}${(abs / 10000000).toFixed(1)}Cr`;
  }
  if (abs >= 100000) {
    return `${prefix}${(abs / 100000).toFixed(1)}L`;
  }
  if (abs >= 1000) {
    return `${prefix}${(abs / 1000).toFixed(1)}K`;
  }
  return `${prefix}${Math.round(abs)}`;
}

export function formatDateDisplay(isoDate: string): string {
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  return format(parsed, 'dd MMM yyyy');
}

export function getMonthKey(date: Date | string): string {
  if (typeof date === 'string') {
    if (/^\d{4}-\d{2}/.test(date)) {
      return date.slice(0, 7);
    }
    const parsed = parseISO(date);
    return isValid(parsed) ? format(parsed, 'yyyy-MM') : format(new Date(), 'yyyy-MM');
  }
  return format(date, 'yyyy-MM');
}

export function formatMonthLabel(monthKey: string, short = false): string {
  const parsed = parseISO(`${monthKey}-01`);
  if (!isValid(parsed)) return monthKey;
  return format(parsed, short ? 'MMM yyyy' : 'MMMM yyyy');
}

export function generateId(prefix = 'tx'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const CATEGORY_META: Record<TransactionCategory, CategoryMeta> = {
  'Food & Dining': {
    color: '#10b981', // emerald-500
    bgColor: 'bg-emerald-50',
    textColor: 'text-emerald-700',
    borderColor: 'border-emerald-200',
  },
  Transportation: {
    color: '#0ea5e9', // sky-500
    bgColor: 'bg-sky-50',
    textColor: 'text-sky-700',
    borderColor: 'border-sky-200',
  },
  Shopping: {
    color: '#8b5cf6', // violet-500
    bgColor: 'bg-violet-50',
    textColor: 'text-violet-700',
    borderColor: 'border-violet-200',
  },
  Entertainment: {
    color: '#f59e0b', // amber-500
    bgColor: 'bg-amber-50',
    textColor: 'text-amber-700',
    borderColor: 'border-amber-200',
  },
  'Bills & Utilities': {
    color: '#ef4444', // red-500
    bgColor: 'bg-red-50',
    textColor: 'text-red-700',
    borderColor: 'border-red-200',
  },
  Education: {
    color: '#3b82f6', // blue-500
    bgColor: 'bg-blue-50',
    textColor: 'text-blue-700',
    borderColor: 'border-blue-200',
  },
  Healthcare: {
    color: '#ec4899', // pink-500
    bgColor: 'bg-pink-50',
    textColor: 'text-pink-700',
    borderColor: 'border-pink-200',
  },
  Travel: {
    color: '#14b8a6', // teal-500
    bgColor: 'bg-teal-50',
    textColor: 'text-teal-700',
    borderColor: 'border-teal-200',
  },
  Groceries: {
    color: '#84cc16', // lime-500
    bgColor: 'bg-lime-50',
    textColor: 'text-lime-700',
    borderColor: 'border-lime-200',
  },
  Other: {
    color: '#64748b', // slate-500
    bgColor: 'bg-slate-100',
    textColor: 'text-slate-700',
    borderColor: 'border-slate-200',
  },
  Uncategorized: {
    color: '#94a3b8', // slate-400
    bgColor: 'bg-slate-100',
    textColor: 'text-slate-600',
    borderColor: 'border-slate-300',
  },
  'Salary & Stipend': {
    color: '#059669',
    bgColor: 'bg-emerald-50',
    textColor: 'text-emerald-700',
    borderColor: 'border-emerald-200',
  },
  'Freelance & Allowance': {
    color: '#0d9488',
    bgColor: 'bg-teal-50',
    textColor: 'text-teal-700',
    borderColor: 'border-teal-200',
  },
  'Cashback & Refunds': {
    color: '#16a34a',
    bgColor: 'bg-green-50',
    textColor: 'text-green-700',
    borderColor: 'border-green-200',
  },
  'Other Income': {
    color: '#0284c7',
    bgColor: 'bg-sky-50',
    textColor: 'text-sky-700',
    borderColor: 'border-sky-200',
  },
};
