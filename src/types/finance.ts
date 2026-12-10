export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Shopping',
  'Transportation',
  'Bills & Utilities',
  'Entertainment',
  'Others',
  'Education',
  'Healthcare',
  'Travel',
  'Groceries',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const INCOME_CATEGORIES = [
  'Salary & Stipend',
  'Freelance & Allowance',
  'Cashback & Refunds',
  'Other Income',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

export type TransactionCategory = ExpenseCategory | IncomeCategory | 'Uncategorized';

export const PAYMENT_METHODS = [
  'UPI',
  'Debit Card',
  'Credit Card',
  'Net Banking',
  'Cash',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type TransactionType = 'income' | 'expense';
export type TransactionSource = 'manual' | 'CSV' | 'SMS' | 'demo';
export type CategorizationMethod = 'automatic' | 'manual';

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  description: string;
  source: TransactionSource;
  categorizationMethod: CategorizationMethod;
  createdAt: string;
}

export interface Budget {
  id: string;
  category: ExpenseCategory | 'Overall';
  monthlyLimit: number;
  month: string; // YYYY-MM
}

export type AppearanceTheme = 'light' | 'dark' | 'ocean' | 'ruby' | 'purple' | 'amber' | 'teal';

export interface UserSettings {
  displayName: string;
  email: string;
  currency: 'INR';
  monthlyBudgetPreference: number;
  theme: AppearanceTheme;
}

export type PageId =
  | 'dashboard'
  | 'transactions'
  | 'import'
  | 'budgets'
  | 'insights'
  | 'settings';

export interface CategoryMeta {
  color: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
}
