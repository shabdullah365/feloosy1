import type {
  Account,
  AccountReconciliation,
  AppNotification,
  AppPreferences,
  Budget,
  Category,
  Debt,
  Gamiya,
  GroupItem,
  Piastres,
  RecurringBill,
  SadaqahEntity,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { formatPiastres } from '../utils/currency';
import {
  daysBetweenISO,
  getCurrentMonthRange,
  getCurrentWeekRange,
  getTodayISO,
} from '../utils/date';

/**
 * Computes exact account balance in integer piastres from openingBalance + all ledger transactions.
 * Guarantees balance consistency after any add, edit, delete, transfer, loan, savings, or reconciliation.
 */
export function computeAccountBalance(account: Account, transactions: Transaction[]): Piastres {
  let balance = Math.trunc(account.openingBalance);

  for (const tx of transactions) {
    const amt = Math.trunc(tx.amount);
    switch (tx.kind) {
      case 'income':
      case 'debt_collect':
      case 'debt_borrow':
      case 'savings_withdrawal':
      case 'gamiya_payout':
        if (tx.accountId === account.id) balance += amt;
        if (tx.kind === 'savings_withdrawal' && tx.toAccountId === account.id) balance -= amt;
        break;

      case 'expense':
      case 'debt_lend':
      case 'debt_repay':
      case 'gamiya_installment':
      case 'sadaqah':
        if (tx.accountId === account.id) balance -= amt;
        break;

      case 'transfer':
      case 'savings_contribution':
        if (tx.accountId === account.id) balance -= amt;
        if (tx.toAccountId === account.id) balance += amt;
        break;

      case 'reconciliation_adjustment':
        if (tx.accountId === account.id) {
          if (tx.reconciliationDirection === 'in') balance += amt;
          else balance -= amt;
        }
        break;
    }
  }

  return balance;
}

export function computeAllAccountBalances(
  accounts: Account[],
  transactions: Transaction[]
): Record<string, Piastres> {
  const map: Record<string, Piastres> = {};
  for (const acc of accounts) {
    map[acc.id] = Math.trunc(acc.openingBalance);
  }

  for (const tx of transactions) {
    const amt = Math.trunc(tx.amount);
    switch (tx.kind) {
      case 'income':
      case 'debt_collect':
      case 'debt_borrow':
      case 'gamiya_payout':
        if (map[tx.accountId] !== undefined) map[tx.accountId] += amt;
        break;

      case 'expense':
      case 'debt_lend':
      case 'debt_repay':
      case 'gamiya_installment':
      case 'sadaqah':
        if (map[tx.accountId] !== undefined) map[tx.accountId] -= amt;
        break;

      case 'transfer':
      case 'savings_contribution':
        if (map[tx.accountId] !== undefined) map[tx.accountId] -= amt;
        if (tx.toAccountId && map[tx.toAccountId] !== undefined) map[tx.toAccountId] += amt;
        break;

      case 'savings_withdrawal':
        if (map[tx.accountId] !== undefined) map[tx.accountId] += amt;
        if (tx.toAccountId && map[tx.toAccountId] !== undefined) map[tx.toAccountId] -= amt;
        break;

      case 'reconciliation_adjustment':
        if (map[tx.accountId] !== undefined) {
          map[tx.accountId] += tx.reconciliationDirection === 'in' ? amt : -amt;
        }
        break;
    }
  }

  return map;
}

export function classifyTransactionForCashflow(
  tx: Transaction
): 'income' | 'expense' | 'neutral' {
  switch (tx.kind) {
    case 'income':
      return 'income';
    case 'expense':
      return 'expense';
    case 'reconciliation_adjustment':
      if (
        tx.reconciliationReason === 'missing_income' ||
        tx.reconciliationReason === 'refund' ||
        tx.reconciliationReason === 'deposit'
      ) {
        return 'income';
      }
      if (
        tx.reconciliationReason === 'missing_expense' ||
        tx.reconciliationReason === 'withdrawal'
      ) {
        return 'expense';
      }
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function computeCashflowTotals(
  transactions: Transaction[],
  startDate?: string,
  endDate?: string
): { income: Piastres; expense: Piastres; net: Piastres } {
  let income = 0;
  let expense = 0;

  for (const tx of transactions) {
    if (startDate && tx.date < startDate) continue;
    if (endDate && tx.date > endDate) continue;
    const role = classifyTransactionForCashflow(tx);
    if (role === 'income') income += Math.trunc(tx.amount);
    else if (role === 'expense') expense += Math.trunc(tx.amount);
  }

  return {
    income,
    expense,
    net: income - expense,
  };
}

export interface SadaqahEntityStat {
  entityId: string;
  name: string;
  nameEn?: string;
  icon: string;
  color: string;
  total: Piastres;
  count: number;
  lastDonationDate?: string;
  daysSinceLastDonation?: number;
}

export interface SadaqahSummaryStats {
  totalGiven: Piastres;
  totalIncome: Piastres;
  percentOfIncome: number;
  donationsCount: number;
  recentDonations: Transaction[];
  perEntityStats: SadaqahEntityStat[];
  inactiveReminders: SadaqahEntityStat[];
}

export function computeSadaqahStats(
  transactions: Transaction[],
  entities: SadaqahEntity[],
  startDate?: string,
  endDate?: string
): SadaqahSummaryStats {
  const today = getTodayISO();
  let totalGiven = 0;
  let totalIncome = 0;
  const recentDonations: Transaction[] = [];

  const entityStatsMap = new Map<
    string,
    {
      entityId: string;
      name: string;
      nameEn?: string;
      icon: string;
      color: string;
      total: Piastres;
      count: number;
      lastDonationDate?: string;
    }
  >();

  for (const e of entities) {
    entityStatsMap.set(e.id, {
      entityId: e.id,
      name: e.name,
      nameEn: e.nameEn,
      icon: e.icon,
      color: e.color,
      total: 0,
      count: 0,
    });
  }

  for (const tx of transactions) {
    // Track overall lastDonationDate across all dates per entity for >30 day gentle reminders
    if (tx.kind === 'sadaqah' && tx.sadaqahEntityId) {
      const target = entityStatsMap.get(tx.sadaqahEntityId);
      if (target && (!target.lastDonationDate || tx.date > target.lastDonationDate)) {
        target.lastDonationDate = tx.date;
      }
    }

    if (startDate && tx.date < startDate) continue;
    if (endDate && tx.date > endDate) continue;

    if (classifyTransactionForCashflow(tx) === 'income') {
      totalIncome += Math.trunc(tx.amount);
    }

    if (tx.kind === 'sadaqah') {
      const amt = Math.trunc(tx.amount);
      totalGiven += amt;
      recentDonations.push(tx);

      const eid = tx.sadaqahEntityId || 'sad_general';
      const existing = entityStatsMap.get(eid) || {
        entityId: eid,
        name: tx.person || tx.notes || 'صدقة عامة',
        nameEn: tx.person || 'General Sadaqah',
        icon: 'hand-heart',
        color: '#b45309',
        total: 0,
        count: 0,
      };
      existing.total += amt;
      existing.count += 1;
      if (!existing.lastDonationDate || tx.date > existing.lastDonationDate) {
        existing.lastDonationDate = tx.date;
      }
      entityStatsMap.set(eid, existing);
    }
  }

  const perEntityStats: SadaqahEntityStat[] = Array.from(entityStatsMap.values())
    .map((item) => ({
      ...item,
      daysSinceLastDonation: item.lastDonationDate
        ? Math.max(0, daysBetweenISO(item.lastDonationDate, today))
        : undefined,
    }))
    .sort((a, b) => b.total - a.total || b.count - a.count);

  const inactiveReminders = perEntityStats.filter(
    (item) => item.lastDonationDate && (item.daysSinceLastDonation ?? 0) > 30
  );

  const percentOfIncome =
    totalIncome > 0 ? Math.round(((totalGiven * 100) / totalIncome) * 10) / 10 : 0;

  return {
    totalGiven,
    totalIncome,
    percentOfIncome,
    donationsCount: recentDonations.length,
    recentDonations,
    perEntityStats,
    inactiveReminders,
  };
}

export interface BudgetCategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amount: Piastres;
  percentage: number;
  count: number;
}

export interface BudgetEvaluation {
  budget: Budget;
  mode: 'track' | 'cap';
  spent: Piastres;
  incomeTotal: Piastres;
  netAmount: Piastres;
  hasIncomeContext: boolean;
  remaining: Piastres;
  percentage: number;
  dailyAverage: Piastres;
  projectedTotal: Piastres;
  suggestedCap: Piastres;
  daysInPeriod: number;
  elapsedDays: number;
  rangeStart: string;
  rangeEnd: string;
  periodKey: string;
  status: 'ok' | 'warning' | 'exceeded' | 'tracking';
  linkedTransactions: Transaction[];
  categoryBreakdown: BudgetCategoryBreakdownItem[];
}

export function doesTransactionMatchBudgetScope(budget: Budget, tx: Transaction): boolean {
  const manualIds = new Set(budget.manualTransactionIds || []);
  if (manualIds.has(tx.id)) return true;

  const catIds = new Set(
    budget.categoryIds?.length
      ? budget.categoryIds
      : budget.categoryId
        ? [budget.categoryId]
        : []
  );
  const subIds = new Set(
    budget.subcategoryIds?.length
      ? budget.subcategoryIds
      : budget.subcategoryId
        ? [budget.subcategoryId]
        : []
  );

  if (budget.scopeType === 'group') {
    return Boolean(budget.groupId && tx.groupId === budget.groupId);
  }
  if (budget.scopeType === 'category') {
    return Boolean(tx.categoryId && catIds.has(tx.categoryId));
  }
  if (budget.scopeType === 'subcategory') {
    return Boolean(tx.subcategoryId && subIds.has(tx.subcategoryId));
  }
  // 'multi' scope: supports group +/or multiple categories & subcategories
  const hasCatFilters = catIds.size > 0 || subIds.size > 0;
  const catMatch =
    (tx.categoryId ? catIds.has(tx.categoryId) : false) ||
    (tx.subcategoryId ? subIds.has(tx.subcategoryId) : false);
  if (budget.groupId && hasCatFilters) {
    return tx.groupId === budget.groupId && catMatch;
  }
  if (budget.groupId) {
    return tx.groupId === budget.groupId;
  }
  return catMatch;
}

export function evaluateBudget(
  budget: Budget,
  transactions: Transaction[],
  categories: Category[] = []
): BudgetEvaluation {
  const today = getTodayISO();
  let rangeStart = budget.startDate || today;
  let rangeEnd = budget.endDate || today;
  let periodKey = `c:${rangeStart}:${rangeEnd}`;

  if (budget.periodType === 'weekly') {
    const w = getCurrentWeekRange();
    rangeStart = w.start;
    rangeEnd = w.end;
    periodKey = w.key;
  } else if (budget.periodType === 'monthly') {
    const m = getCurrentMonthRange();
    rangeStart = m.start;
    rangeEnd = m.end;
    periodKey = m.key;
  }

  const mode = budget.mode || (budget.amount > 0 ? 'cap' : 'track');
  const daysInPeriod = Math.max(1, daysBetweenISO(rangeStart, rangeEnd) + 1);
  const elapsedDays =
    today < rangeStart
      ? 0
      : today > rangeEnd
        ? daysInPeriod
        : Math.max(1, daysBetweenISO(rangeStart, today) + 1);

  let spent = 0;
  let incomeTotal = 0;
  let hasGroupIncomeHistory = false;
  const linkedTransactions: Transaction[] = [];
  const monthlyScopeTotals = new Map<string, number>();

  for (const tx of transactions) {
    const role = classifyTransactionForCashflow(tx);
    if (role === 'neutral') continue;

    if (budget.groupId && tx.groupId === budget.groupId && role === 'income') {
      hasGroupIncomeHistory = true;
      if (tx.date >= rangeStart && tx.date <= rangeEnd) {
        incomeTotal += Math.trunc(tx.amount);
      }
    }

    if (role !== 'expense') continue;

    const matchesScope = doesTransactionMatchBudgetScope(budget, tx);
    if (!matchesScope) continue;

    // Accumulate historical monthly totals for smart cap suggestions
    const ym = tx.date.slice(0, 7);
    monthlyScopeTotals.set(ym, (monthlyScopeTotals.get(ym) || 0) + Math.trunc(tx.amount));

    if (tx.date >= rangeStart && tx.date <= rangeEnd) {
      spent += Math.trunc(tx.amount);
      linkedTransactions.push(tx);
    }
  }

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const breakdownMap = new Map<string, BudgetCategoryBreakdownItem>();
  for (const tx of linkedTransactions) {
    const cid = tx.categoryId || 'uncat';
    const cat = catMap.get(cid);
    const prev = breakdownMap.get(cid) || {
      categoryId: cid,
      name: cat?.name || 'من غير تصنيف',
      color: cat?.color || '#64748b',
      icon: cat?.icon || 'layers',
      amount: 0,
      percentage: 0,
      count: 0,
    };
    prev.amount += Math.trunc(tx.amount);
    prev.count += 1;
    breakdownMap.set(cid, prev);
  }
  const categoryBreakdown = Array.from(breakdownMap.values())
    .map((item) => ({
      ...item,
      percentage: spent > 0 ? Math.round((item.amount * 100) / spent) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const dailyAverage = elapsedDays > 0 ? Math.round(spent / elapsedDays) : 0;
  const projectedTotal = Math.round(dailyAverage * daysInPeriod);

  let historicalAvg = 0;
  if (monthlyScopeTotals.size >= 2) {
    const sumMonths = Array.from(monthlyScopeTotals.values()).reduce((s, v) => s + v, 0);
    historicalAvg = Math.round(sumMonths / monthlyScopeTotals.size);
  }
  const rawSuggested =
    budget.periodType === 'monthly' && historicalAvg > 0
      ? Math.max(historicalAvg, projectedTotal)
      : Math.max(spent, projectedTotal);
  const suggestedCap =
    rawSuggested >= 10000
      ? Math.ceil(rawSuggested / 5000) * 5000
      : rawSuggested;

  const limit = Math.trunc(budget.amount);
  const remaining = mode === 'track' ? 0 : limit - spent;
  const percentage = mode === 'track' ? 0 : limit > 0 ? Math.round((spent * 100) / limit) : 0;
  const status: BudgetEvaluation['status'] =
    mode === 'track'
      ? 'tracking'
      : percentage >= 100
        ? 'exceeded'
        : percentage >= 80
          ? 'warning'
          : 'ok';

  return {
    budget,
    mode,
    spent,
    incomeTotal,
    netAmount: incomeTotal - spent,
    hasIncomeContext: incomeTotal > 0 || hasGroupIncomeHistory,
    remaining,
    percentage,
    dailyAverage,
    projectedTotal,
    suggestedCap,
    daysInPeriod,
    elapsedDays,
    rangeStart,
    rangeEnd,
    periodKey,
    status,
    linkedTransactions,
    categoryBreakdown,
  };
}

export interface GroupContextCategoryDetail {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amount: Piastres;
  percentage: number;
  count: number;
  transactions: Transaction[];
}

export interface GroupContextStat {
  groupId: string;
  name: string;
  color: string;
  icon: string;
  income: Piastres;
  expense: Piastres;
  net: Piastres;
  incomeCount: number;
  expenseCount: number;
  expenseBreakdown: GroupContextCategoryDetail[];
  incomeBreakdown: GroupContextCategoryDetail[];
  transactions: Transaction[];
}

export function computeGroupContextStats(
  transactions: Transaction[],
  categories: Category[],
  groups: GroupItem[],
  startDate?: string,
  endDate?: string
): GroupContextStat[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const grpMap = new Map(groups.map((g) => [g.id, g]));

  interface MutableStat {
    groupId: string;
    name: string;
    color: string;
    icon: string;
    income: Piastres;
    expense: Piastres;
    incomeCount: number;
    expenseCount: number;
    expByCat: Map<string, GroupContextCategoryDetail>;
    incByCat: Map<string, GroupContextCategoryDetail>;
    transactions: Transaction[];
  }

  const statsMap = new Map<string, MutableStat>();
  for (const g of groups) {
    statsMap.set(g.id, {
      groupId: g.id,
      name: g.name,
      color: g.color,
      icon: g.icon,
      income: 0,
      expense: 0,
      incomeCount: 0,
      expenseCount: 0,
      expByCat: new Map(),
      incByCat: new Map(),
      transactions: [],
    });
  }

  for (const tx of transactions) {
    if (startDate && tx.date < startDate) continue;
    if (endDate && tx.date > endDate) continue;
    const role = classifyTransactionForCashflow(tx);
    if (role === 'neutral') continue;

    const gid = tx.groupId && grpMap.has(tx.groupId) ? tx.groupId : 'ungrp';
    let entry = statsMap.get(gid);
    if (!entry) {
      entry = {
        groupId: 'ungrp',
        name: 'من غير مجموعة',
        color: '#94a3b8',
        icon: 'layers',
        income: 0,
        expense: 0,
        incomeCount: 0,
        expenseCount: 0,
        expByCat: new Map(),
        incByCat: new Map(),
        transactions: [],
      };
      statsMap.set('ungrp', entry);
    }

    const amt = Math.trunc(tx.amount);
    entry.transactions.push(tx);

    const cid = tx.categoryId || 'uncat';
    const cat = catMap.get(cid);
    const targetMap = role === 'income' ? entry.incByCat : entry.expByCat;
    const catDetail = targetMap.get(cid) || {
      categoryId: cid,
      name: cat?.name || 'من غير تصنيف',
      color: cat?.color || '#64748b',
      icon: cat?.icon || 'layers',
      amount: 0,
      percentage: 0,
      count: 0,
      transactions: [],
    };
    catDetail.amount += amt;
    catDetail.count += 1;
    catDetail.transactions.push(tx);
    targetMap.set(cid, catDetail);

    if (role === 'income') {
      entry.income += amt;
      entry.incomeCount += 1;
    } else {
      entry.expense += amt;
      entry.expenseCount += 1;
    }
  }

  return Array.from(statsMap.values())
    .filter((s) => s.income > 0 || s.expense > 0 || s.groupId !== 'ungrp')
    .map((s) => ({
      groupId: s.groupId,
      name: s.name,
      color: s.color,
      icon: s.icon,
      income: s.income,
      expense: s.expense,
      net: s.income - s.expense,
      incomeCount: s.incomeCount,
      expenseCount: s.expenseCount,
      expenseBreakdown: Array.from(s.expByCat.values())
        .map((c) => ({
          ...c,
          percentage: s.expense > 0 ? Math.round((c.amount * 100) / s.expense) : 0,
        }))
        .sort((a, b) => b.amount - a.amount),
      incomeBreakdown: Array.from(s.incByCat.values())
        .map((c) => ({
          ...c,
          percentage: s.income > 0 ? Math.round((c.amount * 100) / s.income) : 0,
        }))
        .sort((a, b) => b.amount - a.amount),
      transactions: s.transactions,
    }))
    .sort((a, b) => b.expense + b.income - (a.expense + a.income));
}

export interface NotificationGenerationContext {
  transactions: Transaction[];
  budgets: Budget[];
  bills: RecurringBill[];
  debts: Debt[];
  savingsGoals: SavingsGoal[];
  gamiyat?: Gamiya[];
  reconciliations: AccountReconciliation[];
  accounts: Account[];
  categories: Category[];
  groups: GroupItem[];
  preferences: AppPreferences;
  existingNotifications: AppNotification[];
}

/**
 * Generates and reconciles internal notifications locally in Egyptian Colloquial Arabic.
 */
export function syncInternalNotifications(ctx: NotificationGenerationContext): AppNotification[] {
  const today = getTodayISO();
  const nowISO = new Date().toISOString();
  const existingByEventKey = new Map<string, AppNotification>();
  for (const n of ctx.existingNotifications) {
    existingByEventKey.set(n.eventKey, n);
  }

  const generated: AppNotification[] = [];

  const upsertNotif = (
    eventKey: string,
    draft: Omit<AppNotification, 'id' | 'eventKey' | 'date' | 'read' | 'dismissed'>
  ) => {
    const prev = existingByEventKey.get(eventKey);
    if (prev) {
      generated.push({
        ...prev,
        ...draft,
        resolved: false,
      });
    } else {
      generated.push({
        id: `notif_${eventKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        eventKey,
        date: nowISO,
        read: false,
        dismissed: false,
        resolved: false,
        ...draft,
      });
    }
  };

  // 1. Bills & Recurring Transactions
  for (const bill of ctx.bills) {
    if (bill.status === 'paid' || bill.status === 'skipped') continue;
    const diff = daysBetweenISO(today, bill.nextDueDate);
    if (diff < 0) {
      const eventKey = `bill_overdue:${bill.id}:${bill.nextDueDate}`;
      upsertNotif(eventKey, {
        category: bill.isBill ? 'overdue_bill' : 'recurring_upcoming',
        priority: 'high',
        title: bill.isBill ? `فاتورة متأخرة: ${bill.title}` : `عملية متكررة فات ميعادها: ${bill.title}`,
        description: `ميعادها كان (${bill.nextDueDate}) بمبلغ ${formatPiastres(bill.amount)}. متنساش تسجلها لما تدفعها.`,
        targetTab: 'more',
        targetSubView: 'bills',
        targetRecordId: bill.id,
      });
    } else if (diff <= 3) {
      const eventKey = `bill_upcoming:${bill.id}:${bill.nextDueDate}`;
      upsertNotif(eventKey, {
        category: bill.isBill ? 'upcoming_bill' : 'recurring_upcoming',
        priority: diff === 0 ? 'high' : 'medium',
        title: bill.isBill
          ? diff === 0
            ? `فاتورة مستحقة النهاردة: ${bill.title}`
            : `فاتورة قربت: ${bill.title}`
          : `عملية متكررة قربت: ${bill.title}`,
        description:
          diff === 0
            ? `ميعادها النهاردة بمبلغ ${formatPiastres(bill.amount)}.`
            : `ميعادها بعد ${diff} يوم (${bill.nextDueDate}) بمبلغ ${formatPiastres(bill.amount)}.`,
        targetTab: 'more',
        targetSubView: 'bills',
        targetRecordId: bill.id,
      });
    }
  }

  // 2. Debts (owed to user & owed by user)
  for (const debt of ctx.debts) {
    if (debt.status === 'settled' || debt.remainingAmount <= 0 || !debt.dueDate) continue;
    const diff = daysBetweenISO(today, debt.dueDate);
    if (diff <= 3) {
      const isReceivable = debt.direction === 'owed_to_me';
      const overdue = diff < 0;
      const eventKey = `debt_due:${debt.id}:${debt.dueDate}:${overdue ? 'over' : 'soon'}`;
      upsertNotif(eventKey, {
        category: isReceivable ? 'debt_collection' : 'debt_repayment',
        priority: overdue || diff === 0 ? 'high' : 'medium',
        title: isReceivable
          ? overdue
            ? `متأخر تحصيل فلوسك من ${debt.person}`
            : `قرب ميعاد تحصيل فلوسك من ${debt.person}`
          : overdue
            ? `متأخر سداد فلوس ${debt.person}`
            : `قرب ميعاد سداد فلوس ${debt.person}`,
        description: `الباقي ${formatPiastres(debt.remainingAmount)} · الميعاد ${debt.dueDate}.`,
        targetTab: 'more',
        targetSubView: 'debts',
        targetRecordId: debt.id,
      });
    }
  }

  // 3. Budgets (80% warning & 100% exceeded — only for Capped budgets)
  for (const budget of ctx.budgets) {
    const evalRes = evaluateBudget(budget, ctx.transactions, ctx.categories);
    if (evalRes.mode === 'track' || evalRes.status === 'tracking') continue;
    if (evalRes.status === 'exceeded') {
      const eventKey = `budget_exceeded:${budget.id}:${evalRes.periodKey}`;
      upsertNotif(eventKey, {
        category: 'budget_exceeded',
        priority: 'high',
        title: `تعديت ميزانية: ${budget.name}`,
        description: `صرفت ${formatPiastres(evalRes.spent)} من أصل ${formatPiastres(budget.amount)} (${evalRes.percentage}%).`,
        targetTab: 'more',
        targetSubView: 'budgets',
        targetRecordId: budget.id,
      });
    } else if (evalRes.status === 'warning') {
      const eventKey = `budget_80:${budget.id}:${evalRes.periodKey}`;
      upsertNotif(eventKey, {
        category: 'budget_warning',
        priority: 'medium',
        title: `قربت تخلص ميزانية: ${budget.name}`,
        description: `استهلكت ${evalRes.percentage}% (${formatPiastres(evalRes.spent)} من ${formatPiastres(budget.amount)}).`,
        targetTab: 'more',
        targetSubView: 'budgets',
        targetRecordId: budget.id,
      });
    }
  }

  // 4. Savings Goal Milestones (25%, 50%, 75%, 100%)
  for (const goal of ctx.savingsGoals) {
    if (goal.targetAmount <= 0) continue;
    const pct = Math.floor((goal.savedAmount * 100) / goal.targetAmount);
    const milestones = [100, 75, 50, 25];
    const hit = milestones.find((m) => pct >= m);
    if (hit) {
      const eventKey = `savings_milestone:${goal.id}:${hit}`;
      upsertNotif(eventKey, {
        category: 'savings_milestone',
        priority: hit === 100 ? 'medium' : 'low',
        title:
          hit === 100
            ? `مبروك! حققت هدف الادخار: ${goal.name}`
            : `إنجاز جديد في هدف: ${goal.name} (${hit}%)`,
        description: `اللي حوشته لحد دلوقتي ${formatPiastres(goal.savedAmount)} من أصل ${formatPiastres(goal.targetAmount)}.`,
        targetTab: 'more',
        targetSubView: 'savings',
        targetRecordId: goal.id,
      });
    }
  }

  // 4b. Gamiyat Installment Due & Payout Approaching
  for (const gam of ctx.gamiyat || []) {
    if (gam.status === 'completed') continue;

    const nextUnpaid = gam.installments.find((inst) => !inst.paid);
    if (nextUnpaid) {
      const diff = daysBetweenISO(today, nextUnpaid.dueDate);
      if (diff <= 3) {
        const overdue = diff < 0;
        const eventKey = `gamiya_inst:${gam.id}:${nextUnpaid.number}:${overdue ? 'over' : 'soon'}`;
        upsertNotif(eventKey, {
          category: 'gamiya_installment_due',
          priority: overdue || diff === 0 ? 'high' : 'medium',
          title: overdue
            ? `قسط جمعية متأخر: ${gam.name}`
            : diff === 0
              ? `النهاردة ميعاد قسط جمعية: ${gam.name}`
              : `قرب ميعاد قسط جمعية: ${gam.name}`,
          description: `القسط رقم ${nextUnpaid.number} من ${gam.totalMembers} بمبلغ ${formatPiastres(
            gam.installmentAmount
          )} (الميعاد ${nextUnpaid.dueDate}).`,
          targetTab: 'more',
          targetSubView: 'gamiyat',
          targetRecordId: gam.id,
        });
      }
    }

    if (!gam.payoutReceived && gam.expectedPayoutDate) {
      const pDiff = daysBetweenISO(today, gam.expectedPayoutDate);
      if (pDiff <= 5 && pDiff >= -14) {
        const eventKey = `gamiya_payout:${gam.id}:${gam.expectedPayoutDate}`;
        upsertNotif(eventKey, {
          category: 'gamiya_payout_due',
          priority: pDiff <= 0 ? 'high' : 'medium',
          title:
            pDiff <= 0
              ? `وصل ميعاد قبض جمعية: ${gam.name}! 🎉`
              : `قرب ميعاد قبض جمعية: ${gam.name}`,
          description: `الدور رقم ${gam.payoutTurn} بمبلغ ${formatPiastres(gam.payoutAmount)} — الميعاد ${gam.expectedPayoutDate}. لما تقبض سجل الفلوس هتروح فين.`,
          targetTab: 'more',
          targetSubView: 'gamiyat',
          targetRecordId: gam.id,
        });
      }
    }
  }

  // 5. Pending Partial Reconciliations
  for (const rec of ctx.reconciliations) {
    if (rec.status === 'partial' && rec.unexplainedDifference !== 0) {
      const accName = ctx.accounts.find((a) => a.id === rec.accountId)?.name || 'حساب';
      const eventKey = `reconciliation_pending:${rec.id}`;
      const isShortage = rec.unexplainedDifference < 0;
      upsertNotif(eventKey, {
        category: 'reconciliation_pending',
        priority: 'medium',
        title: `في فرق رصيد معلق في ${accName}`,
        description: `لسه في ${isShortage ? 'عجز' : 'زيادة'} غير مفسر بمبلغ ${formatPiastres(Math.abs(rec.unexplainedDifference))} بتاريخ ${rec.date}.`,
        targetTab: 'more',
        targetSubView: 'reconciliation',
        targetRecordId: rec.id,
      });
    }
  }

  // 6. Backup reminder (respects user-configured backupReminderDays, default 7)
  const backupStatus = computeBackupStatus(
    ctx.transactions,
    ctx.accounts,
    ctx.preferences
  );
  if (backupStatus.isOverdue) {
    const monthBucket = today.slice(0, 7);
    const eventKey = `backup_reminder:${monthBucket}`;
    upsertNotif(eventKey, {
      category: 'backup_reminder',
      priority: 'high',
      title: 'تنبيه هام: اعمل نسخة احتياطية الآن',
      description: backupStatus.hasBackedUpBefore
        ? `عدى ${backupStatus.daysSinceBackup} يوم على آخر نسخة احتياطية (الحد المحدد ${backupStatus.reminderDays} أيام).`
        : `مفيش نسخة احتياطية متسجلة وعدى ${backupStatus.daysSinceBackup} يوم. احفظ بياناتك لتجنب فقدانها لو اتمسحت بيانات المتصفح.`,
      targetTab: 'more',
      targetSubView: 'backup',
    });
  }

  // 7. Gentle Sadaqah Reminder (if enabled and user hasn't given in >30 days to a regular entity)
  if (ctx.preferences.sadaqahEnabled) {
    const nowMonth = today.slice(0, 7);
    const sadaqahTxs = ctx.transactions.filter((t) => t.kind === 'sadaqah');
    if (sadaqahTxs.length > 0) {
      const latestDate = sadaqahTxs.reduce(
        (max, t) => (t.date > max ? t.date : max),
        sadaqahTxs[0].date
      );
      const daysSince = daysBetweenISO(latestDate, today);
      if (daysSince > 30) {
        const eventKey = `sadaqah_reminder:${nowMonth}`;
        upsertNotif(eventKey, {
          category: 'sadaqah_reminder',
          priority: 'low',
          title: 'تذكير لطيف بالخير: محفظة الصدقات',
          description: `عدى ${daysSince} يوم على آخر صدقة متسجلة. صدقة بسيطة بتبارك في الرزق وتزود الأثر.`,
          targetTab: 'more',
          targetSubView: 'sadaqah',
        });
      }
    }
  }

  const generatedKeys = new Set(generated.map((n) => n.eventKey));
  for (const prev of ctx.existingNotifications) {
    if (!generatedKeys.has(prev.eventKey)) {
      if (prev.category === 'import_warning') {
        generated.push(prev);
      } else {
        generated.push({ ...prev, resolved: true, read: true });
      }
    }
  }

  return generated.sort((a, b) => b.date.localeCompare(a.date));
}

export interface BackupStatusInfo {
  hasData: boolean;
  hasBackedUpBefore: boolean;
  daysSinceBackup: number;
  reminderDays: number;
  isOverdue: boolean;
  isSnoozed: boolean;
}

export function computeBackupStatus(
  transactions: Transaction[],
  accounts: Account[],
  preferences: AppPreferences
): BackupStatusInfo {
  const reminderDays =
    typeof preferences.backupReminderDays === 'number' && preferences.backupReminderDays >= 1
      ? Math.trunc(preferences.backupReminderDays)
      : 7;
  const hasData = transactions.length > 0 || accounts.length > 0;
  const hasBackedUpBefore = Boolean(preferences.lastBackupAt);

  if (preferences.demoMode || !hasData) {
    return {
      hasData,
      hasBackedUpBefore,
      daysSinceBackup: 0,
      reminderDays,
      isOverdue: false,
      isSnoozed: false,
    };
  }

  let refTime = 0;
  if (preferences.lastBackupAt) {
    refTime = new Date(preferences.lastBackupAt).getTime();
  } else {
    // Use the oldest record's createdAt timestamp so a brand-new user isn't immediately blocked on minute 1
    let minTime = Infinity;
    for (const t of transactions) {
      const ms = new Date(t.createdAt).getTime();
      if (Number.isFinite(ms) && ms < minTime) minTime = ms;
    }
    for (const a of accounts) {
      const ms = new Date(a.createdAt).getTime();
      if (Number.isFinite(ms) && ms < minTime) minTime = ms;
    }
    refTime = Number.isFinite(minTime) ? minTime : Date.now();
  }

  const daysSinceBackup = Math.max(
    0,
    Math.floor((Date.now() - refTime) / (1000 * 60 * 60 * 24))
  );

  const isOverdue = daysSinceBackup >= reminderDays;
  const snoozedMs = preferences.backupSnoozedUntil
    ? new Date(preferences.backupSnoozedUntil).getTime()
    : 0;
  const isSnoozed = Number.isFinite(snoozedMs) && snoozedMs > Date.now();

  return {
    hasData,
    hasBackedUpBefore,
    daysSinceBackup,
    reminderDays,
    isOverdue,
    isSnoozed,
  };
}

