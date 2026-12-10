import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Loader2, Sparkles, UserCheck, X } from 'lucide-react';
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
  const [submitting, setSubmitting] = useState(false);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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
    setSubmitting(true);

    if (editingTransaction) {
      const ok = await updateTransaction(editingTransaction.id, {
        title: trimmedTitle,
        amount: roundedAmount,
        date,
        type,
        category,
        paymentMethod,
        description: description.trim(),
        categorizationMethod,
      });
      setSubmitting(false);
      if (ok) {
        showToast(`Updated "${trimmedTitle}"`, 'success');
        onClose();
      }
    } else {
      const created = await addTransaction({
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
      setSubmitting(false);
      if (created) {
        showToast(
          `Saved ${type === 'income' ? 'income' : 'expense'} "${trimmedTitle}" under ${category}`,
          'success'
        );
        onClose();
      }
    }
  };

  const availableCategories: TransactionCategory[] =
    type === 'expense'
      ? [...EXPENSE_CATEGORIES, 'Uncategorized']
      : [...INCOME_CATEGORIES, 'Uncategorized'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#002822]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-[#DCEAE2] bg-white p-6 shadow-2xl dark:border-[#1C4238] dark:bg-[#0E2922]">
        <div className="flex items-center justify-between border-b border-[#EDF5F0] pb-4 dark:border-[#16372F]">
          <div>
            <h2
              id="tx-modal-title"
              className="font-display text-lg font-bold text-[#101D35] dark:text-white"
            >
              {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
            </h2>
            <p className="mt-0.5 text-xs text-[#607080] dark:text-[#8EB0A3]">
              Categories are automatically suggested using keyword rules.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-1.5 text-[#607080] transition-colors hover:bg-[#F3F8F5] hover:text-[#101D35] dark:text-[#8EB0A3] dark:hover:bg-[#16372F]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {/* Transaction Type */}
          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
              Transaction Type
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3F8F5] p-1 dark:bg-[#091E19]">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  type === 'expense'
                    ? 'bg-white text-[#F04450] shadow-xs dark:bg-[#123B31]'
                    : 'text-[#607080] hover:text-[#101D35] dark:text-[#8EB0A3]'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  type === 'income'
                    ? 'bg-white text-[#049B70] shadow-xs dark:bg-[#123B31]'
                    : 'text-[#607080] hover:text-[#101D35] dark:text-[#8EB0A3]'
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
              className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
            >
              Merchant / Title <span className="text-[#F04450]">*</span>
            </label>
            <input
              id="tx-title"
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g., Swiggy, Uber, Amazon, Salary Credit"
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none transition-colors focus:ring-2 dark:bg-[#091E19] dark:text-white ${
                errors.title
                  ? 'border-[#F04450] focus:border-[#F04450] focus:ring-[#FDECEF]'
                  : 'border-[#DCEAE2] focus:border-[#079B78] focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:focus:ring-[#123B31]'
              }`}
            />
            {errors.title && (
              <p className="mt-1 text-xs font-medium text-[#F04450]">{errors.title}</p>
            )}
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Amount (₹) <span className="text-[#F04450]">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-[#607080]">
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
                  className={`w-full rounded-xl border bg-white py-2.5 pr-3.5 pl-8 text-sm font-semibold tabular-nums text-[#101D35] outline-none transition-colors focus:ring-2 dark:bg-[#091E19] dark:text-white ${
                    errors.amount
                      ? 'border-[#F04450] focus:border-[#F04450] focus:ring-[#FDECEF]'
                      : 'border-[#DCEAE2] focus:border-[#079B78] focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:focus:ring-[#123B31]'
                  }`}
                />
              </div>
              {errors.amount && (
                <p className="mt-1 text-xs font-medium text-[#F04450]">{errors.amount}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Date <span className="text-[#F04450]">*</span>
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
                }}
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none transition-colors focus:ring-2 dark:bg-[#091E19] dark:text-white ${
                  errors.date
                    ? 'border-[#F04450] focus:border-[#F04450] focus:ring-[#FDECEF]'
                    : 'border-[#DCEAE2] focus:border-[#079B78] focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:focus:ring-[#123B31]'
                }`}
              />
              {errors.date && (
                <p className="mt-1 text-xs font-medium text-[#F04450]">{errors.date}</p>
              )}
            </div>
          </div>

          {/* Category & Payment Method */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="tx-category"
                  className="text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
                >
                  Category
                </label>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    categorizationMethod === 'automatic'
                      ? 'bg-[#E8F8F1] text-[#00866A] dark:bg-[#123B31] dark:text-[#66E3C2]'
                      : 'bg-[#F2F5F7] text-[#23364A] dark:bg-[#16372F] dark:text-[#D2E5DD]'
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
                className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none transition-colors focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#607080] dark:text-[#8EB0A3]">
                {matchedKeyword ? (
                  <span>
                    Matched rule: <strong className="text-[#101D35] dark:text-white">{matchedKeyword}</strong>
                  </span>
                ) : (
                  <span>No keyword match — pick manually if needed</span>
                )}
                {categorizationMethod === 'manual' && (
                  <button
                    type="button"
                    onClick={handleUseAutoSuggestion}
                    className="font-semibold text-[#00866A] hover:underline dark:text-[#13A984]"
                  >
                    Re-auto
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-payment-method"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Payment Method
              </label>
              <select
                id="tx-payment-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none transition-colors focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
              className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
            >
              Description <span className="font-normal text-[#607080]">(optional)</span>
            </label>
            <textarea
              id="tx-description"
              rows={2}
              value={description}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              placeholder="Add notes, UPI reference, or order details..."
              className="w-full resize-none rounded-xl border border-[#DCEAE2] bg-white px-3.5 py-2 text-sm text-[#101D35] outline-none transition-colors focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#EDF5F0] pt-4 dark:border-[#16372F]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-[#DCEAE2] bg-white px-4 py-2.5 text-sm font-semibold text-[#23364A] transition-colors hover:bg-[#F3F8F5] disabled:opacity-60 dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#D2E5DD]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.22)] transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting
                ? 'Saving...'
                : editingTransaction
                ? 'Save Changes'
                : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
