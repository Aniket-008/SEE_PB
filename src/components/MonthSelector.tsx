import React from 'react';
import { addMonths, format, parseISO, subMonths } from 'date-fns';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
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
    <div className="inline-flex h-9 items-center rounded-xl border border-[#DCEAE2] bg-white px-1 shadow-[0_1px_3px_rgba(16,29,53,0.04)] sm:h-10 dark:border-[#1C4238] dark:bg-[#0E2922]">
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous month"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#607080] transition-colors hover:bg-[#E8F8F1] hover:text-[#003F35] dark:text-[#8EB0A3] dark:hover:bg-[#16372F] dark:hover:text-white"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>

      <label className="relative flex cursor-pointer items-center gap-1.5 px-1.5 py-1 text-xs font-semibold text-[#101D35] sm:gap-2 sm:px-2.5 sm:text-[13px] dark:text-[#F1F8F5]">
        <Calendar className="h-3.5 w-3.5 text-[#00866A] dark:text-[#13A984]" />
        <span className="whitespace-nowrap">{formatMonthLabel(selectedMonth)}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#607080] dark:text-[#8EB0A3]" />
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
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#607080] transition-colors hover:bg-[#E8F8F1] hover:text-[#003F35] dark:text-[#8EB0A3] dark:hover:bg-[#16372F] dark:hover:text-white"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
