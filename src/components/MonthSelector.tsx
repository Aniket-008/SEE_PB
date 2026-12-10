import React from 'react';
import { addMonths, format, parseISO, subMonths } from 'date-fns';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonthLabel } from '../utils/formatters';

interface MonthSelectorProps {
  selectedMonth: string;
  onChange: (monthKey: string) => void;
}

export const MonthSelector: React.FC<MonthSelectorProps> = ({
  selectedMonth,
  onChange,
}) => {
  const handlePrev = () => {
    const d = parseISO(`${selectedMonth}-01`);
    onChange(format(subMonths(d, 1), 'yyyy-MM'));
  };

  const handleNext = () => {
    const d = parseISO(`${selectedMonth}-01`);
    onChange(format(addMonths(d, 1), 'yyyy-MM'));
  };

  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous month"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <label className="relative flex cursor-pointer items-center gap-2 px-3 py-1 text-sm font-semibold text-slate-800">
        <Calendar className="h-4 w-4 text-emerald-600" />
        <span>{formatMonthLabel(selectedMonth)}</span>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
          aria-label="Select month"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>

      <button
        type="button"
        onClick={handleNext}
        aria-label="Next month"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
};
