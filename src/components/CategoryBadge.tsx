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
  const meta = CATEGORY_META[category] || CATEGORY_META.Others;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.bgColor} ${meta.textColor} ${meta.borderColor}`}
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
          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            categorizationMethod === 'automatic'
              ? 'bg-[#E8F8F1] text-[#00866A] ring-1 ring-[#C2EBDA] dark:bg-[#123B31] dark:text-[#66E3C2] dark:ring-[#1E5446]'
              : 'bg-[#F2F5F7] text-[#607080] ring-1 ring-[#DCE3E8] dark:bg-[#16372F] dark:text-[#A7CCC0] dark:ring-[#1C4238]'
          }`}
        >
          {categorizationMethod === 'automatic' ? 'Auto' : 'Manual'}
        </span>
      )}

      {showSource && source === 'demo' && (
        <span
          title="Sample demo transaction"
          className="inline-flex items-center rounded-md bg-[#FFF7DC] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#9E6E00] ring-1 ring-[#FDE8AE]"
        >
          Demo
        </span>
      )}
    </div>
  );
};
