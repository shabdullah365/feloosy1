import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, HandHeart, Plus, Zap } from 'lucide-react';
import { AuthPromptModal } from './components/common/AuthPromptModal';
import { BackupGuardBanner } from './components/common/BackupGuardBanner';
import { BottomNav } from './components/common/BottomNav';
import { Header } from './components/common/Header';
import { ModalSheet } from './components/common/ModalSheet';
import { OnboardingModal } from './components/common/OnboardingModal';
import { PageHelpModal } from './components/common/PageHelpModal';
import { QuickSearchSheet } from './components/common/QuickSearchSheet';
import { SmartQuickActionsWidget } from './components/common/SmartQuickActionsWidget';
import { ToastContainer } from './components/common/Toast';
import { AccountsView } from './components/views/AccountsView';
import { AddTransactionView } from './components/views/AddTransactionView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { BackupRestoreView } from './components/views/BackupRestoreView';
import { BillsRecurringView } from './components/views/BillsRecurringView';
import { BudgetsView } from './components/views/BudgetsView';
import { CategoriesGroupsView } from './components/views/CategoriesGroupsView';
import { DashboardView } from './components/views/DashboardView';
import { DebtsView } from './components/views/DebtsView';
import { GamiyatView } from './components/views/GamiyatView';
import { ImportExportView } from './components/views/ImportExportView';
import { MoreView } from './components/views/MoreView';
import { NotificationsView } from './components/views/NotificationsView';
import { QuickActionsView } from './components/views/QuickActionsView';
import { ReconciliationView } from './components/views/ReconciliationView';
import { SadaqahView } from './components/views/SadaqahView';
import { SavingsGoalsView } from './components/views/SavingsGoalsView';
import { SettingsView } from './components/views/SettingsView';
import { TransactionsSearchView } from './components/views/TransactionsSearchView';
import type { HelpPageKey } from './data/pageHelpGuides';
import { FinanceProvider, useFinanceStore } from './hooks/useFinanceStore';
import { useThemeEffect } from './hooks/useTheme';
import { useI18n } from './i18n/useI18n';
import type { LockableSectionId, MainTab, QuickAction, SubView, Transaction } from './types/finance';
import { parseEGPToPiastres, piastresToEditableString } from './utils/currency';
import { getTodayISO } from './utils/date';

interface NavRoute {
  tab: MainTab;
  subView: SubView;
}

function getLockableSectionForRoute(tab: MainTab, subView: SubView): LockableSectionId | null {
  if (subView === 'budgets') return 'budgets';
  if (subView === 'debts') return 'debts';
  if (subView === 'settings') return 'settings';
  if (subView === 'backup') return 'backup';
  if (subView === 'main') {
    if (tab === 'accounts') return 'accounts';
    if (tab === 'analytics') return 'analytics';
  }
  return null;
}

const AppShell: React.FC = () => {
  const {
    loading,
    error,
    snapshot,
    executeQuickAction,
    pushToast,
    isAuthConfigured,
    requestAuth,
  } = useFinanceStore();
  const { language, currencyLabel, t, bi } = useI18n();

  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const [subView, setSubView] = useState<SubView>('main');
  const [navHistory, setNavHistory] = useState<NavRoute[]>([]);
  const [unlockedSection, setUnlockedSection] = useState<LockableSectionId | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);

  // Onboarding / Tour replay state
  const [forceOnboarding, setForceOnboarding] = useState(false);
  const [onboardingStartAtTour, setOnboardingStartAtTour] = useState(false);

  // Confirm-mode Quick Action modal (from Quick Menu or MoreView)
  const [confirmQA, setConfirmQA] = useState<QuickAction | null>(null);
  const [confirmAmountStr, setConfirmAmountStr] = useState('');
  const [confirmDate, setConfirmDate] = useState(getTodayISO());

  useThemeEffect(
    snapshot.preferences.themeMode,
    snapshot.preferences.accentTheme,
    snapshot.preferences.language || 'ar'
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab, subView]);

  const showOnboarding =
    (!loading && !error && !snapshot.preferences.onboardingCompleted) || forceOnboarding;

  const viewTitles: Record<SubView, string> = {
    main: t('appName'),
    notifications: t('notifications'),
    transactions: t('titleTransactions'),
    budgets: t('titleBudgets'),
    bills: t('titleBills'),
    debts: t('titleDebts'),
    savings: t('titleSavings'),
    gamiyat: t('titleGamiyat'),
    sadaqah: t('titleSadaqah'),
    reconciliation: t('titleReconciliation'),
    quick_actions: t('titleQuickActions'),
    categories: t('titleCategories'),
    import_export: t('titleImportExport'),
    backup: t('titleBackup'),
    settings: t('titleSettings'),
  };

  const tabTitles: Record<MainTab, string> = {
    dashboard: t('navDashboard'),
    accounts: bi('حساباتك ومحافظك', 'الحسابات والمحافظ', 'Your Accounts & Wallets', 'Accounts & Wallets'),
    add: bi('ضِيف عملية جديدة', 'إضافة معاملة جديدة', 'Add Transaction', 'Record Transaction'),
    analytics: t('navAnalytics'),
    more: t('navMore'),
  };

  const lockedSectionLabels: Record<LockableSectionId, string> = {
    accounts: bi('الحسابات والكروت', 'الحسابات والبطاقات', 'Accounts & Cards', 'Accounts & Cards'),
    analytics: t('navAnalytics'),
    budgets: t('titleBudgets'),
    debts: t('titleDebts'),
    settings: t('titleSettings'),
    backup: t('titleBackup'),
  };

  const openConfirmQA = (qa: QuickAction) => {
    setConfirmQA(qa);
    setConfirmAmountStr(piastresToEditableString(qa.defaultAmount));
    setConfirmDate(getTodayISO());
  };

  const handleConfirmQuickActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmQA) return;
    const amt = parseEGPToPiastres(confirmAmountStr);
    if (amt <= 0) {
      pushToast(
        'error',
        language === 'en' ? 'Enter a valid amount greater than zero.' : 'اكتب مبلغ صح أكبر من صفر.'
      );
      return;
    }
    await executeQuickAction(confirmQA, amt, confirmDate);
    setConfirmQA(null);
  };

  const navigateWithGuard = useCallback(
    (nextTab: MainTab, nextSubView: SubView, options?: { resetTx?: boolean; skipHistory?: boolean }) => {
      if (nextTab === activeTab && nextSubView === subView) return;

      const applyRoute = () => {
        if (!options?.skipHistory) {
          setNavHistory((prev) => [...prev.slice(-19), { tab: activeTab, subView }]);
        }
        if (options?.resetTx && nextTab !== 'add') {
          setEditingTx(null);
        }
        setActiveTab(nextTab);
        setSubView(nextSubView);
      };

      const targetLockId = getLockableSectionForRoute(nextTab, nextSubView);
      const lockedList = snapshot.preferences.lockedSections || [];

      if (targetLockId && isAuthConfigured && lockedList.includes(targetLockId)) {
        if (unlockedSection === targetLockId) {
          applyRoute();
          return;
        }
        const promptText =
          language === 'en'
            ? `Verify identity to open ${lockedSectionLabels[targetLockId]}`
            : `تأكيد الهوية للدخول إلى قسم ${lockedSectionLabels[targetLockId]}`;
        requestAuth(promptText, () => {
          setUnlockedSection(targetLockId);
          applyRoute();
        });
        return;
      }

      setUnlockedSection(null);
      applyRoute();
    },
    [
      activeTab,
      subView,
      snapshot.preferences.lockedSections,
      isAuthConfigured,
      unlockedSection,
      requestAuth,
      language,
      lockedSectionLabels,
    ]
  );

  const handleSelectTab = (tab: MainTab) => {
    navigateWithGuard(tab, 'main', { resetTx: tab !== 'add' });
  };

  const handleOpenSubView = (view: SubView) => {
    const nextTab: MainTab =
      view === 'notifications'
        ? activeTab
        : view === 'main'
          ? activeTab
          : 'more';
    navigateWithGuard(nextTab, view, { resetTx: true });
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    navigateWithGuard('add', 'main');
  };

  const handleGlobalBack = () => {
    if (navHistory.length > 0) {
      const prev = navHistory[navHistory.length - 1];
      setNavHistory((h) => h.slice(0, -1));
      const targetLockId = getLockableSectionForRoute(prev.tab, prev.subView);
      if (!targetLockId) setUnlockedSection(null);
      setActiveTab(prev.tab);
      setSubView(prev.subView);
      if (prev.tab !== 'add') setEditingTx(null);
      return;
    }
    if (subView !== 'main') {
      setUnlockedSection(null);
      setSubView('main');
      return;
    }
    if (activeTab !== 'dashboard') {
      setUnlockedSection(null);
      setActiveTab('dashboard');
    }
  };

  const canGoBack = navHistory.length > 0 || subView !== 'main' || activeTab !== 'dashboard';

  const pageTitle =
    subView !== 'main'
      ? viewTitles[subView]
      : activeTab === 'add' && editingTx
        ? bi('تعديل عملية', 'تعديل المعاملة', 'Edit Transaction', 'Modify Transaction')
        : tabTitles[activeTab];

  const helpPageKey: HelpPageKey = subView !== 'main' ? subView : activeTab;

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-canvas text-primary gap-3 p-6">
        <div className="w-12 h-12 rounded-2xl bg-accent text-white font-bold text-xl flex items-center justify-center">
          {language === 'en' ? 'F' : 'ف'}
        </div>
        <p className="text-sm font-medium text-secondary">{t('loadingData')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-canvas p-6">
        <div className="max-w-md w-full rounded-2xl bg-surface border border-hairline p-6 text-center space-y-3">
          <h1 className="text-base font-bold text-rose-600">
            {bi(
              'حصلت مشكلة في فتح قاعدة البيانات المحلية',
              'حدثت مشكلة أثناء فتح قاعدة البيانات المحلية',
              'Could not open local storage database',
              'Local Database Initialization Error'
            )}
          </h1>
          <p className="text-sm text-secondary">{error}</p>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    if (subView === 'notifications') {
      return (
        <NotificationsView
          onNavigateTarget={(tab, view) => {
            navigateWithGuard(tab, view, { resetTx: true });
          }}
        />
      );
    }
    if (subView === 'transactions') {
      return (
        <TransactionsSearchView
          onEditTransaction={handleEditTransaction}
          onNavigateTab={handleSelectTab}
          onNavigateSubView={handleOpenSubView}
        />
      );
    }
    if (subView === 'budgets') return <BudgetsView />;
    if (subView === 'bills') return <BillsRecurringView />;
    if (subView === 'debts') return <DebtsView />;
    if (subView === 'savings') return <SavingsGoalsView />;
    if (subView === 'gamiyat') return <GamiyatView onNavigateTab={handleSelectTab} />;
    if (subView === 'sadaqah') return <SadaqahView />;
    if (subView === 'reconciliation') return <ReconciliationView />;
    if (subView === 'quick_actions') return <QuickActionsView />;
    if (subView === 'categories') return <CategoriesGroupsView />;
    if (subView === 'import_export') return <ImportExportView />;
    if (subView === 'backup') return <BackupRestoreView />;
    if (subView === 'settings') return <SettingsView />;

    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardView
            onNavigateTab={handleSelectTab}
            onNavigateSubView={handleOpenSubView}
            onEditTransaction={handleEditTransaction}
          />
        );
      case 'accounts':
        return (
          <AccountsView
            onNavigateSubView={handleOpenSubView}
            onEditTransaction={handleEditTransaction}
          />
        );
      case 'add':
        return (
          <AddTransactionView
            editingTx={editingTx}
            onClearEditing={() => setEditingTx(null)}
            onNavigateTab={handleSelectTab}
            onNavigateSubView={handleOpenSubView}
          />
        );
      case 'analytics':
        return <AnalyticsView onEditTransaction={handleEditTransaction} />;
      case 'more':
        return (
          <MoreView
            onNavigateSubView={handleOpenSubView}
            onNavigateTab={handleSelectTab}
            onOpenOnboardingTour={() => {
              setOnboardingStartAtTour(true);
              setForceOnboarding(true);
            }}
            onOpenQuickActionConfirm={openConfirmQA}
          />
        );
    }
  };

  return (
    <div className="min-h-dvh bg-canvas text-primary flex flex-col">
      <Header
        title={pageTitle}
        activeTab={activeTab}
        subView={subView}
        canGoBack={canGoBack}
        onBack={handleGlobalBack}
        onOpenNotifications={() => handleOpenSubView('notifications')}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <BackupGuardBanner />

      <div className="flex-1 flex">
        <BottomNav
          activeTab={activeTab}
          subView={subView}
          quickSearchOpen={quickSearchOpen}
          onSelectTab={handleSelectTab}
          onPressAdd={() => {
            if (snapshot.preferences.addButtonBehavior === 'quick_menu') {
              setQuickMenuOpen(true);
            } else {
              handleSelectTab('add');
            }
          }}
          onOpenSubView={handleOpenSubView}
          onOpenQuickSearch={() => setQuickSearchOpen(true)}
        />
        <main className="flex-1 min-w-0 px-4 py-5 lg:px-8 lg:py-6 pb-24 lg:pb-8 max-w-7xl mx-auto w-full">
          {renderContent()}
        </main>
      </div>

      <QuickSearchSheet
        open={quickSearchOpen}
        onClose={() => setQuickSearchOpen(false)}
        onEditTransaction={handleEditTransaction}
        onOpenFullTransactions={() => handleOpenSubView('transactions')}
      />

      <AuthPromptModal />

      <PageHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} pageKey={helpPageKey} />

      {/* Quick Entry Menu when (+) button behavior = quick_menu */}
      <ModalSheet
        open={quickMenuOpen}
        onClose={() => setQuickMenuOpen(false)}
        title={t('quickMenuTitle')}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setQuickMenuOpen(false);
                handleSelectTab('add');
              }}
              className="min-h-[54px] px-4 py-3 rounded-2xl bg-accent text-white text-start flex items-center gap-3 shadow-sm hover:opacity-95"
            >
              <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Plus className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{t('quickMenuFullTx')}</p>
                <p className="text-[11px] opacity-85 truncate">
                  {bi('صرف، دخل، أو تحويل', 'مصروف، دخل، أو تحويل', 'Expense, income or transfer')}
                </p>
              </div>
            </button>

            {snapshot.preferences.sadaqahEnabled ? (
              <button
                type="button"
                onClick={() => {
                  setQuickMenuOpen(false);
                  handleOpenSubView('sadaqah');
                }}
                className="min-h-[54px] px-4 py-3 rounded-2xl tint-sadaqah text-start flex items-center gap-3 hover:opacity-95"
              >
                <span className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                  <HandHeart className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-primary truncate">{t('quickMenuSadaqah')}</p>
                  <p className="text-[11px] text-secondary truncate">{t('titleSadaqah')}</p>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuickMenuOpen(false);
                  handleOpenSubView('quick_actions');
                }}
                className="min-h-[54px] px-4 py-3 rounded-2xl bg-subtle border border-hairline text-start flex items-center gap-3 hover:bg-subtle/80"
              >
                <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-primary truncate">{t('titleQuickActions')}</p>
                  <p className="text-[11px] text-secondary truncate">
                    {bi('إدارة الأزرار السريعة', 'إدارة الأزرار السريعة', 'Manage quick shortcuts')}
                  </p>
                </div>
              </button>
            )}
          </div>

          <div className="border-t border-hairline pt-3">
            <SmartQuickActionsWidget
              layoutOverride="grid_2x2"
              hideEmptyState={false}
              onOpenManager={() => {
                setQuickMenuOpen(false);
                handleOpenSubView('quick_actions');
              }}
              onOpenConfirmAction={(qa) => {
                setQuickMenuOpen(false);
                openConfirmQA(qa);
              }}
              onOpenSadaqah={() => {
                setQuickMenuOpen(false);
                handleOpenSubView('sadaqah');
              }}
            />
          </div>
        </div>
      </ModalSheet>

      {/* Confirm-mode Quick Action Modal */}
      <ModalSheet
        open={Boolean(confirmQA)}
        onClose={() => setConfirmQA(null)}
        title={confirmQA ? `${bi('تأكيد تسجيل:', 'تأكيد تسجيل:', 'Confirm:')} ${confirmQA.name}` : ''}
        maxWidth="max-w-md"
      >
        {confirmQA && (
          <form onSubmit={(e) => void handleConfirmQuickActionSubmit(e)} className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-secondary bg-subtle p-3 rounded-xl">
              <ArrowRightLeft className="w-4 h-4 text-accent shrink-0" />
              <span>
                {bi(
                  'تقدر تعدل المبلغ أو التاريخ قبل الحفظ من غير ما يتغير الزرار الأصلي.',
                  'يمكنك تعديل المبلغ أو التاريخ قبل الحفظ دون تغيير الإعداد الافتراضي.',
                  'Adjust amount or date before saving without modifying the shortcut default.'
                )}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  {t('amount')} ({currencyLabel})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={confirmAmountStr}
                  onChange={(e) => setConfirmAmountStr(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm font-bold text-primary tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  {t('date')}
                </label>
                <input
                  type="date"
                  required
                  value={confirmDate}
                  onChange={(e) => setConfirmDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
              >
                {t('save')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmQA(null)}
                className="px-4 min-h-[44px] rounded-xl border border-hairline text-secondary text-sm font-medium"
              >
                {t('cancel')}
              </button>
            </div>
          </form>
        )}
      </ModalSheet>

      {showOnboarding && (
        <OnboardingModal
          open={showOnboarding}
          startAtTour={onboardingStartAtTour}
          onClose={() => {
            setForceOnboarding(false);
            setOnboardingStartAtTour(false);
          }}
        />
      )}

      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <FinanceProvider>
      <AppShell />
    </FinanceProvider>
  );
}
