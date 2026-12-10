export type DbCategoryType = 'expense' | 'income';
export type DbTransactionType = 'expense' | 'income';
export type DbTransactionSource = 'manual' | 'csv' | 'sms' | 'demo';
export type DbCategorizationMethod = 'automatic' | 'manual';
export type DbRuleMatchType = 'contains' | 'exact' | 'starts_with' | 'regex';

export interface DbProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  currency_code: string | null;
  monthly_budget: number | string | null;
}

export interface DbProfileUpdate {
  full_name?: string | null;
  avatar_url?: string | null;
  currency_code?: string;
  monthly_budget?: number;
}

export interface DbCategory {
  id: string;
  user_id: string | null;
  name: string;
  category_type: DbCategoryType;
  colour: string | null;
  icon: string | null;
  is_system: boolean;
}

export interface DbTransaction {
  id: string;
  user_id: string;
  merchant: string;
  amount: number | string;
  transaction_type: DbTransactionType;
  category_id: string | null;
  payment_method: string;
  transaction_date: string; // YYYY-MM-DD
  description: string | null;
  source: DbTransactionSource;
  categorization_method: DbCategorizationMethod;
  external_reference: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTransactionInsert {
  user_id: string;
  merchant: string;
  amount: number;
  transaction_type: DbTransactionType;
  category_id: string | null;
  payment_method: string;
  transaction_date: string;
  description: string | null;
  source: DbTransactionSource;
  categorization_method: DbCategorizationMethod;
  external_reference?: string | null;
}

export interface DbTransactionUpdate {
  merchant?: string;
  amount?: number;
  transaction_type?: DbTransactionType;
  category_id?: string | null;
  payment_method?: string;
  transaction_date?: string;
  description?: string | null;
  source?: DbTransactionSource;
  categorization_method?: DbCategorizationMethod;
  external_reference?: string | null;
}

export interface DbBudget {
  id: string;
  user_id: string;
  category_id: string | null;
  is_overall: boolean;
  monthly_limit: number | string;
  month_start: string; // YYYY-MM-01
}

export interface DbBudgetUpsert {
  id?: string;
  user_id: string;
  category_id: string | null;
  is_overall: boolean;
  monthly_limit: number;
  month_start: string; // YYYY-MM-01
}

export interface DbMerchantRule {
  id: string;
  user_id: string;
  keyword: string;
  category_id: string;
  match_type: DbRuleMatchType | string;
}

export interface DbImportBatch {
  id: string;
  user_id: string;
  source: 'csv' | 'sms';
  filename: string | null;
  rows_detected: number;
  rows_imported: number;
  rows_skipped: number;
  status: string;
  created_at: string;
}

export interface DbImportBatchInsert {
  user_id: string;
  source: 'csv' | 'sms';
  filename: string | null;
  rows_detected: number;
  rows_imported: number;
  rows_skipped: number;
  status: string;
}
