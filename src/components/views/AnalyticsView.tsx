import React, { useMemo, useRef, useState } from 'react';
import type { Chart } from 'chart.js';
import {
  BellRing,
  ChevronLeft,
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  HandHeart,
  Layers,
} from 'lucide-react';
import {
  classifyTransactionForCashflow,
  computeCashflowTotals,
  computeGroupContextStats,
  computeSadaqahStats,
  evaluateBudget,
  type GroupContextStat,
} from '../../db/ledger';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type { Transaction } from '../../types/finance';
import { piastresToEGPNumber } from '../../utils/currency';
import {
  daysBetweenISO,
  formatDateArabic,
  getMonthLabelArabic,
  getPeriodRange,
  getTodayISO,
} from '../../utils/date';
import {
  exportTransactionsToCSV,
  exportTransactionsToXLSX,
  getTransactionKindLabelArabic,
} from '../../utils/exportImport';
import { exportReportAsPDF, exportReportAsPNG } from '../../utils/pdfAndPng';
import { ChartCanvas } from '../common/ChartCanvas';
import { AppIcon } from '../common/Icons';
import { ModalSheet } from '../common/ModalSheet';

interface AnalyticsViewProps {
  onEditTransaction: (tx: Transaction) => void;
}

type ComparisonGrain = 'daily' | 'weekly' | 'monthly' | 'annual';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ onEditTransaction }) => {
  const {
    snapshot,
    accountBalances,
    totalAccountsBalance,
    pushToast,
    fmt,
    amountsHidden,
    toggleAmountsVisibility,
  } = useFinanceStore();
  const { language, currencyLabel, t, bi } = useI18n();
  const isEn = language === 'en';

  const defaultRange = getPeriodRange('this_month', language);
  const [startDate, setStartDate] = useState(defaultRange.start);
  const [endDate, setEndDate] = useState(defaultRange.end);
  const [grain, setGrain] = useState<ComparisonGrain>('monthly');
  const [drillTitle, setDrillTitle] = useState<string | null>(null);
  const [drillTransactions, setDrillTransactions] = useState<Transaction[]>([]);
  const [selectedContext, setSelectedContext] = useState<GroupContextStat | null>(null);

  const trendChartRef = useRef<Chart | null>(null);

  const accountsMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );
  const categoriesMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );
  const groupsMap = useMemo(
    () => new Map(snapshot.groups.map((g) => [g.id, g])),
    [snapshot.groups]
  );

  const filteredTx = useMemo(
    () => snapshot.transactions.filter((t) => t.date >= startDate && t.date <= endDate),
    [snapshot.transactions, startDate, endDate]
  );

  const cashflow = useMemo(() => computeCashflowTotals(filteredTx), [filteredTx]);
  const sadaqahStats = useMemo(
    () =>
      computeSadaqahStats(
        snapshot.transactions,
        snapshot.sadaqahEntities,
        startDate,
        endDate
      ),
    [snapshot.transactions, snapshot.sadaqahEntities, startDate, endDate]
  );

  const rangeDays = Math.max(1, daysBetweenISO(startDate, endDate) + 1);
  const avgDailyExpense = Math.round(cashflow.expense / rangeDays);

  // Category & Group breakdown
  const categoryStats = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; color: string; amount: number; txs: Transaction[] }
    >();
    for (const tx of filteredTx) {
      if (classifyTransactionForCashflow(tx) !== 'expense') continue;
      const catId = tx.categoryId || 'uncat';
      const cat = categoriesMap.get(catId);
      const entry = map.get(catId) || {
        id: catId,
        name: cat?.name || 'من غير تصنيف',
        color: cat?.color || '#64748b',
        amount: 0,
        txs: [],
      };
      entry.amount += tx.amount;
      entry.txs.push(tx);
      map.set(catId, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [filteredTx, categoriesMap]);

  const groupContextStats = useMemo(
    () =>
      computeGroupContextStats(
        snapshot.transactions,
        snapshot.categories,
        snapshot.groups,
        startDate,
        endDate
      ),
    [snapshot.transactions, snapshot.categories, snapshot.groups, startDate, endDate]
  );

  const activeGroupContexts = useMemo(
    () => groupContextStats.filter((g) => g.income > 0 || g.expense > 0),
    [groupContextStats]
  );

  const groupStats = useMemo(
    () =>
      activeGroupContexts
        .filter((g) => g.expense > 0)
        .map((g) => ({
          id: g.groupId,
          name: g.name,
          color: g.color,
          amount: g.expense,
          txs: g.transactions.filter((t) => classifyTransactionForCashflow(t) === 'expense'),
        }))
        .sort((a, b) => b.amount - a.amount),
    [activeGroupContexts]
  );

  // Time bucket comparison (Daily / Weekly / Monthly / Annual)
  const comparisonBuckets = useMemo(() => {
    const bucketMap = new Map<
      string,
      { key: string; label: string; income: number; expense: number; txs: Transaction[] }
    >();
    for (const tx of snapshot.transactions) {
      const role = classifyTransactionForCashflow(tx);
      if (role === 'neutral') continue;
      let key = tx.date.slice(0, 7);
      let label = getMonthLabelArabic(key);
      if (grain === 'daily') {
        key = tx.date;
        const parts = tx.date.split('-');
        label = `${Number(parts[2])}/${Number(parts[1])}`;
      } else if (grain === 'annual') {
        key = tx.date.slice(0, 4);
        label = key;
      } else if (grain === 'weekly') {
        const d = new Date(tx.date);
        const day = d.getDay();
        const diffToSat = (day + 1) % 7;
        const sat = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diffToSat);
        key = `${sat.getFullYear()}-${String(sat.getMonth() + 1).padStart(2, '0')}-${String(sat.getDate()).padStart(2, '0')}`;
        label = `أسبوع ${sat.getDate()}/${sat.getMonth() + 1}`;
      }

      const b = bucketMap.get(key) || { key, label, income: 0, expense: 0, txs: [] };
      if (role === 'income') b.income += tx.amount;
      else b.expense += tx.amount;
      b.txs.push(tx);
      bucketMap.set(key, b);
    }
    return Array.from(bucketMap.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(grain === 'daily' ? -14 : -8);
  }, [snapshot.transactions, grain]);

  // Balance Timeline (تطور إجمالي الرصيد عبر الزمن)
  const balanceTimeline = useMemo(() => {
    const openingTotal = snapshot.accounts.reduce((s, a) => s + Math.trunc(a.openingBalance), 0);
    const activeAccIds = new Set(snapshot.accounts.map((a) => a.id));

    const netDeltaForTx = (tx: Transaction): number => {
      const amt = Math.trunc(tx.amount);
      switch (tx.kind) {
        case 'income':
        case 'debt_collect':
        case 'debt_borrow':
        case 'gamiya_payout':
          return activeAccIds.has(tx.accountId) ? amt : 0;
        case 'expense':
        case 'debt_lend':
        case 'debt_repay':
        case 'gamiya_installment':
        case 'sadaqah':
          return activeAccIds.has(tx.accountId) ? -amt : 0;
        case 'transfer':
        case 'savings_contribution': {
          let delta = 0;
          if (activeAccIds.has(tx.accountId)) delta -= amt;
          if (tx.toAccountId && activeAccIds.has(tx.toAccountId)) delta += amt;
          return delta;
        }
        case 'savings_withdrawal': {
          let delta = 0;
          if (activeAccIds.has(tx.accountId)) delta += amt;
          if (tx.toAccountId && activeAccIds.has(tx.toAccountId)) delta -= amt;
          return delta;
        }
        case 'reconciliation_adjustment':
          if (!activeAccIds.has(tx.accountId)) return 0;
          return tx.reconciliationDirection === 'in' ? amt : -amt;
      }
    };

    const sortedAll = [...snapshot.transactions].sort((a, b) =>
      `${a.date}T${a.time || '00:00'}`.localeCompare(`${b.date}T${b.time || '00:00'}`)
    );

    const byDate = new Map<string, number>();
    let running = openingTotal;
    for (const tx of sortedAll) {
      running += netDeltaForTx(tx);
      byDate.set(tx.date, running);
    }

    const points = Array.from(byDate.entries())
      .filter(([d]) => d >= startDate && d <= endDate)
      .slice(-20)
      .map(([d, bal]) => {
        const parts = d.split('-');
        return {
          date: d,
          label: `${Number(parts[2])}/${Number(parts[1])}`,
          balance: bal,
        };
      });

    return points;
  }, [snapshot.accounts, snapshot.transactions, startDate, endDate]);

  // Budget vs Actual (capped budgets)
  const budgetComparison = useMemo(
    () =>
      snapshot.budgets
        .map((b) => evaluateBudget(b, snapshot.transactions, snapshot.categories))
        .filter((ev) => ev.mode === 'cap'),
    [snapshot.budgets, snapshot.transactions, snapshot.categories]
  );

  // Chart configs
  const lineChartConfig = useMemo(
    () => ({
      type: 'line' as const,
      data: {
        labels: comparisonBuckets.map((b) => b.label),
        datasets: [
          {
            label: bi('اللي دخلك', 'الدخل', 'Income'),
            data: comparisonBuckets.map((b) => piastresToEGPNumber(b.income)),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.14)',
            tension: 0.3,
            fill: true,
          },
          {
            label: bi('اللي صرفته', 'المصروفات', 'Expenses'),
            data: comparisonBuckets.map((b) => piastresToEGPNumber(b.expense)),
            borderColor: '#f43f5e',
            backgroundColor: 'rgba(244, 63, 94, 0.12)',
            tension: 0.3,
            fill: true,
          },
          {
            label: bi('الصافي', 'الصافي', 'Net'),
            data: comparisonBuckets.map((b) => piastresToEGPNumber(b.income - b.expense)),
            borderColor: '#0f766e',
            borderDash: [5, 5],
            tension: 0.3,
            fill: false,
          },
        ],
      },
      options: { plugins: { legend: { position: 'top' as const } } },
    }),
    [comparisonBuckets, bi]
  );

  const balanceTimelineConfig = useMemo(
    () => ({
      type: 'line' as const,
      data: {
        labels: balanceTimeline.map((p) => p.label),
        datasets: [
          {
            label: `${bi('إجمالي الرصيد', 'إجمالي الرصيد', 'Total Balance')} (${currencyLabel})`,
            data: balanceTimeline.map((p) => piastresToEGPNumber(p.balance)),
            borderColor: '#0f766e',
            backgroundColor: 'rgba(15, 118, 110, 0.15)',
            tension: 0.3,
            fill: true,
          },
        ],
      },
      options: { plugins: { legend: { position: 'top' as const } } },
    }),
    [balanceTimeline, bi, currencyLabel]
  );

  const categoryPieConfig = useMemo(
    () => ({
      type: 'pie' as const,
      data: {
        labels: categoryStats.map((c) => c.name),
        datasets: [
          {
            data: categoryStats.map((c) => piastresToEGPNumber(c.amount)),
            backgroundColor: categoryStats.map((c) => c.color),
            borderWidth: 1,
          },
        ],
      },
      options: { plugins: { legend: { position: 'bottom' as const } } },
    }),
    [categoryStats]
  );

  const groupBarConfig = useMemo(
    () => ({
      type: 'bar' as const,
      data: {
        labels: groupStats.map((g) => g.name),
        datasets: [
          {
            label: 'المصاريف حسب المجموعة (ج.م)',
            data: groupStats.map((g) => piastresToEGPNumber(g.amount)),
            backgroundColor: groupStats.map((g) => g.color),
            borderRadius: 6,
          },
        ],
      },
      options: { plugins: { legend: { display: false } } },
    }),
    [groupStats]
  );

  const budgetBarConfig = useMemo(
    () => ({
      type: 'bar' as const,
      data: {
        labels: budgetComparison.map((b) => b.budget.name),
        datasets: [
          {
            label: 'الحد المحدد (الميزانية)',
            data: budgetComparison.map((b) => piastresToEGPNumber(b.budget.amount)),
            backgroundColor: '#94a3b8',
            borderRadius: 6,
          },
          {
            label: 'اللي اتصرف فعلاً',
            data: budgetComparison.map((b) => piastresToEGPNumber(b.spent)),
            backgroundColor: budgetComparison.map((b) =>
              b.status === 'exceeded' ? '#e11d48' : b.status === 'warning' ? '#f59e0b' : '#0f766e'
            ),
            borderRadius: 6,
          },
        ],
      },
      options: { plugins: { legend: { position: 'top' as const } } },
    }),
    [budgetComparison]
  );

  const buildReportData = (contextOverride?: GroupContextStat) => {
    if (contextOverride) {
      return {
        title: `تقرير سياق: ${contextOverride.name}`,
        periodLabel: `${formatDateArabic(startDate)} — ${formatDateArabic(endDate)}`,
        totalBalance: totalAccountsBalance,
        income: contextOverride.income,
        expense: contextOverride.expense,
        net: contextOverride.net,
        accounts: snapshot.accounts.map((a) => ({
          name: a.name,
          balance: accountBalances[a.id] ?? a.openingBalance,
        })),
        topCategories: contextOverride.expenseBreakdown.map((c) => ({
          name: c.name,
          amount: c.amount,
        })),
        transactions: contextOverride.transactions,
        accountsMap,
        categoriesMap,
      };
    }

    return {
      title: 'تقرير فلوسي المالي التفصيلي',
      periodLabel: `${formatDateArabic(startDate)} — ${formatDateArabic(endDate)}`,
      totalBalance: totalAccountsBalance,
      income: cashflow.income,
      expense: cashflow.expense,
      net: cashflow.net,
      accounts: snapshot.accounts.map((a) => ({
        name: a.name,
        balance: accountBalances[a.id] ?? a.openingBalance,
      })),
      topCategories: categoryStats.map((c) => ({ name: c.name, amount: c.amount })),
      transactions: filteredTx,
      accountsMap,
      categoriesMap,
    };
  };

  const handleExportChartPng = () => {
    const chart = trendChartRef.current;
    if (!chart) {
      exportReportAsPNG(buildReportData());
      return;
    }
    const url = chart.toBase64Image('image/png', 1);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feloosy-chart-${getTodayISO()}.png`;
    a.click();
    pushToast('success', 'اتحفظت صورة الرسم البياني بنجاح.');
  };

  return (
    <div className="space-y-6">
      {/* Date Range & Export Toolbar */}
      <div className="rounded-2xl bg-surface border border-hairline p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <label className="block text-[11px] text-muted mb-1">
              {bi('من تاريخ', 'من تاريخ', 'From')}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] text-muted mb-1">
              {bi('لحد تاريخ', 'إلى تاريخ', 'To')}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            />
          </div>
          <div className="flex items-end gap-1 pt-4">
            {[
              { id: 'this_month' as const, label: bi('الشهر ده', 'هذا الشهر', 'This Month') },
              { id: 'last_3_months' as const, label: bi('3 شهور', '3 أشهر', '3 Months') },
              { id: 'this_year' as const, label: bi('السنة دي', 'هذه السنة', 'This Year') },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const r = getPeriodRange(p.id, language);
                  setStartDate(r.start);
                  setEndDate(r.end);
                }}
                className="min-h-[40px] px-3 rounded-xl bg-subtle text-xs font-medium text-secondary hover:text-primary"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              exportReportAsPDF(buildReportData());
              pushToast('success', 'اتنزل التقرير بصيغة PDF.');
            }}
            className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4 text-rose-600" />
            <span>تصدير PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportReportAsPNG(buildReportData());
              pushToast('success', 'اتنزل ملخص التقرير كصورة PNG.');
            }}
            className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1.5"
          >
            <FileImage className="w-4 h-4 text-accent" />
            <span>صورة PNG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportTransactionsToXLSX(
                filteredTx,
                snapshot.accounts,
                snapshot.categories,
                snapshot.groups
              );
              pushToast('success', 'اتنزل ملف XLSX.');
            }}
            className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>XLSX</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportTransactionsToCSV(
                filteredTx,
                snapshot.accounts,
                snapshot.categories,
                snapshot.groups
              );
              pushToast('success', 'اتنزل ملف CSV مظبوط للعربي.');
            }}
            className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Analytics KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-surface border border-hairline p-4">
          <p className="text-xs text-muted">{bi('اللي دخلك في الفترة', 'إجمالي الدخل', 'Period Income')}</p>
          <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
            {fmt(cashflow.income)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface border border-hairline p-4">
          <p className="text-xs text-muted">{bi('اللي صرفته في الفترة', 'إجمالي المصروفات', 'Period Expenses')}</p>
          <p className="text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-1">
            {fmt(cashflow.expense)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface border border-hairline p-4">
          <p className="text-xs text-muted">{bi('الصافي', 'الصافي', 'Net')}</p>
          <p className="text-lg font-bold text-primary tabular-nums mt-1">
            {fmt(cashflow.net, { showSign: !amountsHidden })}
          </p>
        </div>
        <div className="rounded-2xl bg-surface border border-hairline p-4">
          <p className="text-xs text-muted">{bi('متوسط الصرف في اليوم', 'المتوسط اليومي', 'Daily Avg Spend')}</p>
          <p className="text-lg font-bold text-primary tabular-nums mt-1">
            {fmt(avgDailyExpense)}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-surface border border-hairline p-4">
          <p className="text-xs text-muted">{bi('أكتر حاجة صرفت عليها', 'أعلى فئة إنفاقاً', 'Top Category')}</p>
          <p className="text-sm font-bold text-primary truncate mt-1">
            {categoryStats[0]?.name || '—'}
          </p>
          <p className="text-xs text-rose-600 dark:text-rose-400 tabular-nums">
            {categoryStats[0] ? fmt(categoryStats[0].amount) : ''}
          </p>
        </div>
      </div>

      {/* Sadaqah Investment Analytics Card (when Sadaqah Wallet is enabled) */}
      {snapshot.preferences.sadaqahEnabled && (
        <section className="rounded-2xl tint-sadaqah p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <HandHeart className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-primary">
                  {t('sadaqahHeroTitle')}
                </h2>
                <p className="text-xs text-secondary">{t('sadaqahSubBadge')}</p>
              </div>
            </div>
            <div className="flex items-center gap-5">
              <div>
                <p className="text-[11px] text-secondary">{t('sadaqahTotalGiven')}</p>
                <p className="text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                  {fmt(sadaqahStats.totalGiven)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-secondary">{t('sadaqahIncomeShare')}</p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {sadaqahStats.percentOfIncome}%
                </p>
              </div>
            </div>
          </div>

          {sadaqahStats.perEntityStats.some((e) => e.total > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {sadaqahStats.perEntityStats
                .filter((e) => e.total > 0)
                .map((ent) => (
                  <div
                    key={ent.entityId}
                    className="rounded-xl bg-surface/80 border border-hairline px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: ent.color || '#b45309' }}
                      >
                        <AppIcon name={ent.icon} className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-semibold text-primary truncate">
                        {isEn ? ent.nameEn || ent.name : ent.name}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                      {fmt(ent.total)}
                    </span>
                  </div>
                ))}
            </div>
          )}

          {sadaqahStats.inactiveReminders.length > 0 && (
            <div className="rounded-xl bg-surface/75 border border-amber-400/40 px-3.5 py-2.5 flex items-center gap-2 text-xs text-secondary">
              <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
              <span>
                {bi(
                  `عدى أكتر من 30 يوم من آخر صدقة لـ: ${sadaqahStats.inactiveReminders
                    .slice(0, 2)
                    .map((r) => r.name)
                    .join('، ')}.`,
                  `مضى أكثر من 30 يوماً منذ آخر مساهمة في: ${sadaqahStats.inactiveReminders
                    .slice(0, 2)
                    .map((r) => r.name)
                    .join('، ')}.`,
                  `Over 30 days since your last gift to: ${sadaqahStats.inactiveReminders
                    .slice(0, 2)
                    .map((r) => r.nameEn || r.name)
                    .join(', ')}.`
                )}
              </span>
            </div>
          )}
        </section>
      )}

      {/* Comparison Line Chart */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-primary">مقارنة الدخل والمصاريف والصافي</h2>
            <p className="text-xs text-muted">دوس على أي نقطة في الرسم عشان تشوف عمليات الفترة دي.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-subtle rounded-xl">
              {([
                { id: 'daily', label: 'يومي' },
                { id: 'weekly', label: 'أسبوعي' },
                { id: 'monthly', label: 'شهري' },
                { id: 'annual', label: 'سنوي' },
              ] as const).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGrain(g.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium ${
                    grain === g.id ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportChartPng}
              className="min-h-[36px] px-3 rounded-xl border border-hairline text-xs text-secondary hover:bg-subtle"
              title="حفظ الرسم البياني كصورة PNG"
            >
              PNG
            </button>
          </div>
        </div>
        {comparisonBuckets.length === 0 ? (
          <p className="text-sm text-muted text-center py-10">مفيش بيانات كفاية للرسم البياني لسه.</p>
        ) : (
          <div className="relative">
            <ChartCanvas
              config={lineChartConfig}
              height={260}
              chartRefOut={trendChartRef}
              onElementClick={(idx) => {
                if (amountsHidden) return;
                const bucket = comparisonBuckets[idx];
                if (bucket) {
                  setDrillTitle(`عمليات: ${bucket.label}`);
                  setDrillTransactions(bucket.txs);
                }
              }}
            />
            {amountsHidden && (
              <div className="absolute inset-0 rounded-xl bg-surface/80 backdrop-blur-md flex flex-col items-center justify-center gap-2 z-10">
                <Eye className="w-5 h-5 text-muted" />
                <p className="text-xs font-medium text-secondary">الأرقام مخفية للخصوصية</p>
                <button
                  type="button"
                  onClick={() => void toggleAmountsVisibility()}
                  className="min-h-[36px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold"
                >
                  إظهار الأرقام
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Balance Timeline Chart */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-primary">تطور إجمالي الرصيد مع الوقت</h2>
          <p className="text-xs text-muted">
            بيوضح رصيد كل حساباتك مجتمعة كان كام في كل يوم خلال الفترة المختارة.
          </p>
        </div>
        {balanceTimeline.length === 0 ? (
          <p className="text-sm text-muted text-center py-8">مفيش حركة رصيد في الفترة دي.</p>
        ) : (
          <div className="relative">
            <ChartCanvas config={balanceTimelineConfig} height={220} />
            {amountsHidden && (
              <div className="absolute inset-0 rounded-xl bg-surface/80 backdrop-blur-md flex flex-col items-center justify-center gap-2 z-10">
                <Eye className="w-5 h-5 text-muted" />
                <p className="text-xs font-medium text-secondary">الأرقام مخفية للخصوصية</p>
                <button
                  type="button"
                  onClick={() => void toggleAmountsVisibility()}
                  className="min-h-[36px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold"
                >
                  إظهار الأرقام
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pie & Group Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-primary">الصرف حسب التصنيف</h2>
            <p className="text-xs text-muted">دوس على أي جزء عشان تشوف تفاصيل عملياته.</p>
          </div>
          {categoryStats.length === 0 ? (
            <p className="text-sm text-muted text-center py-12">مفيش مصاريف في الفترة دي.</p>
          ) : (
            <div className="relative">
              <ChartCanvas
                config={categoryPieConfig}
                height={250}
                onElementClick={(idx) => {
                  if (amountsHidden) return;
                  const cat = categoryStats[idx];
                  if (cat) {
                    setDrillTitle(`مصاريف تصنيف: ${cat.name}`);
                    setDrillTransactions(cat.txs);
                  }
                }}
              />
              {amountsHidden && (
                <div className="absolute inset-0 rounded-xl bg-surface/80 backdrop-blur-md flex flex-col items-center justify-center gap-2 z-10">
                  <Eye className="w-5 h-5 text-muted" />
                  <p className="text-xs font-medium text-secondary">الأرقام مخفية للخصوصية</p>
                  <button
                    type="button"
                    onClick={() => void toggleAmountsVisibility()}
                    className="min-h-[36px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold"
                  >
                    إظهار الأرقام
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-primary">الصرف حسب المجموعة</h2>
            <p className="text-xs text-muted">دوس على أي عمود عشان تشوف عمليات المجموعة دي.</p>
          </div>
          {groupStats.length === 0 ? (
            <p className="text-sm text-muted text-center py-12">مفيش مصاريف في الفترة دي.</p>
          ) : (
            <div className="relative">
              <ChartCanvas
                config={groupBarConfig}
                height={250}
                onElementClick={(idx) => {
                  if (amountsHidden) return;
                  const grp = groupStats[idx];
                  if (grp) {
                    setDrillTitle(`مصاريف مجموعة: ${grp.name}`);
                    setDrillTransactions(grp.txs);
                  }
                }}
              />
              {amountsHidden && (
                <div className="absolute inset-0 rounded-xl bg-surface/80 backdrop-blur-md flex flex-col items-center justify-center gap-2 z-10">
                  <Eye className="w-5 h-5 text-muted" />
                  <p className="text-xs font-medium text-secondary">الأرقام مخفية للخصوصية</p>
                  <button
                    type="button"
                    onClick={() => void toggleAmountsVisibility()}
                    className="min-h-[36px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold"
                  >
                    إظهار الأرقام
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Contexts & Groups Comparison Section (البيت / الشغل / شخصي) */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-primary flex items-center gap-2">
              <Layers className="w-4 h-4 text-accent" />
              <span>تحليل السياقات والمجموعات (البيت / الشغل / شخصي)</span>
            </h2>
            <p className="text-xs text-muted mt-0.5">
              مقارنة واضحة لكل مجموعة: صرفت كام، دخّلت كام، والصافي. اضغط على أي مجموعة عشان تشوف تفصيل تصنيفاتها وتصدر تقريرها.
            </p>
          </div>
        </div>

        {activeGroupContexts.length === 0 ? (
          <p className="text-sm text-muted text-center py-8">
            مفيش عمليات مصروف أو دخل مسجلة في الفترة دي لسه.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {activeGroupContexts.map((ctx) => (
              <button
                key={ctx.groupId}
                type="button"
                onClick={() => setSelectedContext(ctx)}
                className="rounded-2xl bg-subtle/70 hover:bg-subtle border border-hairline p-4 text-right space-y-3 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: ctx.color }}
                    >
                      <AppIcon name={ctx.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-primary truncate">{ctx.name}</h3>
                      <p className="text-[11px] text-muted tabular-nums">
                        {ctx.expenseCount + ctx.incomeCount} عملية
                      </p>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-muted shrink-0" />
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-surface p-2">
                    <p className="text-[10px] text-muted">الدخل</p>
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {fmt(ctx.income)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface p-2">
                    <p className="text-[10px] text-muted">المصاريف</p>
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                      {fmt(ctx.expense)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface p-2">
                    <p className="text-[10px] text-muted">الصافي</p>
                    <p
                      className={`text-xs font-bold tabular-nums mt-0.5 ${
                        ctx.net >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {fmt(ctx.net, { showSign: !amountsHidden })}
                    </p>
                  </div>
                </div>

                {ctx.expenseBreakdown.length > 0 && (
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-surface overflow-hidden flex">
                      {ctx.expenseBreakdown.map((item) => (
                        <div
                          key={item.categoryId}
                          style={{
                            width: `${Math.max(4, item.percentage)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-muted truncate">
                      أبرز الصرف:{' '}
                      {ctx.expenseBreakdown
                        .slice(0, 3)
                        .map((c) => `${c.name} (${c.percentage}%)`)
                        .join(' · ')}
                    </p>
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Budget vs Actual Chart */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3">
        <h2 className="text-sm font-bold text-primary">الميزانية المحددة قصاد الصرف الفعلي</h2>
        {budgetComparison.length === 0 ? (
          <p className="text-sm text-muted text-center py-8">
            مفيش ميزانيات بسقف محدد لسه عشان نقارنها.
          </p>
        ) : (
          <div className="relative">
            <ChartCanvas config={budgetBarConfig} height={240} />
            {amountsHidden && (
              <div className="absolute inset-0 rounded-xl bg-surface/80 backdrop-blur-md flex flex-col items-center justify-center gap-2 z-10">
                <Eye className="w-5 h-5 text-muted" />
                <p className="text-xs font-medium text-secondary">الأرقام مخفية للخصوصية</p>
                <button
                  type="button"
                  onClick={() => void toggleAmountsVisibility()}
                  className="min-h-[36px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold"
                >
                  إظهار الأرقام
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Selected Group / Context Detail & Export Modal */}
      <ModalSheet
        open={!!selectedContext}
        onClose={() => setSelectedContext(null)}
        title={selectedContext ? `تفصيل سياق: ${selectedContext.name}` : ''}
        maxWidth="max-w-2xl"
      >
        {selectedContext && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-muted">
              <span>
                الفترة: {formatDateArabic(startDate)} — {formatDateArabic(endDate)}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    exportReportAsPDF(
                      buildReportData(selectedContext),
                      `feloosy-${selectedContext.name}-${getTodayISO()}.pdf`
                    );
                    pushToast('success', `اتنزل تقرير "${selectedContext.name}" بصيغة PDF.`);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5 text-rose-600" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportReportAsPNG(
                      buildReportData(selectedContext),
                      `feloosy-${selectedContext.name}-${getTodayISO()}.png`
                    );
                    pushToast('success', `اتنزلت صورة تقرير "${selectedContext.name}".`);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1"
                >
                  <FileImage className="w-3.5 h-3.5 text-accent" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportTransactionsToXLSX(
                      selectedContext.transactions,
                      snapshot.accounts,
                      snapshot.categories,
                      snapshot.groups,
                      `feloosy-${selectedContext.name}-${getTodayISO()}.xlsx`
                    );
                    pushToast('success', `اتنزل ملف Excel لـ "${selectedContext.name}".`);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>XLSX</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportTransactionsToCSV(
                      selectedContext.transactions,
                      snapshot.accounts,
                      snapshot.categories,
                      snapshot.groups,
                      `feloosy-${selectedContext.name}-${getTodayISO()}.csv`
                    );
                    pushToast('success', `اتنزل ملف CSV لـ "${selectedContext.name}".`);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* 3-Metric Summary */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-subtle p-3">
                <p className="text-[11px] text-muted">إجمالي الدخل</p>
                <p className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  {fmt(selectedContext.income)}
                </p>
              </div>
              <div className="rounded-xl bg-subtle p-3">
                <p className="text-[11px] text-muted">إجمالي المصاريف</p>
                <p className="text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                  {fmt(selectedContext.expense)}
                </p>
              </div>
              <div className="rounded-xl bg-subtle p-3">
                <p className="text-[11px] text-muted">الصافي</p>
                <p
                  className={`text-base font-bold tabular-nums mt-0.5 ${
                    selectedContext.net >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {fmt(selectedContext.net, { showSign: !amountsHidden })}
                </p>
              </div>
            </div>

            {/* Expense Breakdown inside this group */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-secondary">
                توزيع مصاريف «{selectedContext.name}» حسب التصنيفات
              </h4>
              {selectedContext.expenseBreakdown.length === 0 ? (
                <p className="text-xs text-muted py-3">مفيش مصاريف في المجموعة دي خلال الفترة.</p>
              ) : (
                <div className="space-y-2.5">
                  {selectedContext.expenseBreakdown.map((item) => (
                    <button
                      key={item.categoryId}
                      type="button"
                      onClick={() => {
                        setSelectedContext(null);
                        setDrillTitle(`${selectedContext.name} · ${item.name}`);
                        setDrillTransactions(item.transactions);
                      }}
                      className="w-full text-right rounded-xl bg-subtle/70 hover:bg-subtle p-3 space-y-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 font-semibold text-primary">
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-white"
                            style={{ backgroundColor: item.color }}
                          >
                            <AppIcon name={item.icon} className="w-3.5 h-3.5" />
                          </span>
                          <span>{item.name}</span>
                          <span className="text-[11px] font-normal text-muted">
                            ({item.count} عملية)
                          </span>
                        </span>
                        <span className="font-bold text-primary tabular-nums">
                          {fmt(item.amount)} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-surface overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Income Breakdown if any */}
            {selectedContext.incomeBreakdown.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-secondary">
                  مصادر دخل «{selectedContext.name}»
                </h4>
                <div className="space-y-1.5">
                  {selectedContext.incomeBreakdown.map((item) => (
                    <div
                      key={item.categoryId}
                      className="rounded-xl bg-subtle/50 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-primary">
                        {item.name} ({item.count} عملية)
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {amountsHidden ? fmt(item.amount) : `+${fmt(item.amount)}`} ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </ModalSheet>

      {/* Drill-down Modal */}
      <ModalSheet
        open={!!drillTitle}
        onClose={() => setDrillTitle(null)}
        title={drillTitle || ''}
        maxWidth="max-w-xl"
      >
        {drillTransactions.length === 0 ? (
          <p className="text-sm text-muted text-center py-4">مفيش عمليات.</p>
        ) : (
          <div className="divide-y divide-hairline">
            {drillTransactions.map((tx) => {
              const acc = accountsMap.get(tx.accountId);
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => {
                    setDrillTitle(null);
                    onEditTransaction(tx);
                  }}
                  className="w-full py-3 flex items-center justify-between gap-3 text-right hover:bg-subtle/60 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-primary truncate">
                      {tx.notes || getTransactionKindLabelArabic(tx.kind)}
                    </p>
                    <p className="text-xs text-muted">
                      {acc?.name || 'حساب'} · {formatDateArabic(tx.date)}
                    </p>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-primary shrink-0">
                    {fmt(tx.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </ModalSheet>
    </div>
  );
};
