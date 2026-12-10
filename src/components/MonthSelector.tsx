import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addMonths, format, parseISO, subMonths } from 'date-fns';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatMonthLabel } from '../utils/formatters';

interface MonthSelectorProps {
  selectedMonth: string;
  onChange: (monthKey: string) => void;
}

interface PopupPosition {
  top: number;
  left: number;
  width: number;
}

const MONTHS = Array.from({ length: 12 }, (_, month) =>
  format(new Date(2024, month, 1), 'MMM')
);

export const MonthSelector: React.FC<MonthSelectorProps> = ({
  selectedMonth,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() =>
    parseISO(`${selectedMonth}-01`).getFullYear()
  );
  const [position, setPosition] = useState<PopupPosition>({
    top: 8,
    left: 8,
    width: 280,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const selectedDate = parseISO(`${selectedMonth}-01`);
  const selectedYear = selectedDate.getFullYear();
  const selectedMonthIndex = selectedDate.getMonth();

  const updatePopupPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const width = Math.min(280, window.innerWidth - 16);
    const height = 300;
    const left = Math.min(
      Math.max(8, rect.right - width),
      Math.max(8, window.innerWidth - width - 8)
    );
    const below = rect.bottom + height + 8 <= window.innerHeight;
    const top = below ? rect.bottom + 8 : Math.max(8, rect.top - height - 8);

    setPosition({ top, left, width });
  }, []);

  useEffect(() => {
    if (!open) return;

    updatePopupPosition();
    const handleOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointer);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePopupPosition);
    window.addEventListener('scroll', updatePopupPosition, true);

    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePopupPosition);
      window.removeEventListener('scroll', updatePopupPosition, true);
    };
  }, [open, updatePopupPosition]);

  const selectMonth = (monthIndex: number, year = viewYear) => {
    onChange(format(new Date(year, monthIndex, 1), 'yyyy-MM'));
    setOpen(false);
  };

  const handleToggle = () => {
    if (!open) {
      setViewYear(selectedYear);
      updatePopupPosition();
    }
    setOpen((current) => !current);
  };

  const handlePrev = () => {
    onChange(format(subMonths(selectedDate, 1), 'yyyy-MM'));
  };

  const handleNext = () => {
    onChange(format(addMonths(selectedDate, 1), 'yyyy-MM'));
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

      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-label={`Select month, currently ${formatMonthLabel(selectedMonth)}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="spendsense-month-picker"
        className="flex h-full min-w-0 items-center gap-1.5 px-1.5 text-xs font-semibold text-[#101D35] outline-none transition-colors hover:text-[#00866A] focus-visible:ring-2 focus-visible:ring-[#079B78] sm:gap-2 sm:px-2.5 sm:text-[13px] dark:text-[#F1F8F5]"
      >
        <Calendar className="h-3.5 w-3.5 shrink-0 text-[#00866A] dark:text-[#13A984]" />
        <span className="whitespace-nowrap">{formatMonthLabel(selectedMonth)}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[#607080] transition-transform dark:text-[#8EB0A3] ${open ? 'rotate-180' : ''}`} />
      </button>

      <button
        type="button"
        onClick={handleNext}
        aria-label="Next month"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#607080] transition-colors hover:bg-[#E8F8F1] hover:text-[#003F35] dark:text-[#8EB0A3] dark:hover:bg-[#16372F] dark:hover:text-white"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>

      {open && typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popupRef}
            id="spendsense-month-picker"
            role="dialog"
            aria-label="Choose month and year"
            style={{
              position: 'fixed',
              top: position.top,
              left: position.left,
              width: position.width,
              zIndex: 1000,
            }}
            className="overflow-hidden rounded-2xl border border-[#DCEAE2] bg-white p-3 shadow-2xl dark:border-[#1C4238] dark:bg-[#0E2922]"
          >
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewYear((year) => year - 1)}
                aria-label="Previous year"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#607080] transition-colors hover:bg-[#E8F8F1] hover:text-[#00866A] dark:text-[#8EB0A3] dark:hover:bg-[#16372F]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-extrabold text-[#101D35] dark:text-white">
                {viewYear}
              </span>
              <button
                type="button"
                onClick={() => setViewYear((year) => year + 1)}
                aria-label="Next year"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#607080] transition-colors hover:bg-[#E8F8F1] hover:text-[#00866A] dark:text-[#8EB0A3] dark:hover:bg-[#16372F]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {MONTHS.map((month, monthIndex) => {
                const isSelected =
                  viewYear === selectedYear && monthIndex === selectedMonthIndex;
                return (
                  <button
                    key={month}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectMonth(monthIndex)}
                    className={`rounded-xl px-2 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#079B78] ${
                      isSelected
                        ? 'bg-[#00866A] text-white shadow-sm'
                        : 'text-[#23364A] hover:bg-[#E8F8F1] dark:text-[#D2E5DD] dark:hover:bg-[#16372F]'
                    }`}
                  >
                    {month}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex justify-end border-t border-[#EDF5F0] pt-3 dark:border-[#16372F]">
              <button
                type="button"
                onClick={() => {
                  const today = new Date();
                  selectMonth(today.getMonth(), today.getFullYear());
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#00866A] transition-colors hover:bg-[#E8F8F1] dark:text-[#13A984] dark:hover:bg-[#16372F]"
              >
                This month
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
