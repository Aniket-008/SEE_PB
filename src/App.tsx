import React, { useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { AuthLoadingScreen } from './components/AuthLoadingScreen';
import { Layout } from './components/Layout';
import { MigrationModal } from './components/MigrationModal';
import { ToastContainer } from './components/ToastContainer';
import { TransactionModal } from './components/TransactionModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { BudgetsPage } from './pages/BudgetsPage';
import { DashboardPage } from './pages/DashboardPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ImportTransactionsPage } from './pages/ImportTransactionsPage';
import { InsightsPage } from './pages/InsightsPage';
import { AuthPageView, LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SettingsPage } from './pages/SettingsPage';
import { SignupPage } from './pages/SignupPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { Transaction } from './types/finance';

const AppShell: React.FC = () => {
  const { activePage, loading, dataError, refreshData } = useFinance();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const openAddModal = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  const closeTxModal = () => {
    setTxModalOpen(false);
    setEditingTx(null);
  };

  return (
    <>
      <Layout onOpenAddTransaction={openAddModal}>
        {loading ? (
          <div className="ss-card flex min-h-[360px] flex-col items-center justify-center rounded-[20px] p-8 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#00866A] dark:text-[#13A984]" />
            <p className="font-display mt-3 text-sm font-bold text-[#101D35] dark:text-white">
              Loading your financial data...
            </p>
            <p className="mt-1 text-xs text-[#607080] dark:text-[#8EB0A3]">
              Syncing transactions, budgets, and categories from Supabase.
            </p>
          </div>
        ) : dataError ? (
          <div className="ss-card flex min-h-[300px] flex-col items-center justify-center rounded-[20px] p-8 text-center">
            <p className="font-display text-base font-bold text-[#101D35] dark:text-white">
              Could not load your financial records
            </p>
            <p className="mt-1 max-w-md text-xs text-[#F04450]">{dataError}</p>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#079B78]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Sync
            </button>
          </div>
        ) : (
          <>
            {activePage === 'dashboard' && (
              <DashboardPage onOpenAddTransaction={openAddModal} />
            )}
            {activePage === 'transactions' && (
              <TransactionsPage
                onOpenAddTransaction={openAddModal}
                onEditTransaction={openEditModal}
              />
            )}
            {activePage === 'import' && <ImportTransactionsPage />}
            {activePage === 'budgets' && <BudgetsPage />}
            {activePage === 'insights' && <InsightsPage />}
            {activePage === 'settings' && <SettingsPage />}
          </>
        )}
      </Layout>

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        onClose={closeTxModal}
      />

      <MigrationModal />

      <ToastContainer />
    </>
  );
};

const AppGate: React.FC = () => {
  const { user, session, loading, isPasswordRecovery } = useAuth();
  const [authView, setAuthView] = useState<AuthPageView>('login');

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (isPasswordRecovery) {
    return <ResetPasswordPage onNavigate={setAuthView} />;
  }

  if (!user || !session) {
    if (authView === 'signup') {
      return <SignupPage onNavigate={setAuthView} />;
    }
    if (authView === 'forgot') {
      return <ForgotPasswordPage onNavigate={setAuthView} />;
    }
    if (authView === 'reset') {
      return <ResetPasswordPage onNavigate={setAuthView} />;
    }
    return <LoginPage onNavigate={setAuthView} />;
  }

  return (
    <FinanceProvider key={user.id}>
      <AppShell />
    </FinanceProvider>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}

export default App;
