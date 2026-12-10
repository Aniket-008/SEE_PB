import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/ToastContainer';
import { TransactionModal } from './components/TransactionModal';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { BudgetsPage } from './pages/BudgetsPage';
import { DashboardPage } from './pages/DashboardPage';
import { ImportTransactionsPage } from './pages/ImportTransactionsPage';
import { InsightsPage } from './pages/InsightsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { Transaction } from './types/finance';

const AppShell: React.FC = () => {
  const { activePage } = useFinance();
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
      </Layout>

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        onClose={closeTxModal}
      />

      <ToastContainer />
    </>
  );
};

export function App() {
  return (
    <FinanceProvider>
      <AppShell />
    </FinanceProvider>
  );
}

export default App;
