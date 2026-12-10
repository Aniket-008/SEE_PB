import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Moon,
  PieChart,
  ShieldCheck,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const THEME_CACHE_KEY = 'spendsense_theme_pref';

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  title,
  subtitle,
  children,
}) => {
  const { isConfigured, configError } = useAuth();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const cached = localStorage.getItem(THEME_CACHE_KEY);
      if (cached === 'dark' || cached === 'light') return cached;
    } catch {
      // Ignore storage access errors
    }
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_CACHE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  return (
    <div className="ss-canvas-bg min-h-screen px-4 py-6 text-[#101D35] sm:px-6 lg:px-8 dark:text-[#F1F8F5]">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-[1040px] flex-col justify-between">
        {/* Top Bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#13A984] to-[#00866A] shadow-[0_4px_12px_rgba(19,169,132,0.35)]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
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
            <div>
              <span className="font-display block text-[17px] font-extrabold tracking-tight text-[#101D35] dark:text-white">
                SpendSense
              </span>
              <span className="block text-[10.5px] font-semibold tracking-wide text-[#00866A] dark:text-[#66E3C2]">
                Know Where Your Money Goes.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E1EDE6] bg-white text-[#23364A] shadow-[0_2px_8px_rgba(16,29,53,0.04)] transition-colors hover:bg-[#E8F8F1] dark:border-[#1C4238] dark:bg-[#0E2922] dark:text-[#D2E5DD] dark:hover:bg-[#16372F]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#FFC343]" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        {/* Main Card Container */}
        <main className="my-8 flex items-center justify-center">
          <div className="grid w-full overflow-hidden rounded-[26px] border border-[#DCEAE2] bg-white shadow-[0_20px_50px_-16px_rgba(0,63,53,0.16)] lg:grid-cols-[0.95fr_1.05fr] dark:border-[#1C4238] dark:bg-[#0E2922]">
            {/* Left Emerald Brand Panel */}
            <aside
              className="hidden flex-col justify-between p-8 text-white lg:flex"
              style={{
                background:
                  'linear-gradient(180deg, #003F35 0%, #06483D 52%, #0A5144 100%)',
              }}
            >
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#DDF5EB]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#66E3C2]" />
                  Secured by Supabase Auth
                </div>

                <h2 className="font-display mt-6 text-[28px] font-extrabold leading-tight tracking-tight text-white">
                  Smart personal finance, built for clarity.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#B9DCD0]">
                  Track UPI &amp; bank statements, auto-categorize daily expenses, and stay ahead of monthly budgets in one calm workspace.
                </p>

                <ul className="mt-7 space-y-3.5 text-xs font-medium text-[#DDF5EB]">
                  <li className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#13A984]/25 text-[#66E3C2]">
                      <TrendingUp className="h-3.5 w-3.5" />
                    </div>
                    <span>
                      Instant monthly spending trends, cashflow insights, and category comparisons.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#13A984]/25 text-[#66E3C2]">
                      <PieChart className="h-3.5 w-3.5" />
                    </div>
                    <span>
                      80% and 100% smart overspending alerts across all expense categories.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#13A984]/25 text-[#66E3C2]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </div>
                    <span>
                      CSV statement &amp; UPI SMS parsing with automatic duplicate detection.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#003F35]/60 p-4 text-xs text-[#A7CCC0]">
                <p className="font-bold text-white">Your account, isolated &amp; private</p>
                <p className="mt-1 leading-relaxed">
                  Each SpendSense account is protected with authenticated sessions and Row Level Security.
                </p>
              </div>
            </aside>

            {/* Right Auth Form Card */}
            <section className="flex flex-col justify-center p-6 sm:p-9 lg:p-10">
              <div className="mx-auto w-full max-w-[400px]">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#101D35] dark:text-white">
                  {title}
                </h1>
                <p className="mt-1.5 text-[13px] font-medium text-[#607080] dark:text-[#8EB0A3]">
                  {subtitle}
                </p>

                {!isConfigured && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FFE0B5] bg-[#FFF4E5] px-3.5 py-3 text-xs font-medium text-[#8B4D00] dark:border-[#5C4118] dark:bg-[#3A2810]/70 dark:text-[#FFD685]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFA32A]" />
                    <span>
                      {configError ||
                        'Supabase environment variables are not configured in .env.local.'}
                    </span>
                  </div>
                )}

                <div className="mt-6">{children}</div>
              </div>
            </section>
          </div>
        </main>

        <footer className="text-center text-[11px] font-medium text-[#607080] dark:text-[#8EB0A3]">
          SpendSense Personal Finance • Powered by Supabase Authentication
        </footer>
      </div>
    </div>
  );
};
