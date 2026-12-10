import React from 'react';
import { Loader2 } from 'lucide-react';

export const AuthLoadingScreen: React.FC<{ message?: string }> = ({
  message = 'Restoring your SpendSense session...',
}) => {
  return (
    <div className="ss-canvas-bg flex min-h-screen flex-col items-center justify-center px-4 text-[#101D35] dark:text-[#F1F8F5]">
      <div className="ss-card flex flex-col items-center rounded-[24px] px-8 py-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#13A984] to-[#00866A] shadow-[0_8px_20px_rgba(19,169,132,0.35)]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
            <path
              d="M5 18C5 10.8 10.6 5 18.5 5C18.5 12.8 12.8 18 5 18Z"
              fill="#FFFFFF"
              fillOpacity="0.95"
            />
            <path
              d="M5 18C8.8 14.2 12.2 11.4 16 9"
              stroke="#003F35"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <h1 className="font-display mt-4 text-lg font-extrabold tracking-tight text-[#101D35] dark:text-white">
          SpendSense
        </h1>
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#607080] dark:text-[#8EB0A3]">
          <Loader2 className="h-4 w-4 animate-spin text-[#00866A] dark:text-[#13A984]" />
          <span>{message}</span>
        </div>
      </div>
    </div>
  );
};
