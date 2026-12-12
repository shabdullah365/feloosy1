import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Eye,
  HandHeart,
  Lock,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { DEFAULT_DASHBOARD_ORDER } from '../../db/indexedDb';
import {
  classifyTransactionForCashflow,
  computeCashflowTotals,
  computeSadaqahStats,
  evaluateBudget,
} from '../../db/ledger';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type {
  Account,
  DashboardSectionId,
  MainTab,
  QuickAction,
  SubView,
  Transaction,
} from '../../types/finance';
import {
  parseEGPToPiastres,
  piastresToEditableString,
  piastresToEGPNumber,
  safePercent,
} from '../../utils/currency';
import {
  type DashboardPeriod,
  formatDateArabic,
  getCurrentMonthRange,
  getPeriodRange,
  getTodayISO,
} from '../../utils/date';
import { getTransactionKindLabelArabic } from '../../utils/exportImport';
import { ChartCanvas } from '../common/ChartCanvas';
import { AppIcon } from '../common/Icons';
import { ModalSheet } from '../common/ModalSheet';
import { SmartQuickActionsWidget } from '../common/SmartQuickActionsWidget';

interface DashboardViewProps {
  onNavigateTab: (tab: MainTab) => void;
  onNavigateSubView: (view: SubView) => void;
  onEditTransaction: (tx: Transaction) => void;
}

type KpiDetailKind = 'balance' | 'income' | 'expense' | 'net';

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigateTab,
  onNavigateSubView,
  onEditTransaction,
}) => {
  const {
    snapshot,
    accountBalances,
    totalAccountsBalance,
    executeQuickAction,
    toggleDemoMode,
    demoMode,
    pushToast,
    amountsHidden,
    toggleAmountsVisibility,
    fmt,
    isAuthConfigured,
    requestAuth,
  } = useFinanceStore();
  const { language, isRTL, currencyLabel, t, bi } = useI18n();
  const isEn = language === 'en';
  const NavArrow = isRTL ? ChevronLeft : ChevronRight;

  const periodOptions: Array<{ id: DashboardPeriod; label: string }> = [
    { id: 'this_month', label: bi('الشهر ده', 'هذا الشهر', 'This Month') },
    { id: 'this_week', label: bi('الأسبوع ده', 'هذا الأسبوع', 'This Week') },
    { id: 'last_month', label: bi('الشهر اللي فات', 'الشهر الماضي', 'Last Month') },
    { id: 'last_3_months', label: bi('آخر 3 شهور', 'آخر 3 أشهر', 'Last 3 Months') },
    { id: 'this_year', label: bi('السنة دي', 'هذه السنة', 'This Year') },
    { id: 'all', label: t('all') },
  ];

  const [period, setPeriod] = useState<DashboardPeriod>('this_month');
  const [confirmQA, setConfirmQA] = useState<QuickAction | null>(null);
  const [confirmAmountStr, setConfirmAmountStr] = useState('');
  const [confirmDate, setConfirmDate] = useState(getTodayISO());
  const [kpiModal, setKpiModal] = useState<KpiDetailKind | null>(null);
  const [accountModal, setAccountModal] = useState<Account | null>(null);
  const [unlockedAccountIds, setUnlockedAccountIds] = useState<string[]>([]);

  const periodRange = useMemo(() => getPeriodRange(period, language), [period, language]);
  const cashflow = useMemo(
    () => computeCashflowTotals(snapshot.transactions, periodRange.start, periodRange.end),
    [snapshot.transactions, periodRange]
  );
  const sadaqahStats = useMemo(
    () =>
      computeSadaqahStats(
        snapshot.transactions,
        snapshot.sadaqahEntities,
        periodRange.start,
        periodRange.end
      ),
    [snapshot.transactions, snapshot.sadaqahEntities, periodRange]
  );

  // Monthly spending & remaining monthly budget (capped budgets only)
  const monthStats = useMemo(() => {
    const mRange = getCurrentMonthRange();
    const mFlow = computeCashflowTotals(snapshot.transactions, mRange.start, mRange.end);
    const monthlyBudgets = snapshot.budgets.filter(
      (b) => b.periodType === 'monthly' && b.mode !== 'track' && b.amount > 0
    );
    const totalMonthlyBudget = monthlyBudgets.reduce((s, b) => s + b.amount, 0);
    const remainingMonthlyBudget = totalMonthlyBudget - mFlow.expense;
    return {
      monthlySpending: mFlow.expense,
      totalMonthlyBudget,
      remainingMonthlyBudget,
      hasMonthlyBudgets: monthlyBudgets.length > 0,
    };
  }, [snapshot.transactions, snapshot.budgets]);

  // Budget evaluations (top 4)
  const budgetEvals = useMemo(
    () =>
      snapshot.budgets
        .map((b) => evaluateBudget(b, snapshot.transactions, snapshot.categories))
        .slice(0, 4),
    [snapshot.budgets, snapshot.transactions, snapshot.categories]
  );

  // Upcoming / overdue bills
  const upcomingBills = useMemo(
    () =>
      snapshot.recurringBills
        .filter((b) => b.status !== 'paid' && b.status !== 'skipped')
        .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
        .slice(0, 4),
    [snapshot.recurringBills]
  );

  const recentTx = useMemo(() => snapshot.transactions.slice(0, 6), [snapshot.transactions]);
  const activeAccounts = useMemo(
    () => snapshot.accounts.filter((a) => !a.isArchived),
    [snapshot.accounts]
  );

  const accountsMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );
  const categoriesMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );

  // Category expense breakdown
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of snapshot.transactions) {
      if (tx.date < periodRange.start || tx.date > periodRange.end) continue;
      if (classifyTransactionForCashflow(tx) !== 'expense') continue;
      const catId = tx.categoryId || 'uncategorized';
      map.set(catId, (map.get(catId) || 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([catId, amount]) => {
        const cat = categoriesMap.get(catId);
        return {
          name: cat?.name || 'من غير تصنيف',
          color: cat?.color || '#64748b',
          amount,
        };
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [snapshot.transactions, periodRange, categoriesMap]);

  // Category income breakdown for interactive modal
  const incomeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of snapshot.transactions) {
      if (tx.date < periodRange.start || tx.date > periodRange.end) continue;
      if (classifyTransactionForCashflow(tx) !== 'income') continue;
      const catId = tx.categoryId || 'uncategorized';
      map.set(catId, (map.get(catId) || 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([catId, amount]) => {
        const cat = categoriesMap.get(catId);
        return {
          name: cat?.name || 'دخل متنوع',
          color: cat?.color || '#10b981',
          amount,
        };
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [snapshot.transactions, periodRange, categoriesMap]);

  // 6-month trend chart
  const monthlyTrendConfig = useMemo(() => {
    const months: Array<{ key: string; label: string; income: number; expense: number }> = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(isEn ? 'en-US' : 'ar-EG', { month: 'short' });
      months.push({ key, label, income: 0, expense: 0 });
    }
    const idxMap = new Map(months.map((m, i) => [m.key, i]));
    for (const tx of snapshot.transactions) {
      const idx = idxMap.get(tx.date.slice(0, 7));
      if (idx === undefined) continue;
      const role = classifyTransactionForCashflow(tx);
      if (role === 'income') months[idx].income += tx.amount;
      else if (role === 'expense') months[idx].expense += tx.amount;
    }

    return {
      type: 'bar' as const,
      data: {
        labels: months.map((m) => m.label),
        datasets: [
          {
            label: bi('اللي دخلك', 'الدخل', 'Income'),
            data: months.map((m) => piastresToEGPNumber(m.income)),
            backgroundColor: '#10b981',
            borderRadius: 6,
          },
          {
            label: bi('اللي صرفته', 'المصاريف', 'Expenses'),
            data: months.map((m) => piastresToEGPNumber(m.expense)),
            backgroundColor: '#f43f5e',
            borderRadius: 6,
          },
        ],
      },
      options: {
        plugins: {
          legend: { position: 'top' as const },
        },
      },
    };
  }, [snapshot.transactions, isEn, bi]);

  const categoryChartConfig = useMemo(
    () => ({
      type: 'doughnut' as const,
      data: {
        labels: categoryBreakdown.map((c) => c.name),
        datasets: [
          {
            data: categoryBreakdown.map((c) => piastresToEGPNumber(c.amount)),
            backgroundColor: categoryBreakdown.map((c) => c.color),
            borderWidth: 0,
          },
        ],
      },
      options: {
        cutout: '64%',
        plugins: {
          legend: { position: 'bottom' as const },
        },
      },
    }),
    [categoryBreakdown]
  );

  const handleConfirmQuickActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmQA) return;
    const amt = parseEGPToPiastres(confirmAmountStr);
    if (amt <= 0) {
      pushToast(
        'error',
        isEn ? 'Enter a valid amount greater than zero.' : 'اكتب مبلغ صح أكبر من صفر.'
      );
      return;
    }
    await executeQuickAction(confirmQA, amt, confirmDate);
    setConfirmQA(null);
  };

  const isAccountLocked = (accountId: string) =>
    Boolean(
      isAuthConfigured &&
        snapshot.preferences.lockedAccountIds?.includes(accountId) &&
        !unlockedAccountIds.includes(accountId)
    );

  const handleOpenAccountCard = (acc: Account) => {
    if (isAccountLocked(acc.id)) {
      requestAuth(`تأكيد الهوية لعرض تفاصيل حساب "${acc.name}"`, () => {
        setUnlockedAccountIds((prev) => [...prev, acc.id]);
        setAccountModal(acc);
      });
      return;
    }
    setAccountModal(acc);
  };

  const accountRecentTxs = useMemo(() => {
    if (!accountModal) return [];
    return snapshot.transactions
      .filter((t) => t.accountId === accountModal.id || t.toAccountId === accountModal.id)
      .slice(0, 6);
  }, [accountModal, snapshot.transactions]);

  const isEmptyFresh = snapshot.accounts.length === 0 && snapshot.transactions.length === 0;
  const userName = snapshot.preferences.userName?.trim();

  const orderedSections = useMemo(() => {
    const order = snapshot.preferences.dashboardOrder?.length
      ? snapshot.preferences.dashboardOrder
      : DEFAULT_DASHBOARD_ORDER;
    const hidden = new Set(snapshot.preferences.hiddenDashboardSections || []);
    return order.filter((id) => !hidden.has(id));
  }, [snapshot.preferences.dashboardOrder, snapshot.preferences.hiddenDashboardSections]);

  const renderSection = (sectionId: DashboardSectionId) => {
    switch (sectionId) {
      case 'summary_kpis':
        return (
          <div key="summary_kpis" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <button
              type="button"
              onClick={() => setKpiModal('balance')}
              className="text-start rounded-2xl bg-accent text-white p-5 flex flex-col justify-between gap-3 shadow-sm hover:opacity-95 transition-opacity"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-medium opacity-90">
                  {bi('إجمالي فلوسك في كل الحسابات', 'إجمالي الرصيد المتاح', 'Total Balance Across Accounts', 'Total Available Balance')}
                </span>
                <Wallet className="w-5 h-5 opacity-85" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{fmt(totalAccountsBalance)}</p>
                <p className="text-xs opacity-85 mt-1 flex items-center justify-between gap-2">
                  <span>
                    {isEn
                      ? `${activeAccounts.length} active · ${currencyLabel}`
                      : `${activeAccounts.length} حساب شغال · بالجنيه المصري`}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold">
                    {isEn ? 'Details' : 'تفاصيل'} <NavArrow className="w-3.5 h-3.5" />
                  </span>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setKpiModal('income')}
              className="text-start rounded-2xl tint-emerald border p-5 flex flex-col justify-between gap-3 card-elevated hover:opacity-95 transition-opacity"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  {bi('اللي دخلك', 'الدخل', 'Income')} ({periodRange.label})
                </span>
                <span className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                  <ArrowDownLeft className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                </span>
              </div>
              <div>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {fmt(cashflow.income)}
                </p>
                <p className="text-xs text-secondary mt-1 flex items-center justify-between">
                  <span>
                    {bi('اضغط لتفصيل مصادر الدخل', 'اضغط لعرض مصادر الدخل', 'Tap for income breakdown')}
                  </span>
                  <NavArrow className="w-3.5 h-3.5 text-muted" />
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setKpiModal('expense')}
              className="text-start rounded-2xl tint-rose border p-5 flex flex-col justify-between gap-3 card-elevated hover:opacity-95 transition-opacity"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                  {bi('اللي صرفته', 'المصروفات', 'Expenses')} ({periodRange.label})
                </span>
                <span className="w-8 h-8 rounded-xl bg-rose-500/15 flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4 text-rose-700 dark:text-rose-300" />
                </span>
              </div>
              <div>
                <p className="text-2xl font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                  {fmt(cashflow.expense)}
                </p>
                <p className="text-xs text-secondary mt-1 tabular-nums flex items-center justify-between">
                  <span>
                    {isEn
                      ? `This month: ${fmt(monthStats.monthlySpending)}`
                      : `صرف الشهر ده: ${fmt(monthStats.monthlySpending)}`}
                  </span>
                  <NavArrow className="w-3.5 h-3.5 text-muted" />
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setKpiModal('net')}
              className="text-start rounded-2xl tint-indigo border p-5 flex flex-col justify-between gap-3 card-elevated hover:opacity-95 transition-opacity"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                  {bi('الصافي والميزانية', 'الصافي والميزانيات', 'Net & Budgets', 'Net Cashflow & Budgets')}
                </span>
                <span className="w-8 h-8 rounded-xl bg-indigo-500/15 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-indigo-700 dark:text-indigo-300" />
                </span>
              </div>
              <div>
                <p
                  className={`text-2xl font-bold tabular-nums ${
                    cashflow.net >= 0
                      ? 'text-indigo-800 dark:text-indigo-200'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {fmt(cashflow.net, { showSign: true })}
                </p>
                <p className="text-xs text-secondary mt-1 tabular-nums flex items-center justify-between">
                  <span className="truncate">
                    {monthStats.hasMonthlyBudgets
                      ? isEn
                        ? `Month left: ${fmt(monthStats.remainingMonthlyBudget)}`
                        : `باقي الشهر: ${fmt(monthStats.remainingMonthlyBudget)}`
                      : bi('اضغط لمعرفة ملخص الصافي', 'اضغط لعرض ملخص الصافي', 'Tap for net summary')}
                  </span>
                  <NavArrow className="w-3.5 h-3.5 text-muted shrink-0" />
                </p>
              </div>
            </button>
          </div>
        );

      case 'sadaqah_card':
        if (!snapshot.preferences.sadaqahEnabled) return null;
        return (
          <button
            key="sadaqah_card"
            type="button"
            onClick={() => onNavigateSubView('sadaqah')}
            className="w-full text-start rounded-2xl tint-sadaqah p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-sm hover:opacity-95 transition-opacity"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <HandHeart className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-primary truncate">{t('sadaqahHeroTitle')}</h3>
                <p className="text-xs text-secondary truncate mt-0.5">{t('sadaqahSubBadge')}</p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
              <div>
                <p className="text-[11px] text-secondary">{t('sadaqahTotalGiven')}</p>
                <p className="text-base font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                  {fmt(sadaqahStats.totalGiven)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-secondary">{t('sadaqahIncomeShare')}</p>
                <p className="text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {sadaqahStats.percentOfIncome}%
                </p>
              </div>
              <NavArrow className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
            </div>
          </button>
        );

      case 'accounts_strip':
        return (
          <section key="accounts_strip" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary">
                {bi('حساباتك ومحافظك', 'الحسابات والمحافظ', 'Your Accounts & Wallets', 'Accounts & Wallets')}
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('accounts')}
                className="text-xs font-semibold text-accent hover:underline min-h-[36px] px-2"
              >
                {bi('إدارة الحسابات', 'إدارة الحسابات', 'Manage Accounts')}
              </button>
            </div>
            {activeAccounts.length === 0 ? (
              <div className="rounded-2xl bg-surface border border-hairline p-4 flex items-center justify-between gap-3">
                <span className="text-xs text-muted">
                  {bi('لسه مضفتش أي حسابات.', 'لم تتم إضافة حسابات بعد.', 'No accounts added yet.')}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('accounts')}
                  className="min-h-[38px] px-3 rounded-xl bg-accent text-white text-xs font-semibold"
                >
                  ضِيف حساب
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeAccounts.slice(0, 6).map((acc) => {
                  const locked = isAccountLocked(acc.id);
                  const bal = accountBalances[acc.id] ?? acc.openingBalance;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => handleOpenAccountCard(acc)}
                      className="text-right rounded-2xl bg-surface border border-hairline p-4 hover:bg-subtle/60 transition-colors flex items-center justify-between gap-3 card-elevated"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: acc.color || '#0f766e' }}
                        >
                          {locked ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <AppIcon name={acc.icon || 'wallet'} className="w-5 h-5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-primary truncate">{acc.name}</p>
                          <p className="text-[11px] text-muted truncate">
                            {locked
                              ? 'حساب محمي بقفل · اضغط للفتح'
                              : acc.issuerName || 'حساب محلي بالجنيه'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums shrink-0 ${
                          !locked && !amountsHidden && bal < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-primary'
                        }`}
                      >
                        {locked ? '••••• ج.م' : fmt(bal)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'quick_actions':
        if (
          snapshot.preferences.quickActionsPlacement === 'bottom_nav' ||
          snapshot.preferences.quickActionsPlacement === 'more'
        ) {
          return null;
        }
        return (
          <SmartQuickActionsWidget
            key="quick_actions"
            onOpenManager={() => onNavigateSubView('quick_actions')}
            onOpenConfirmAction={(qa) => {
              setConfirmQA(qa);
              setConfirmAmountStr(piastresToEditableString(qa.defaultAmount));
              setConfirmDate(getTodayISO());
            }}
            onOpenSadaqah={() => onNavigateSubView('sadaqah')}
          />
        );

      case 'charts':
        return (
          <div key="charts" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated relative overflow-hidden">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-primary">الدخل قصاد المصاريف (آخر 6 شهور)</h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('analytics')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  التحليلات بالتفصيل
                </button>
              </div>
              <div className="relative">
                <ChartCanvas config={monthlyTrendConfig} height={220} />
                {amountsHidden && (
                  <div className="absolute inset-0 bg-surface/90 backdrop-blur-md rounded-xl flex flex-col items-center justify-center gap-2 p-4 text-center">
                    <p className="text-xs font-semibold text-secondary">
                      الأرقام والرسوم مخفية حالياً للخصوصية
                    </p>
                    <button
                      type="button"
                      onClick={toggleAmountsVisibility}
                      className="min-h-[38px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      <span>إظهار الأرقام</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated relative overflow-hidden">
              <h3 className="text-sm font-bold text-primary">فلوسك راحت فين؟</h3>
              {categoryBreakdown.length === 0 ? (
                <div className="h-[220px] flex items-center justify-center text-sm text-muted text-center">
                  مفيش مصاريف متسجلة في الفترة دي لسه.
                </div>
              ) : (
                <div className="relative">
                  <ChartCanvas config={categoryChartConfig} height={220} />
                  {amountsHidden && (
                    <div className="absolute inset-0 bg-surface/90 backdrop-blur-md rounded-xl flex flex-col items-center justify-center gap-2 p-4 text-center">
                      <p className="text-xs font-semibold text-secondary">التفاصيل مخفية للخصوصية</p>
                      <button
                        type="button"
                        onClick={toggleAmountsVisibility}
                        className="min-h-[38px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Eye className="w-4 h-4" />
                        <span>إظهار</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );

      case 'budgets_bills_savings':
        return (
          <div key="budgets_bills_savings" className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Budgets Progress */}
            <div className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-primary">موقف الميزانيات</h3>
                <button
                  type="button"
                  onClick={() => onNavigateSubView('budgets')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  شوف الكل
                </button>
              </div>
              {budgetEvals.length === 0 ? (
                <p className="text-xs text-muted py-4">لسه مضفتش ميزانيات.</p>
              ) : (
                <div className="space-y-3">
                  {budgetEvals.map((ev) => (
                    <div key={ev.budget.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-primary truncate">{ev.budget.name}</span>
                        <span className="tabular-nums text-muted shrink-0">
                          {ev.mode === 'track'
                            ? `متابعة · ${fmt(ev.spent)}`
                            : `${ev.percentage}% · ${fmt(ev.spent)}`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-subtle overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            ev.mode === 'track'
                              ? 'bg-sky-500'
                              : ev.status === 'exceeded'
                                ? 'bg-rose-600'
                                : ev.status === 'warning'
                                  ? 'bg-amber-500'
                                  : 'bg-accent'
                          }`}
                          style={{
                            width: ev.mode === 'track' ? '100%' : `${Math.min(100, ev.percentage)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Bills */}
            <div className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>فواتير والتزامات جاية</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateSubView('bills')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  إدارة
                </button>
              </div>
              {upcomingBills.length === 0 ? (
                <p className="text-xs text-muted py-4">مفيش فواتير أو التزامات جاية.</p>
              ) : (
                <div className="divide-y divide-hairline">
                  {upcomingBills.map((bill) => (
                    <div
                      key={bill.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-primary truncate">{bill.title}</p>
                        <p className="text-[11px] text-muted">{formatDateArabic(bill.nextDueDate)}</p>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-primary shrink-0">
                        {fmt(bill.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Savings Progress */}
            <div className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                  <PiggyBank className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>أهداف التحويش</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateSubView('savings')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  إدارة
                </button>
              </div>
              {snapshot.savingsGoals.length === 0 ? (
                <p className="text-xs text-muted py-4">لسه معملتش أهداف تحويش.</p>
              ) : (
                <div className="space-y-3">
                  {snapshot.savingsGoals.slice(0, 3).map((goal) => {
                    const pct = safePercent(goal.savedAmount, goal.targetAmount);
                    return (
                      <div key={goal.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-primary truncate">{goal.name}</span>
                          <span className="tabular-nums text-muted">
                            {pct}% · {fmt(goal.savedAmount)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-subtle overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, pct)}%`,
                              backgroundColor: goal.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );

      case 'gamiyat': {
        const activeGams = snapshot.gamiyat.filter((g) => g.status === 'active');
        if (activeGams.length === 0) return null;
        return (
          <section
            key="gamiyat"
            className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>الجمعيات الشغالة</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigateSubView('gamiyat')}
                className="text-xs font-semibold text-accent hover:underline"
              >
                إدارة الجمعيات
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeGams.slice(0, 3).map((gam) => {
                const paidCount = gam.installments.filter((i) => i.paid).length;
                const nextUnpaid = gam.installments.find((i) => !i.paid);
                const pct = safePercent(paidCount, gam.totalMembers);
                return (
                  <button
                    key={gam.id}
                    type="button"
                    onClick={() => onNavigateSubView('gamiyat')}
                    className="rounded-xl tint-indigo border p-3.5 text-right space-y-2 hover:opacity-90 transition-opacity"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-primary truncate">{gam.name}</span>
                      <span className="text-xs font-semibold text-accent tabular-nums shrink-0">
                        {paidCount}/{gam.totalMembers}
                      </span>
                    </div>
                    <p className="text-[11px] text-secondary">
                      القبض: {fmt(gam.payoutAmount)} ·{' '}
                      {gam.payoutReceived ? 'اتقبضت' : `الدور ${gam.payoutTurn}`}
                    </p>
                    <div className="h-1.5 rounded-full bg-surface overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    {nextUnpaid && (
                      <p className="text-[11px] text-muted">
                        القسط الجاي #{nextUnpaid.number}: {formatDateArabic(nextUnpaid.dueDate)}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        );
      }

      case 'recent_transactions':
        return (
          <section
            key="recent_transactions"
            className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary">
                {bi('آخر العمليات', 'أحدث المعاملات', 'Recent Transactions', 'Recent Ledger Entries')}
              </h3>
              <button
                type="button"
                onClick={() => onNavigateSubView('transactions')}
                className="text-xs font-semibold text-accent hover:underline"
              >
                {bi('السجل الكامل والبحث', 'السجل الكامل والبحث', 'Full History & Search')}
              </button>
            </div>

            {recentTx.length === 0 ? (
              <p className="text-sm text-muted py-6 text-center">
                {bi('مفيش عمليات متسجلة لسه.', 'لا توجد معاملات مسجلة بعد.', 'No transactions recorded yet.')}
              </p>
            ) : (
              <div className="divide-y divide-hairline">
                {recentTx.map((tx) => {
                  const acc = accountsMap.get(tx.accountId);
                  const cat = tx.categoryId ? categoriesMap.get(tx.categoryId) : undefined;
                  const isSadaqah = tx.kind === 'sadaqah';
                  const isIn =
                    tx.kind === 'income' ||
                    tx.kind === 'debt_collect' ||
                    tx.kind === 'debt_borrow' ||
                    tx.kind === 'savings_withdrawal' ||
                    tx.kind === 'gamiya_payout';
                  const isOut =
                    tx.kind === 'expense' ||
                    tx.kind === 'debt_lend' ||
                    tx.kind === 'debt_repay' ||
                    tx.kind === 'gamiya_installment' ||
                    isSadaqah;
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-start hover:bg-subtle/60 rounded-xl px-2 -mx-2 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{
                            backgroundColor:
                              cat?.color || (isSadaqah ? '#b45309' : acc?.color || '#475569'),
                          }}
                        >
                          <AppIcon
                            name={cat?.icon || (isSadaqah ? 'hand-heart' : acc?.icon || 'wallet')}
                            className="w-5 h-5"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-primary truncate">
                            {tx.notes || cat?.name || getTransactionKindLabelArabic(tx.kind)}
                          </p>
                          <p className="text-xs text-muted truncate">
                            {acc?.name || t('account')} · {formatDateArabic(tx.date, language)}
                            {tx.person ? ` · ${tx.person}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums shrink-0 ${
                          isIn
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isSadaqah
                              ? 'text-amber-700 dark:text-amber-300'
                              : isOut
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-primary'
                        }`}
                      >
                        {fmt(tx.amount, { showSign: !amountsHidden && (isIn || isOut) })}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Personalized Greeting Banner */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-primary">
            {userName
              ? bi(`أهلاً يا ${userName} 👋`, `أهلاً بك يا ${userName}`, `Welcome back, ${userName} 👋`, `Welcome, ${userName}`)
              : bi('أهلاً بيك في فلوسي 👋', 'أهلاً بك في فلوسي', 'Welcome to Feloosy 👋', 'Welcome to Feloosy')}
          </h2>
          <p className="text-xs text-muted mt-0.5">
            {bi(
              'ملخص وضعك المالي دلوقتي — كل بياناتك متخزنة على جهازك بس',
              'ملخص وضعك المالي الحالي — جميع البيانات محفوظة محلياً على جهازك',
              'Your live money snapshot — stored 100% offline on your device',
              'Current financial overview — stored exclusively on local storage'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateSubView('settings')}
          className="min-h-[38px] px-3 rounded-xl border border-hairline bg-surface hover:bg-subtle text-xs font-semibold text-secondary flex items-center gap-1.5 transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
          <span>{bi('تخصيص الرئيسية', 'تخصيص الشاشة الرئيسية', 'Customize Home', 'Customize Layout')}</span>
        </button>
      </div>

      {/* First-run setup card when empty */}
      {isEmptyFresh && !demoMode && (
        <div className="rounded-2xl bg-surface border border-hairline p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 card-elevated">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-primary">
              {bi('لسه مفيش حسابات متسجلة', 'لا توجد حسابات مسجلة بعد', 'No accounts set up yet')}
            </h3>
            <p className="text-sm text-secondary leading-relaxed">
              {bi(
                'ابدأ بإضافة أول حساب ليك (كاش، حساب بنكي، أو فودافون كاش/إنستاباي) أو جرّب الوضع التجريبي عشان تشوف التطبيق شغال إزاي.',
                'ابدأ بإضافة حسابك الأول أو فعّل الوضع التجريبي لاستكشاف مزايا التطبيق.',
                'Add your first wallet, bank card, or mobile wallet — or try Demo Mode to explore.',
                'Create your first financial account or enable Demo Mode to evaluate the system.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('accounts')}
              className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{bi('ضِيف أول حساب', 'إضافة الحساب الأول', 'Add First Account')}</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleDemoMode(true)}
              className="min-h-[44px] px-4 rounded-xl border border-hairline text-sm font-medium text-secondary hover:bg-subtle flex items-center gap-2 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>{bi('جرّب الوضع التجريبي', 'تجربة البيانات الافتراضية', 'Try Demo Mode')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Period Filter Strip */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-subtle rounded-xl overflow-x-auto max-w-full">
          {periodOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                period === opt.id
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-muted hover:text-primary'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('add')}
          className="min-h-[42px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{bi('ضِيف عملية جديدة', 'إضافة معاملة جديدة', 'Add Transaction', 'New Transaction')}</span>
        </button>
      </div>

      {/* Customizable Ordered Dashboard Sections */}
      {orderedSections.map((id) => renderSection(id))}

      {/* Interactive KPI Detail Modal */}
      <ModalSheet
        open={Boolean(kpiModal)}
        onClose={() => setKpiModal(null)}
        title={
          kpiModal === 'balance'
            ? 'تفاصيل أرصدة حساباتك'
            : kpiModal === 'income'
              ? `تفاصيل الدخل (${periodRange.label})`
              : kpiModal === 'expense'
                ? `تفاصيل المصروفات (${periodRange.label})`
                : `ملخص الصافي والميزانيات (${periodRange.label})`
        }
        maxWidth="max-w-lg"
      >
        {kpiModal === 'balance' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-accent text-white p-4">
              <p className="text-xs opacity-85">الإجمالي المتاح في الحسابات النشطة</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{fmt(totalAccountsBalance)}</p>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {activeAccounts.map((acc) => {
                const locked = isAccountLocked(acc.id);
                const bal = accountBalances[acc.id] ?? acc.openingBalance;
                return (
                  <div
                    key={acc.id}
                    className="rounded-xl border border-hairline bg-canvas p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: acc.color || '#0f766e' }}
                      >
                        {locked ? <Lock className="w-4 h-4" /> : <AppIcon name={acc.icon} className="w-4 h-4" />}
                      </span>
                      <span className="text-xs font-bold text-primary truncate">{acc.name}</span>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-primary shrink-0">
                      {locked ? '••••• ج.م' : fmt(bal)}
                    </span>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setKpiModal(null);
                onNavigateTab('accounts');
              }}
              className="w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              فتح صفحة الحسابات والكروت
            </button>
          </div>
        )}

        {kpiModal === 'income' && (
          <div className="space-y-4">
            <div className="rounded-2xl tint-emerald border p-4">
              <p className="text-xs text-emerald-700 dark:text-emerald-300">إجمالي الدخل الفعلي</p>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-1">
                {fmt(cashflow.income)}
              </p>
            </div>
            {incomeBreakdown.length === 0 ? (
              <p className="text-xs text-muted text-center py-4">مفيش عمليات دخل في الفترة دي.</p>
            ) : (
              <div className="space-y-2.5">
                {incomeBreakdown.map((row) => (
                  <div key={row.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-primary">{row.name}</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {fmt(row.amount)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${safePercent(row.amount, cashflow.income)}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setKpiModal(null);
                onNavigateTab('analytics');
              }}
              className="w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              فتح التحليلات الكاملة
            </button>
          </div>
        )}

        {kpiModal === 'expense' && (
          <div className="space-y-4">
            <div className="rounded-2xl tint-rose border p-4">
              <p className="text-xs text-rose-700 dark:text-rose-300">إجمالي المصروفات</p>
              <p className="text-2xl font-bold text-rose-700 dark:text-rose-300 tabular-nums mt-1">
                {fmt(cashflow.expense)}
              </p>
            </div>
            {categoryBreakdown.length === 0 ? (
              <p className="text-xs text-muted text-center py-4">مفيش مصروفات في الفترة دي.</p>
            ) : (
              <div className="space-y-2.5">
                {categoryBreakdown.map((row) => (
                  <div key={row.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-primary">{row.name}</span>
                      <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        {fmt(row.amount)} ({safePercent(row.amount, cashflow.expense)}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${safePercent(row.amount, cashflow.expense)}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setKpiModal(null);
                onNavigateTab('analytics');
              }}
              className="w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              تحليل المصروفات والسياقات بالتفصيل
            </button>
          </div>
        )}

        {kpiModal === 'net' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl tint-emerald border p-3">
                <p className="text-[11px] text-secondary">الدخل</p>
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {fmt(cashflow.income)}
                </p>
              </div>
              <div className="rounded-xl tint-rose border p-3">
                <p className="text-[11px] text-secondary">المصروف</p>
                <p className="text-sm font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                  {fmt(cashflow.expense)}
                </p>
              </div>
            </div>
            <div className="rounded-2xl tint-indigo border p-4">
              <p className="text-xs text-secondary">صافي الفترة</p>
              <p className="text-2xl font-bold text-primary tabular-nums mt-1">
                {fmt(cashflow.net, { showSign: true })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setKpiModal(null);
                onNavigateSubView('budgets');
              }}
              className="w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              فتح الميزانيات
            </button>
          </div>
        )}
      </ModalSheet>

      {/* Interactive Account Breakdown Modal */}
      <ModalSheet
        open={Boolean(accountModal)}
        onClose={() => setAccountModal(null)}
        title={accountModal ? `حساب: ${accountModal.name}` : ''}
        maxWidth="max-w-lg"
      >
        {accountModal && (
          <div className="space-y-4">
            <div className="rounded-2xl tint-sky border p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-secondary">الرصيد الحالي</p>
                <p className="text-2xl font-bold text-primary tabular-nums mt-0.5">
                  {fmt(accountBalances[accountModal.id] ?? accountModal.openingBalance)}
                </p>
              </div>
              <span
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: accountModal.color || '#0f766e' }}
              >
                <AppIcon name={accountModal.icon || 'wallet'} className="w-5 h-5" />
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-primary">آخر الحركات على الحساب</p>
              {accountRecentTxs.length === 0 ? (
                <p className="text-xs text-muted py-3 text-center">مفيش عمليات متسجلة على الحساب ده لسه.</p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {accountRecentTxs.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setAccountModal(null);
                        onEditTransaction(tx);
                      }}
                      className="w-full text-right rounded-xl border border-hairline bg-canvas p-2.5 flex items-center justify-between gap-2 hover:bg-subtle"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-primary truncate">
                          {tx.notes || getTransactionKindLabelArabic(tx.kind)}
                        </p>
                        <p className="text-[11px] text-muted">{formatDateArabic(tx.date)}</p>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-primary shrink-0">
                        {fmt(tx.amount)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setAccountModal(null);
                onNavigateTab('accounts');
              }}
              className="w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              إدارة الحسابات والتعديل والتسوية
            </button>
          </div>
        )}
      </ModalSheet>

      {/* Interactive Quick Action Confirmation Modal */}
      <ModalSheet
        open={!!confirmQA}
        onClose={() => setConfirmQA(null)}
        title={confirmQA ? `تأكيد تسجيل: ${confirmQA.name}` : ''}
        maxWidth="max-w-md"
      >
        {confirmQA && (
          <form onSubmit={(e) => void handleConfirmQuickActionSubmit(e)} className="space-y-4">
            <p className="text-xs text-secondary bg-subtle p-3 rounded-xl leading-relaxed">
              تقدر تعدل المبلغ أو التاريخ قبل ما العملية تتسجل، وإعدادات الزرار السريع الأصلية هتفضل زي ما هي.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ (ج.م)</label>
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
                <label className="block text-xs font-medium text-secondary mb-1.5">التاريخ</label>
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
                سجّل العملية دلوقتي
              </button>
              <button
                type="button"
                onClick={() => setConfirmQA(null)}
                className="px-4 min-h-[44px] rounded-xl border border-hairline text-secondary text-sm font-medium"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}
      </ModalSheet>
    </div>
  );
};
