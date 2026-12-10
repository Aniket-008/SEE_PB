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
    const k = abs / 1000;
    return `${prefix}${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${prefix}${Math.round(abs)}`;
}

export function formatDateDisplay(isoDate: string): string {
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  return format(parsed, 'dd MMM yyyy');
}

export function formatDateTimeDisplay(isoDate: string, createdAt?: string): string {
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return isoDate;
  const datePart = format(parsed, 'dd MMM');
  if (createdAt) {
    const timeParsed = new Date(createdAt);
    if (!Number.isNaN(timeParsed.getTime())) {
      return `${datePart}, ${format(timeParsed, 'h:mm a')}`;
    }
  }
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
    color: '#FFA32A',
    bgColor: 'bg-[#FFF4E5]',
    textColor: 'text-[#B86300]',
    borderColor: 'border-[#FFE0B5]',
  },
  Shopping: {
    color: '#3195F2',
    bgColor: 'bg-[#EAF4FF]',
    textColor: 'text-[#1565B8]',
    borderColor: 'border-[#CBE3FD]',
  },
  Transportation: {
    color: '#8959D8',
    bgColor: 'bg-[#F3EEFF]',
    textColor: 'text-[#6236B2]',
    borderColor: 'border-[#DFD1FC]',
  },
  'Bills & Utilities': {
    color: '#35B89A',
    bgColor: 'bg-[#E8F8F1]',
    textColor: 'text-[#00866A]',
    borderColor: 'border-[#C8ECE0]',
  },
  Entertainment: {
    color: '#FFC343',
    bgColor: 'bg-[#FFF8E2]',
    textColor: 'text-[#9E6E00]',
    borderColor: 'border-[#FDE8AE]',
  },
  Others: {
    color: '#B6C1CA',
    bgColor: 'bg-[#F2F5F7]',
    textColor: 'text-[#4F6070]',
    borderColor: 'border-[#DCE3E8]',
  },
  Education: {
    color: '#3195F2',
    bgColor: 'bg-[#EAF4FF]',
    textColor: 'text-[#1565B8]',
    borderColor: 'border-[#CBE3FD]',
  },
  Healthcare: {
    color: '#F04450',
    bgColor: 'bg-[#FDECEF]',
    textColor: 'text-[#B92430]',
    borderColor: 'border-[#FACCD2]',
  },
  Travel: {
    color: '#13A984',
    bgColor: 'bg-[#E8F8F1]',
    textColor: 'text-[#00866A]',
    borderColor: 'border-[#C8ECE0]',
  },
  Groceries: {
    color: '#35B89A',
    bgColor: 'bg-[#E8F8F1]',
    textColor: 'text-[#079B78]',
    borderColor: 'border-[#C8ECE0]',
  },
  Uncategorized: {
    color: '#B6C1CA',
    bgColor: 'bg-[#F2F5F7]',
    textColor: 'text-[#607080]',
    borderColor: 'border-[#DCE3E8]',
  },
  'Salary & Stipend': {
    color: '#049B70',
    bgColor: 'bg-[#E8F8F1]',
    textColor: 'text-[#049B70]',
    borderColor: 'border-[#C8ECE0]',
  },
  'Freelance & Allowance': {
    color: '#079B78',
    bgColor: 'bg-[#DDF5EB]',
    textColor: 'text-[#00866A]',
    borderColor: 'border-[#C2EBDA]',
  },
  'Cashback & Refunds': {
    color: '#13A984',
    bgColor: 'bg-[#E8F8F1]',
    textColor: 'text-[#079B78]',
    borderColor: 'border-[#C8ECE0]',
  },
  'Other Income': {
    color: '#3195F2',
    bgColor: 'bg-[#EAF4FF]',
    textColor: 'text-[#1565B8]',
    borderColor: 'border-[#CBE3FD]',
  },
};
