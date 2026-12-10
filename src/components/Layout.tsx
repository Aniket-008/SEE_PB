import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bell,
  ChevronDown,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Check,
  PieChart,
  Plus,
  Search,
  Settings,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { AppearanceTheme, PageId } from '../types/finance';
import { getSmartAlerts } from '../utils/analytics';
import { formatDateDisplay, formatINR } from '../utils/formatters';
import { CategoryIcon, getCategoryIconPalette } from './CategoryIcon';

interface LayoutProps {
  onOpenAddTransaction: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', shortLabel: 'Txns', icon: ArrowLeftRight },
  { id: 'import', label: 'Import Statements', shortLabel: 'Import', icon: FileUp },
  { id: 'budgets', label: 'Budgets', shortLabel: 'Budgets', icon: PieChart },
  { id: 'insights', label: 'Insights & Analytics', shortLabel: 'Insights', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const THEME_OPTIONS: Array<{ id: AppearanceTheme; label: string; color: string }> = [
  { id: 'light', label: 'Light Mode', color: '#079B78' },
  { id: 'dark', label: 'Dark Mode', color: '#13A984' },
  { id: 'ocean', label: 'Ocean Blue', color: '#2563EB' },
  { id: 'ruby', label: 'Ruby Red', color: '#B4233C' },
  { id: 'purple', label: 'Royal Purple', color: '#7046B8' },
  { id: 'amber', label: 'Warm Amber', color: '#A5660A' },
  { id: 'teal', label: 'Teal', color: '#0F766E' },
];

const SpendSenseLogo: React.FC = () => (
  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#13A984] to-[#00866A] shadow-[0_4px_12px_rgba(19,169,132,0.35)]">
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      aria-hidden="true"
    >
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
);

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Layout: React.FC<LayoutProps> = ({
  onOpenAddTransaction,
  children,
}) => {
  const {
    displayName: authDisplayName,
    email: authEmail,
    signOut,
  } = useAuth();
  const {
    transactions,
    budgets,
    selectedMonth,
    activePage,
    setActivePage,
    settings,
    setTheme,
    globalSearchQuery,
    setGlobalSearchQuery,
  } = useFinance();

  const resolvedDisplayName = authDisplayName || settings.displayName || 'User';
  const resolvedEmail = authEmail || settings.email;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  const themeContainerRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const alertsContainerRef = useRef<HTMLDivElement>(null);
  const profileContainerRef = useRef<HTMLDivElement>(null);

  const smartAlerts = useMemo(
    () =>
      getSmartAlerts(
        transactions,
        budgets,
        selectedMonth,
        settings.monthlyBudgetPreference
      ),
    [transactions, budgets, selectedMonth, settings.monthlyBudgetPreference]
  );

  const quickSearchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return transactions
      .filter(
        (tx) =>
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          tx.description.toLowerCase().includes(q) ||
          tx.paymentMethod.toLowerCase().includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [transactions, globalSearchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
      if (
        alertsContainerRef.current &&
        !alertsContainerRef.current.contains(e.target as Node)
      ) {
        setAlertsOpen(false);
      }
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        themeContainerRef.current &&
        !themeContainerRef.current.contains(e.target as Node)
      ) {
        setThemeMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchFocused(false);
        setAlertsOpen(false);
        setProfileMenuOpen(false);
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleNavClick = (id: PageId) => {
    setActivePage(id);
    setMobileMenuOpen(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && globalSearchQuery.trim()) {
      setSearchFocused(false);
      setActivePage('transactions');
    } else if (e.key === 'Escape') {
      setSearchFocused(false);
    }
  };

  const renderSidebarContent = (isDrawer = false) => (
    <div className="flex h-full flex-col justify-between px-3.5 py-5 text-white">
      <div>
        {/* Brand Logo */}
        <div className="flex items-center justify-between px-1.5">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <SpendSenseLogo />
            <div className="min-w-0">
              <span className="font-display block text-[17px] font-bold leading-tight tracking-tight text-white">
                SpendSense
              </span>
              <span className="mt-0.5 block truncate text-[10px] font-medium tracking-wide text-[#9AC2B5]">
                Know Where Your Money Goes.
              </span>
            </div>
          </button>
          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-[#9AC2B5] hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="mt-7 space-y-1.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] transition-all ${
                  isActive
                    ? 'bg-[#0E6455] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'font-medium text-white/85 hover:bg-white/7 hover:text-white'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1/2 left-0 h-5 w-[3.5px] -translate-y-1/2 rounded-r-full bg-white"
                  />
                )}
                <Icon
                  className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-[#8CB8AA] group-hover:text-white'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4">
        {/* Promotional Card */}
        <div className="rounded-2xl border border-white/10 bg-[#0A5144]/85 p-3.5 shadow-[0_8px_20px_rgba(0,0,0,0.16)]">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#13A984]/25 text-[#66E3C2]">
            <TrendingUp className="h-4 w-4" />
          </div>
          <p className="font-display mt-2.5 text-[14px] font-bold leading-snug text-white">
            Save More,
            <br />
            Live Better!
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#A7CCC0]">
            Track your spending
            <br />
            and reach your goals.
          </p>
          <button
            type="button"
            onClick={() => handleNavClick('budgets')}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#079B78] px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#13A984]"
          >
            <span>Set a Budget</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* User Profile Footer */}
        <div ref={profileContainerRef} className="relative">
          {profileMenuOpen && (
            <div className="absolute right-0 bottom-full left-0 mb-2 space-y-1 rounded-xl border border-white/15 bg-[#003F35] p-1.5 text-xs shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  handleNavClick('settings');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-white/90 hover:bg-white/10"
              >
                <Settings className="h-3.5 w-3.5 text-[#66E3C2]" />
                Edit Profile & Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  void signOut();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#FFB3B9] hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="flex w-full items-center gap-2.5 rounded-2xl border border-white/10 bg-[#06483D]/70 px-2.5 py-2 text-left transition-colors hover:bg-[#0A5144]"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#DDF5EB] to-[#35B89A] text-[11px] font-bold text-[#003F35]">
              {getInitials(resolvedDisplayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-white">
                {resolvedDisplayName}
              </p>
              <p className="truncate text-[10px] text-[#9BC2B5]">
                {resolvedEmail}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#9BC2B5]" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="ss-canvas-bg min-h-screen overflow-x-hidden text-[#101D35] dark:text-[#F1F8F5]">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        {/* Desktop Floating Dark Emerald Sidebar (~224px wide, 20px margin, 26px radius) */}
        <aside
          className="sticky top-5 m-5 mr-0 hidden h-[calc(100vh-40px)] w-[224px] shrink-0 overflow-y-auto rounded-[26px] shadow-[0_18px_40px_-14px_rgba(0,63,53,0.45)] lg:block"
          style={{
            background:
              'linear-gradient(180deg, #003F35 0%, #06483D 52%, #0A5144 100%)',
          }}
          aria-label="Sidebar"
        >
          {renderSidebarContent(false)}
        </aside>

        {/* Tablet/Mobile Slide-over Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#002822]/50 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside
              className="relative z-50 m-3 flex h-[calc(100vh-24px)] w-[240px] flex-col overflow-y-auto rounded-[26px] shadow-2xl"
              style={{
                background:
                  'linear-gradient(180deg, #003F35 0%, #06483D 52%, #0A5144 100%)',
              }}
            >
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden px-3.5 pt-4 pb-24 sm:px-6 lg:px-7 lg:pt-5 lg:pb-6">
          {/* Top Navigation Bar */}
          <header className="relative z-30 mb-4 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
              {/* Mobile/Tablet Hamburger */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DCEAE2] bg-white text-[#23364A] shadow-2xs transition-colors hover:bg-[#E8F8F1] sm:h-10 sm:w-10 lg:hidden dark:border-[#1C4238] dark:bg-[#0E2922] dark:text-[#D2E5DD]"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>

              {/* Global Search Input */}
              <div
                ref={searchContainerRef}
                className="relative min-w-0 flex-1 max-w-[460px]"
              >
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#607080] dark:text-[#8EB0A3]" />
                <input
                  type="text"
                  value={globalSearchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setGlobalSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search transactions... (e.g. Swiggy, Amazon)"
                  aria-label="Search transactions"
                  className="h-9 w-full min-w-0 rounded-full border border-[#E1EDE6] bg-white pr-8 pl-9 text-xs font-medium text-[#101D35] shadow-[0_2px_8px_rgba(16,29,53,0.03)] outline-none transition-all placeholder:text-[#7E8E9B] focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] sm:h-10 sm:text-[13px] dark:border-[#1C4238] dark:bg-[#0E2922] dark:text-[#F1F8F5] dark:placeholder:text-[#7FA396] dark:focus:ring-[#123B31]"
                />
                {globalSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setGlobalSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-[#607080] hover:bg-[#E8F8F1] hover:text-[#101D35]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}

                {/* Live Search Results Dropdown */}
                {searchFocused && globalSearchQuery.trim().length > 0 && (
                  <div className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-2xl border border-[#DCEAE2] bg-white shadow-xl dark:border-[#1C4238] dark:bg-[#0E2922]">
                    <div className="flex items-center justify-between border-b border-[#EDF5F0] px-4 py-2 text-[11px] font-semibold text-[#607080] dark:border-[#16372F] dark:text-[#8EB0A3]">
                      <span>
                        Matching transactions ({quickSearchResults.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          setActivePage('transactions');
                        }}
                        className="text-[#00866A] hover:underline dark:text-[#13A984]"
                      >
                        View all in Transactions →
                      </button>
                    </div>
                    {quickSearchResults.length === 0 ? (
                      <div className="px-4 py-5 text-center text-xs text-[#607080] dark:text-[#8EB0A3]">
                        No transactions matching &ldquo;{globalSearchQuery}&rdquo;
                      </div>
                    ) : (
                      <div className="divide-y divide-[#EDF5F0] dark:divide-[#16372F]">
                        {quickSearchResults.map((tx) => {
                          const palette = getCategoryIconPalette(tx.category);
                          const isIncome = tx.type === 'income';
                          return (
                            <button
                              key={tx.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                setActivePage('transactions');
                              }}
                              className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F3F8F5] dark:hover:bg-[#13332B]"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${palette.bg} ${palette.text}`}
                                >
                                  <CategoryIcon
                                    category={tx.category}
                                    type={tx.type}
                                    className="h-3.5 w-3.5"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-[#101D35] dark:text-white">
                                    {tx.title}
                                  </p>
                                  <p className="truncate text-[11px] text-[#607080] dark:text-[#8EB0A3]">
                                    {tx.category} • {formatDateDisplay(tx.date)}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`shrink-0 text-xs font-bold tabular-nums ${
                                  isIncome
                                    ? 'text-[#049B70]'
                                    : 'text-[#F04450]'
                                }`}
                              >
                                {isIncome ? '+' : '-'}
                                {formatINR(tx.amount)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Controls: Notification Bell + Theme Toggle (+ Mobile quick add) */}
            <div className="flex shrink-0 items-center gap-2">
              {activePage !== 'dashboard' && (
                <button
                  type="button"
                  onClick={onOpenAddTransaction}
                  className="hidden h-10 items-center gap-1.5 rounded-xl bg-[#00866A] px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#079B78] sm:inline-flex"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Transaction</span>
                </button>
              )}

              {/* Notification Bell */}
              <div ref={alertsContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAlertsOpen((v) => !v)}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E1EDE6] bg-white text-[#23364A] shadow-[0_2px_8px_rgba(16,29,53,0.03)] transition-colors hover:bg-[#E8F8F1] sm:h-10 sm:w-10 dark:border-[#1C4238] dark:bg-[#0E2922] dark:text-[#D2E5DD] dark:hover:bg-[#16372F]"
                >
                  <Bell className="h-[17px] w-[17px]" />
                  {smartAlerts.length > 0 && (
                    <span className="absolute top-2 right-2 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-[#F04450] ring-2 ring-white dark:ring-[#0E2922]" />
                  )}
                </button>

                {alertsOpen && (
                  <div className="absolute top-full right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-[#DCEAE2] bg-white shadow-xl dark:border-[#1C4238] dark:bg-[#0E2922]">
                    <div className="flex items-center justify-between border-b border-[#EDF5F0] px-4 py-3 dark:border-[#16372F]">
                      <span className="text-xs font-bold text-[#101D35] dark:text-white">
                        Budget & Spending Alerts ({smartAlerts.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAlertsOpen(false);
                          setActivePage('budgets');
                        }}
                        className="text-[11px] font-semibold text-[#00866A] hover:underline dark:text-[#13A984]"
                      >
                        Manage Budgets
                      </button>
                    </div>
                    <div className="max-h-72 divide-y divide-[#EDF5F0] overflow-y-auto dark:divide-[#16372F]">
                      {smartAlerts.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-[#607080] dark:text-[#8EB0A3]">
                          All budgets are within safe limits this month.
                        </div>
                      ) : (
                        smartAlerts.map((alert) => (
                          <div key={alert.id} className="flex items-start gap-2.5 px-4 py-3">
                            {alert.severity === 'danger' ? (
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F04450]" />
                            ) : (
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFA32A]" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#101D35] dark:text-white">
                                {alert.title}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-[#607080] dark:text-[#8EB0A3]">
                                {alert.message}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Global appearance selector */}
              <div ref={themeContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen((open) => !open)}
                  aria-label="Choose appearance theme"
                  aria-haspopup="menu"
                  aria-expanded={themeMenuOpen}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-[#E1EDE6] bg-white px-3 text-[#23364A] shadow-[0_2px_8px_rgba(16,29,53,0.03)] transition-colors hover:bg-[#E8F8F1] sm:h-10 dark:border-[#1C4238] dark:bg-[#0E2922] dark:text-[#D2E5DD] dark:hover:bg-[#16372F]"
                >
                  <Palette className="h-[17px] w-[17px]" />
                  <span className="hidden text-xs font-semibold sm:inline">Theme</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${themeMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {themeMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Appearance themes"
                    className="absolute top-full right-0 z-[80] mt-2 w-60 overflow-hidden rounded-2xl border border-[#DCEAE2] bg-white p-2 shadow-2xl dark:border-[#1C4238] dark:bg-[#0E2922]"
                  >
                    <p className="px-2.5 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#607080] dark:text-[#8EB0A3]">
                      Choose appearance
                    </p>
                    {THEME_OPTIONS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={settings.theme === option.id}
                        onClick={() => {
                          setTheme(option.id);
                          setThemeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:bg-[#E8F8F1] dark:hover:bg-[#16372F] ${settings.theme === option.id ? 'bg-[#E8F8F1] text-[#003F35] dark:bg-[#16372F] dark:text-white' : 'text-[#23364A] dark:text-[#D2E5DD]'}`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white shadow-sm dark:ring-[#0E2922]"
                          style={{ backgroundColor: option.color }}
                        />
                        <span className="flex-1">{option.label}</span>
                        {settings.theme === option.id && (
                          <Check className="h-4 w-4 text-[#00866A] dark:text-[#13A984]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Page Content */}
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-6 border-t border-[#DCEAE2] bg-white/95 backdrop-blur-md lg:hidden dark:border-[#1C4238] dark:bg-[#06483D]/95"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
                isActive
                  ? 'text-[#00866A] dark:text-[#66E3C2]'
                  : 'text-[#607080] dark:text-[#A7CCC0]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
