import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Sparkles, UserCheck, X } from 'lucide-react';
import {
  CategorizationMethod,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  PaymentMethod,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import { categorizeTransaction } from '../utils/categorizer';
import { useFinance } from '../context/FinanceContext';

interface TransactionModalProps {
  open: boolean;
  editingTransaction?: Transaction | null;
  onClose: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  editingTransaction = null,
  onClose,
}) => {
  const { addTransaction, updateTransaction, showToast } = useFinance();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [type, setType] = useState<TransactionType>('expense');
  const [category, setCategory] = useState<TransactionCategory>('Uncategorized');
  const [categorizationMethod, setCategorizationMethod] =
    useState<CategorizationMethod>('automatic');
  const [matchedKeyword, setMatchedKeyword] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editingTransaction) {
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setType(editingTransaction.type);
      setCategory(editingTransaction.category);
      setCategorizationMethod(editingTransaction.categorizationMethod);
      setPaymentMethod(editingTransaction.paymentMethod);
      setDescription(editingTransaction.description);
      const check = categorizeTransaction(
        editingTransaction.title,
        editingTransaction.description,
        editingTransaction.type
      );
      setMatchedKeyword(check.matchedKeyword);
    } else {
      setTitle('');
      setAmount('');
      setDate(format(new Date(), 'yyyy-MM-dd'));
      setType('expense');
      setCategory('Uncategorized');
      setCategorizationMethod('automatic');
      setMatchedKeyword(null);
      setPaymentMethod('UPI');
      setDescription('');
    }
  }, [open, editingTransaction]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const runAutoCategorize = (
    nextTitle: string,
    nextDesc: string,
    nextType: TransactionType,
    method: CategorizationMethod
  ) => {
    const result = categorizeTransaction(nextTitle, nextDesc, nextType);
    setMatchedKeyword(result.matchedKeyword);
    if (method === 'automatic') {
      setCategory(result.category);
    }
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
    runAutoCategorize(val, description, type, categorizationMethod);
  };

  const handleDescriptionChange = (val: string) => {
    setDescription(val);
    runAutoCategorize(title, val, type, categorizationMethod);
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const validOptions: readonly string[] =
      nextType === 'expense'
        ? [...EXPENSE_CATEGORIES, 'Uncategorized']
        : [...INCOME_CATEGORIES, 'Uncategorized'];
    const result = categorizeTransaction(title, description, nextType);
    setMatchedKeyword(result.matchedKeyword);
    if (categorizationMethod === 'automatic' || !validOptions.includes(category)) {
      setCategory(result.category);
      setCategorizationMethod('automatic');
    }
  };

  const handleCategoryChange = (nextCategory: TransactionCategory) => {
    setCategory(nextCategory);
    setCategorizationMethod('manual');
  };

  const handleUseAutoSuggestion = () => {
    const result = categorizeTransaction(title, description, type);
    setCategory(result.category);
    setMatchedKeyword(result.matchedKeyword);
    setCategorizationMethod('automatic');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      nextErrors.title = 'Please enter a merchant name or transaction title.';
    }

    const parsedAmount = parseFloat(amount);
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Amount must be greater than ₹0.';
    }

    if (!date) {
      nextErrors.date = 'Please select a transaction date.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const roundedAmount = Math.round(parsedAmount * 100) / 100;

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, {
        title: trimmedTitle,
        amount: roundedAmount,
        date,
        type,
        category,
        paymentMethod,
        description: description.trim(),
        categorizationMethod,
      });
      showToast(`Updated "${trimmedTitle}"`, 'success');
    } else {
      addTransaction({
        title: trimmedTitle,
        amount: roundedAmount,
        date,
        type,
        category,
        paymentMethod,
        description: description.trim(),
        source: 'manual',
        categorizationMethod,
      });
      showToast(
        `Saved ${type === 'income' ? 'income' : 'expense'} "${trimmedTitle}" under ${category}`,
        'success'
      );
    }

    onClose();
  };

  const availableCategories: TransactionCategory[] =
    type === 'expense'
      ? [...EXPENSE_CATEGORIES, 'Uncategorized']
      : [...INCOME_CATEGORIES, 'Uncategorized'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2
              id="tx-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Categories are automatically suggested using keyword rules.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {/* Transaction Type */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Transaction Type
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  type === 'expense'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  type === 'income'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          {/* Merchant / Title */}
          <div>
            <label
              htmlFor="tx-title"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Merchant / Title <span className="text-red-500">*</span>
            </label>
            <input
              id="tx-title"
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g., Swiggy, Uber, Amazon, Internship Stipend"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:ring-2 ${
                errors.title
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                  : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-100'
              }`}
            />
            {errors.title && (
              <p className="mt-1 text-xs font-medium text-red-600">{errors.title}</p>
            )}
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Amount (₹) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-slate-500">
                  ₹
                </span>
                <input
                  id="tx-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
                  }}
                  placeholder="0.00"
                  className={`w-full rounded-xl border py-2.5 pr-3.5 pl-8 text-sm font-medium tabular-nums text-slate-900 outline-none transition-colors focus:ring-2 ${
                    errors.amount
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-100'
                  }`}
                />
              </div>
              {errors.amount && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.amount}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Date <span className="text-red-500">*</span>
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
                }}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:ring-2 ${
                  errors.date
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-100'
                }`}
              />
              {errors.date && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.date}</p>
              )}
            </div>
          </div>

          {/* Category & Payment Method */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="tx-category"
                  className="text-sm font-medium text-slate-700"
                >
                  Category
                </label>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    categorizationMethod === 'automatic'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {categorizationMethod === 'automatic' ? (
                    <>
                      <Sparkles className="h-3 w-3" /> Auto
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-3 w-3" /> Manual
                    </>
                  )}
                </span>
              </div>
              <select
                id="tx-category"
                value={category}
                onChange={(e) =>
                  handleCategoryChange(e.target.value as TransactionCategory)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                {matchedKeyword ? (
                  <span>
                    Matched rule: <strong className="text-slate-700">{matchedKeyword}</strong>
                  </span>
                ) : (
                  <span>No keyword match — pick manually if needed</span>
                )}
                {categorizationMethod === 'manual' && (
                  <button
                    type="button"
                    onClick={handleUseAutoSuggestion}
                    className="font-medium text-emerald-600 hover:text-emerald-700"
                  >
                    Re-auto
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-payment-method"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Payment Method
              </label>
              <select
                id="tx-payment-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="tx-description"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description <span className="text-xs font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="tx-description"
              rows={2}
              value={description}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              placeholder="Add notes, UPI reference, or order details..."
              className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
            >
              {editingTransaction ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
