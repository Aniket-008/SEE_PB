import React from 'react';
import {
  CategorizationMethod,
  TransactionCategory,
  TransactionSource,
} from '../types/finance';
import { CATEGORY_META } from '../utils/formatters';

interface CategoryBadgeProps {
  category: TransactionCategory;
  categorizationMethod?: CategorizationMethod;
  source?: TransactionSource;
  showMethod?: boolean;
  showSource?: boolean;
}

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({
  category,
  categorizationMethod,
  source,
  showMethod = false,
  showSource = false,
}) => {
  const meta = CATEGORY_META[category] || CATEGORY_META.Other;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.bgColor} ${meta.textColor} ${meta.borderColor}`}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: meta.color }}
        />
        {category}
      </span>

      {showMethod && categorizationMethod && (
        <span
          title={
            categorizationMethod === 'automatic'
              ? 'Automatically categorized using keyword rules'
              : 'Manually categorized by user'
          }
          className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
            categorizationMethod === 'automatic'
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
          }`}
        >
          {categorizationMethod === 'automatic' ? 'Auto' : 'Manual'}
        </span>
      )}

      {showSource && source === 'demo' && (
        <span
          title="Sample demo transaction"
          className="inline-flex items-center rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-700 ring-1 ring-amber-200/80"
        >
          Demo
        </span>
      )}
    </div>
  );
};
