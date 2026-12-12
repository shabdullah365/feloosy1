import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Edit2,
  Eye,
  Link2,
  ListFilter,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import {
  type BudgetEvaluation,
  classifyTransactionForCashflow,
  doesTransactionMatchBudgetScope,
  evaluateBudget,
} from '../../db/ledger';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type {
  Budget,
  BudgetMode,
  BudgetPeriodType,
  BudgetScopeType,
} from '../../types/finance';
import { parseEGPToPiastres, piastresToEditableString } from '../../utils/currency';
import { formatDateArabic, getTodayISO } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { AppIcon } from '../common/Icons';
import { ModalSheet } from '../common/ModalSheet';

export const BudgetsView: React.FC = () => {
  const { snapshot, saveBudget, deleteBudget, linkTransactionsToBudget, pushToast, fmt, amountsHidden } =
    useFinanceStore();

  // Create / Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [name, setName] = useState('');
  const [mode, setMode] = useState<BudgetMode>('cap');
  const [amountStr, setAmountStr] = useState('');
  const [periodType, setPeriodType] = useState<BudgetPeriodType>('monthly');
  const [scopeChoice, setScopeChoice] = useState<'group' | 'multi'>('group');
  const [groupId, setGroupId] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [selectedSubcategoryIds, setSelectedSubcategoryIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(getTodayISO());
  const [endDate, setEndDate] = useState(getTodayISO());

  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);
  const [inspectEval, setInspectEval] = useState<BudgetEvaluation | null>(null);

  // Convert tracking -> cap quick modal
  const [convertTarget, setConvertTarget] = useState<BudgetEvaluation | null>(null);
  const [convertCapStr, setConvertCapStr] = useState('');

  // Manual transaction linking modal
  const [linkingEval, setLinkingEval] = useState<BudgetEvaluation | null>(null);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkPeriodOnly, setLinkPeriodOnly] = useState(true);
  const [linkFilterGroupId, setLinkFilterGroupId] = useState<string>('all');
  const [checkedManualIds, setCheckedManualIds] = useState<Set<string>>(new Set());
  const [checkedAssignGroupIds, setCheckedAssignGroupIds] = useState<Set<string>>(new Set());

  const evaluations = useMemo(
    () =>
      snapshot.budgets.map((b) =>
        evaluateBudget(b, snapshot.transactions, snapshot.categories)
      ),
    [snapshot.budgets, snapshot.transactions, snapshot.categories]
  );

  const expenseCategories = useMemo(
    () => snapshot.categories.filter((c) => c.type !== 'income'),
    [snapshot.categories]
  );

  const categoriesMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );
  const groupsMap = useMemo(
    () => new Map(snapshot.groups.map((g) => [g.id, g])),
    [snapshot.groups]
  );
  const accountsMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );

  const openNew = () => {
    setEditing(null);
    setName('');
    setMode('cap');
    setAmountStr('');
    setPeriodType('monthly');
    setScopeChoice('group');
    setGroupId(snapshot.groups[0]?.id || '');
    setSelectedCategoryIds([]);
    setSelectedSubcategoryIds([]);
    setStartDate(getTodayISO());
    setEndDate(getTodayISO());
    setFormOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditing(b);
    setName(b.name);
    const resolvedMode: BudgetMode = b.mode || (b.amount > 0 ? 'cap' : 'track');
    setMode(resolvedMode);
    setAmountStr(b.amount > 0 ? piastresToEditableString(b.amount) : '');
    setPeriodType(b.periodType);

    if (b.scopeType === 'group') {
      setScopeChoice('group');
      setGroupId(b.groupId || snapshot.groups[0]?.id || '');
      setSelectedCategoryIds([]);
      setSelectedSubcategoryIds([]);
    } else {
      setScopeChoice('multi');
      setGroupId(b.groupId || '');
      const cats = b.categoryIds?.length
        ? b.categoryIds
        : b.categoryId
          ? [b.categoryId]
          : [];
      const subs = b.subcategoryIds?.length
        ? b.subcategoryIds
        : b.subcategoryId
          ? [b.subcategoryId]
          : [];
      setSelectedCategoryIds(cats);
      setSelectedSubcategoryIds(subs);
    }

    setStartDate(b.startDate || getTodayISO());
    setEndDate(b.endDate || getTodayISO());
    setFormOpen(true);
  };

  const toggleCategoryCheck = (catId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const toggleSubcategoryCheck = (subId: string) => {
    setSelectedSubcategoryIds((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('error', 'اكتب اسم الميزانية الأول.');
      return;
    }
    const parsedAmount = mode === 'cap' ? parseEGPToPiastres(amountStr) : 0;
    if (mode === 'cap' && parsedAmount <= 0) {
      pushToast('error', 'في وضع السقف المحدد لازم تكتب مبلغ أكبر من صفر.');
      return;
    }
    if (scopeChoice === 'group' && !groupId) {
      pushToast('error', 'اختار المجموعة / السياق الأول.');
      return;
    }
    if (
      scopeChoice === 'multi' &&
      selectedCategoryIds.length === 0 &&
      selectedSubcategoryIds.length === 0
    ) {
      pushToast('error', 'اختار تصنيف رئيسي واحد أو بند فرعي واحد على الأقل.');
      return;
    }
    if (periodType === 'custom' && endDate < startDate) {
      pushToast('error', 'تاريخ النهاية لازم يكون بعد تاريخ البداية.');
      return;
    }

    const finalScopeType: BudgetScopeType =
      scopeChoice === 'group' ? 'group' : 'multi';

    await saveBudget({
      id: editing?.id,
      name: name.trim(),
      mode,
      amount: parsedAmount,
      periodType,
      scopeType: finalScopeType,
      groupId: scopeChoice === 'group' ? groupId : undefined,
      categoryId:
        scopeChoice === 'multi' && selectedCategoryIds.length === 1
          ? selectedCategoryIds[0]
          : undefined,
      subcategoryId:
        scopeChoice === 'multi' && selectedSubcategoryIds.length === 1
          ? selectedSubcategoryIds[0]
          : undefined,
      categoryIds: scopeChoice === 'multi' ? selectedCategoryIds : [],
      subcategoryIds: scopeChoice === 'multi' ? selectedSubcategoryIds : [],
      manualTransactionIds: editing?.manualTransactionIds || [],
      startDate: periodType === 'custom' ? startDate : undefined,
      endDate: periodType === 'custom' ? endDate : undefined,
    });
    setFormOpen(false);
  };

  const openConvertToCap = (ev: BudgetEvaluation) => {
    setConvertTarget(ev);
    const defaultCap = ev.suggestedCap > 0 ? ev.suggestedCap : Math.max(ev.spent, 100000);
    setConvertCapStr(piastresToEditableString(defaultCap));
  };

  const handleConfirmConvertToCap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTarget) return;
    const capAmt = parseEGPToPiastres(convertCapStr);
    if (capAmt <= 0) {
      pushToast('error', 'اكتب سقف صرف صح أكبر من صفر.');
      return;
    }
    const b = convertTarget.budget;
    await saveBudget({
      ...b,
      mode: 'cap',
      amount: capAmt,
    });
    setConvertTarget(null);
  };

  const openLinkingModal = (ev: BudgetEvaluation) => {
    setLinkingEval(ev);
    setLinkSearch('');
    setLinkPeriodOnly(true);
    setLinkFilterGroupId('all');
    setCheckedManualIds(new Set(ev.budget.manualTransactionIds || []));
    setCheckedAssignGroupIds(new Set());
  };

  const linkingCandidates = useMemo(() => {
    if (!linkingEval) return [];
    const b = linkingEval.budget;
    const q = linkSearch.trim().toLowerCase();

    return snapshot.transactions
      .filter((tx) => {
        if (classifyTransactionForCashflow(tx) !== 'expense') return false;
        if (linkPeriodOnly && (tx.date < linkingEval.rangeStart || tx.date > linkingEval.rangeEnd)) {
          return false;
        }
        if (linkFilterGroupId !== 'all') {
          if (linkFilterGroupId === 'none' && tx.groupId) return false;
          if (linkFilterGroupId !== 'none' && tx.groupId !== linkFilterGroupId) return false;
        }
        if (q) {
          const catName = tx.categoryId ? categoriesMap.get(tx.categoryId)?.name || '' : '';
          const grpName = tx.groupId ? groupsMap.get(tx.groupId)?.name || '' : '';
          const haystack = `${tx.notes || ''} ${tx.person || ''} ${catName} ${grpName} ${tx.amount / 100}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .slice(0, 120)
      .map((tx) => {
        const manualSet = new Set(b.manualTransactionIds || []);
        const matchesWithoutManual = doesTransactionMatchBudgetScope(
          { ...b, manualTransactionIds: [] },
          tx
        );
        const isManual = manualSet.has(tx.id);
        return {
          tx,
          matchesAuto: matchesWithoutManual,
          isManual,
        };
      });
  }, [linkingEval, snapshot.transactions, linkSearch, linkPeriodOnly, linkFilterGroupId, categoriesMap, groupsMap]);

  const handleSaveLinks = async () => {
    if (!linkingEval) return;
    await linkTransactionsToBudget(
      linkingEval.budget.id,
      Array.from(checkedManualIds),
      Array.from(checkedAssignGroupIds)
    );
    setLinkingEval(null);
  };

  const getScopeLabel = (b: Budget): string => {
    if (b.scopeType === 'group') {
      const gName = groupsMap.get(b.groupId || '')?.name || 'مجموعة';
      return `سياق كامل: ${gName}`;
    }

    const catNames = (
      b.categoryIds?.length ? b.categoryIds : b.categoryId ? [b.categoryId] : []
    )
      .map((id) => categoriesMap.get(id)?.name)
      .filter(Boolean) as string[];

    const subNames: string[] = [];
    const targetSubIds = b.subcategoryIds?.length
      ? b.subcategoryIds
      : b.subcategoryId
        ? [b.subcategoryId]
        : [];
    for (const sid of targetSubIds) {
      for (const c of snapshot.categories) {
        const found = c.subcategories.find((s) => s.id === sid);
        if (found) subNames.push(found.name);
      }
    }

    const parts = [...catNames, ...subNames];
    if (parts.length === 0) return 'نطاق مخصص';
    if (parts.length <= 3) return parts.join(' + ');
    return `${parts.slice(0, 2).join(' + ')} +${parts.length - 2}`;
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-primary">الميزانيات الذكية</h2>
          <p className="text-xs text-muted">
            سواء لسه بتكتشف متوسط صرف البيت أو الشغل (وضع المتابعة)، أو محدد سقف شهري بتنبيهات (80% و100%).
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>ميزانية جديدة</span>
        </button>
      </div>

      {evaluations.length === 0 ? (
        <EmptyState
          icon={<Target className="w-6 h-6" />}
          title="مفيش ميزانيات لسه"
          description="اعمل ميزانية لمجموعة كاملة زي «البيت» أو «الشغل»، أو اختار أكتر من تصنيف مع بعض في وضع المتابعة أو بسقف صرف محدد."
          actionLabel="اعمل أول ميزانية"
          onAction={openNew}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {evaluations.map((ev) => {
            const scopeLabel = getScopeLabel(ev.budget);
            const periodLabel =
              ev.budget.periodType === 'weekly'
                ? 'أسبوعية'
                : ev.budget.periodType === 'monthly'
                  ? 'شهرية'
                  : `${formatDateArabic(ev.rangeStart)} - ${formatDateArabic(ev.rangeEnd)}`;
            const isTrack = ev.mode === 'track';
            const groupObj = ev.budget.groupId ? groupsMap.get(ev.budget.groupId) : undefined;

            return (
              <div
                key={ev.budget.id}
                className="rounded-2xl bg-surface border border-hairline p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-primary truncate">
                          {ev.budget.name}
                        </h3>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            isTrack
                              ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                              : 'bg-accent-soft text-accent-soft'
                          }`}
                        >
                          {isTrack ? 'متابعة واكتشاف المتوسط' : 'سقف محدد'}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {scopeLabel} · {periodLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(ev.budget)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-primary"
                        aria-label="تعديل"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev.budget)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                        aria-label="مسح"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Main Metrics: Track vs Cap */}
                  {isTrack ? (
                    <div className="rounded-xl bg-subtle p-3.5 space-y-3">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="text-[11px] text-muted">المصروف الفعلي</p>
                          <p className="text-sm font-bold text-primary tabular-nums mt-0.5">
                            {fmt(ev.spent)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted">المعدل اليومي</p>
                          <p className="text-sm font-bold text-primary tabular-nums mt-0.5">
                            {fmt(ev.dailyAverage)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted">المتوقع للفترة</p>
                          <p className="text-sm font-bold text-accent tabular-nums mt-0.5">
                            {fmt(ev.projectedTotal)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openConvertToCap(ev)}
                        className="w-full min-h-[38px] px-3 rounded-lg border border-accent/40 bg-surface text-xs font-semibold text-accent hover:bg-accent-soft transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          حوّلها لميزانية بسقف محدد
                          {ev.suggestedCap > 0 ? ` (مقترح ${fmt(ev.suggestedCap)})` : ''}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-secondary tabular-nums">
                          المصروف:{' '}
                          <strong className="text-primary">{fmt(ev.spent)}</strong> من{' '}
                          {fmt(ev.budget.amount)}
                        </span>
                        <span
                          className={`font-bold tabular-nums flex items-center gap-1 ${
                            ev.status === 'exceeded'
                              ? 'text-rose-600 dark:text-rose-400'
                              : ev.status === 'warning'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {ev.status === 'ok' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{ev.percentage}%</span>
                        </span>
                      </div>

                      <div className="h-2.5 rounded-full bg-subtle overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            ev.status === 'exceeded'
                              ? 'bg-rose-600'
                              : ev.status === 'warning'
                                ? 'bg-amber-500'
                                : 'bg-accent'
                          }`}
                          style={{ width: `${Math.min(100, ev.percentage)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs pt-0.5">
                        <span className="text-muted">
                          {ev.remaining >= 0 ? 'اللي باقي:' : 'عدّيت السقف بـ:'}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            ev.remaining >= 0
                              ? 'text-primary'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {fmt(Math.abs(ev.remaining))}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Income-generating Context Summary (e.g. الشغل: دخل / مصاريف / صافي ربح) */}
                  {ev.hasIncomeContext && (
                    <div className="rounded-xl border border-hairline bg-subtle/60 p-3 space-y-1.5">
                      <p className="text-[11px] font-bold text-secondary">
                        ملخص {groupObj?.name || 'السياق'} (الدخل والمصاريف):
                      </p>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-lg bg-surface p-2">
                          <p className="text-[10px] text-muted">إجمالي الدخل</p>
                          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                            {fmt(ev.incomeTotal)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-surface p-2">
                          <p className="text-[10px] text-muted">إجمالي المصاريف</p>
                          <p className="text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                            {fmt(ev.spent)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-surface p-2">
                          <p className="text-[10px] text-muted">صافي الربح</p>
                          <p
                            className={`text-xs font-bold tabular-nums mt-0.5 ${
                              ev.netAmount >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {fmt(ev.netAmount, { showSign: !amountsHidden })}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Internal Category Breakdown inside the Budget Card */}
                  {ev.categoryBreakdown.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span className="font-semibold text-secondary">تفصيل الصرف جوه الميزانية:</span>
                        <span>{ev.categoryBreakdown.length} تصنيف</span>
                      </div>

                      {/* Multi-segment stacked bar */}
                      <div className="h-2 rounded-full bg-subtle overflow-hidden flex">
                        {ev.categoryBreakdown.map((item) => (
                          <div
                            key={item.categoryId}
                            title={`${item.name}: ${fmt(item.amount)}`}
                            style={{
                              width: `${Math.max(4, item.percentage)}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
                        {ev.categoryBreakdown.slice(0, 5).map((item) => (
                          <div
                            key={item.categoryId}
                            className="inline-flex items-center gap-1.5 text-secondary"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="font-medium text-primary tabular-nums">
                              {fmt(item.amount)}
                            </span>
                            <span>{item.name}</span>
                            <span className="text-[11px] text-muted tabular-nums">
                              ({item.percentage}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setInspectEval(ev)}
                    className="min-h-[38px] px-3 rounded-xl bg-subtle text-xs font-medium text-secondary hover:text-primary flex items-center justify-center gap-1.5"
                  >
                    <ListFilter className="w-3.5 h-3.5" />
                    <span>العمليات ({ev.linkedTransactions.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openLinkingModal(ev)}
                    className="min-h-[38px] px-3 rounded-xl border border-hairline text-xs font-medium text-accent hover:bg-subtle flex items-center justify-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>ربط عمليات موجودة</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inspect Budget Details & Transactions Modal */}
      <ModalSheet
        open={!!inspectEval}
        onClose={() => setInspectEval(null)}
        title={inspectEval ? `تفاصيل ميزانية: ${inspectEval.budget.name}` : ''}
        maxWidth="max-w-xl"
      >
        {inspectEval && (
          <div className="space-y-4">
            <div className="rounded-xl bg-subtle p-3 flex items-center justify-between gap-2 text-xs flex-wrap">
              <span className="text-secondary">
                الفترة: {formatDateArabic(inspectEval.rangeStart)} -{' '}
                {formatDateArabic(inspectEval.rangeEnd)}
              </span>
              <span className="font-bold text-primary tabular-nums">
                الإجمالي: {fmt(inspectEval.spent)}
              </span>
            </div>

            {inspectEval.categoryBreakdown.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-secondary">التوزيع حسب التصنيفات</h4>
                <div className="space-y-2">
                  {inspectEval.categoryBreakdown.map((item) => (
                    <div key={item.categoryId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-primary">
                          <span
                            className="w-5 h-5 rounded-md flex items-center justify-center text-white"
                            style={{ backgroundColor: item.color }}
                          >
                            <AppIcon name={item.icon} className="w-3 h-3" />
                          </span>
                          <span>{item.name}</span>
                          <span className="text-muted">({item.count} عملية)</span>
                        </span>
                        <span className="font-bold text-primary tabular-nums">
                          {fmt(item.amount)} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <h4 className="text-xs font-bold text-secondary">
                العمليات المحسوبة ({inspectEval.linkedTransactions.length})
              </h4>
              <button
                type="button"
                onClick={() => {
                  const target = inspectEval;
                  setInspectEval(null);
                  openLinkingModal(target);
                }}
                className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>إضافة / ربط عمليات موجودة</span>
              </button>
            </div>

            {inspectEval.linkedTransactions.length === 0 ? (
              <p className="text-sm text-muted text-center py-6">
                مفيش عمليات صرف اتحسبت في الميزانية دي في الفترة الحالية.
              </p>
            ) : (
              <div className="divide-y divide-hairline max-h-72 overflow-y-auto">
                {inspectEval.linkedTransactions.map((tx) => {
                  const acc = accountsMap.get(tx.accountId);
                  const cat = tx.categoryId ? categoriesMap.get(tx.categoryId) : undefined;
                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-primary truncate">
                          {tx.notes || cat?.name || 'مصروف'}
                        </p>
                        <p className="text-xs text-muted">
                          {acc?.name || 'حساب'}
                          {cat ? ` · ${cat.name}` : ''} · {formatDateArabic(tx.date)}
                        </p>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                        {amountsHidden ? '' : '-'}{fmt(tx.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </ModalSheet>

      {/* Manual Transaction Linking Modal */}
      <ModalSheet
        open={!!linkingEval}
        onClose={() => setLinkingEval(null)}
        title={linkingEval ? `ربط عمليات بميزانية: ${linkingEval.budget.name}` : ''}
        maxWidth="max-w-2xl"
      >
        {linkingEval && (
          <div className="space-y-4">
            <p className="text-xs text-secondary bg-subtle p-3 rounded-xl leading-relaxed">
              علّم على أي عملية قديمة عشان تربطها بالميزانية دي.
              {linkingEval.budget.groupId
                ? ` العمليات اللي هتختارها هتتحدّث مجموعتها تلقائياً لـ «${groupsMap.get(linkingEval.budget.groupId)?.name || 'المجموعة'}» عشان تدخل في حسابات السياق ده.`
                : ''}
            </p>

            {/* Search & Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2 relative">
                <Search className="w-4 h-4 text-muted absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={linkSearch}
                  onChange={(e) => setLinkSearch(e.target.value)}
                  placeholder="ابحث بالملاحظة، التصنيف، أو المبلغ..."
                  className="w-full min-h-[42px] pr-9 pl-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
                />
              </div>
              <select
                value={linkFilterGroupId}
                onChange={(e) => setLinkFilterGroupId(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
              >
                <option value="all">كل المجموعات</option>
                <option value="none">من غير مجموعة</option>
                {snapshot.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={linkPeriodOnly}
                  onChange={(e) => setLinkPeriodOnly(e.target.checked)}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>
                  عرض عمليات فترة الميزانية فقط ({formatDateArabic(linkingEval.rangeStart)} -{' '}
                  {formatDateArabic(linkingEval.rangeEnd)})
                </span>
              </label>
              <span className="text-muted tabular-nums">
                {linkingCandidates.length} عملية
              </span>
            </div>

            {/* Transactions checklist */}
            <div className="divide-y divide-hairline max-h-80 overflow-y-auto border border-hairline rounded-xl">
              {linkingCandidates.length === 0 ? (
                <p className="text-xs text-muted text-center py-8">
                  مفيش عمليات مطابقة للبحث أو الفلتر ده.
                </p>
              ) : (
                linkingCandidates.map(({ tx, matchesAuto }) => {
                  const isChecked =
                    checkedManualIds.has(tx.id) ||
                    checkedAssignGroupIds.has(tx.id) ||
                    matchesAuto;
                  const cat = tx.categoryId ? categoriesMap.get(tx.categoryId) : undefined;
                  const grp = tx.groupId ? groupsMap.get(tx.groupId) : undefined;
                  const acc = accountsMap.get(tx.accountId);

                  return (
                    <label
                      key={tx.id}
                      className={`p-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-subtle/60 transition-colors ${
                        matchesAuto ? 'bg-subtle/30' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={matchesAuto && !checkedManualIds.has(tx.id)}
                          onChange={(e) => {
                            const nextChecked = e.target.checked;
                            setCheckedManualIds((prev) => {
                              const copy = new Set(prev);
                              if (nextChecked) copy.add(tx.id);
                              else copy.delete(tx.id);
                              return copy;
                            });
                            if (linkingEval.budget.groupId) {
                              setCheckedAssignGroupIds((prev) => {
                                const copy = new Set(prev);
                                if (nextChecked) copy.add(tx.id);
                                else copy.delete(tx.id);
                                return copy;
                              });
                            }
                          }}
                          className="w-4 h-4 shrink-0 accent-teal-700"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-semibold text-primary truncate">
                              {tx.notes || cat?.name || 'مصروف'}
                            </p>
                            {matchesAuto ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-medium">
                                مرتبطة تلقائياً
                              </span>
                            ) : checkedManualIds.has(tx.id) ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-soft text-accent-soft font-medium">
                                ربط يدوي
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-muted truncate">
                            {formatDateArabic(tx.date)} · {acc?.name || 'حساب'}
                            {cat ? ` · ${cat.name}` : ''}
                            {grp ? ` · [${grp.name}]` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                        {amountsHidden ? '' : '-'}{fmt(tx.amount)}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleSaveLinks()}
                className="flex-1 min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>احفظ الربط</span>
              </button>
              <button
                type="button"
                onClick={() => setLinkingEval(null)}
                className="px-4 min-h-[44px] rounded-xl border border-hairline text-secondary text-sm font-medium"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Quick Convert Tracking -> Cap Modal */}
      <ModalSheet
        open={!!convertTarget}
        onClose={() => setConvertTarget(null)}
        title={convertTarget ? `تحويل "${convertTarget.budget.name}" لسقف محدد` : ''}
        maxWidth="max-w-md"
      >
        {convertTarget && (
          <form onSubmit={handleConfirmConvertToCap} className="space-y-4">
            <div className="rounded-xl bg-subtle p-3.5 space-y-1 text-xs text-secondary leading-relaxed">
              <p>
                الصرف الفعلي لحد دلوقتي:{' '}
                <strong className="text-primary">{fmt(convertTarget.spent)}</strong>
              </p>
              <p>
                المتوسط المتوقع لنهاية الفترة:{' '}
                <strong className="text-accent">
                  {fmt(convertTarget.projectedTotal)}
                </strong>
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                سقف الصرف المحدد الجديد (ج.م)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={convertCapStr}
                onChange={(e) => setConvertCapStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm font-bold text-primary tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              اعتماد السقف وتفعيل التنبيهات
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Create / Edit Budget Modal */}
      <ModalSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'تعديل الميزانية' : 'ميزانية جديدة'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">اسم الميزانية</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: مصاريف البيت، مصاريف الشغل، أو الأكل والفواتير"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>

          {/* Budget Mode Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-secondary">وضع الميزانية</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMode('track')}
                className={`p-3 rounded-xl border text-right transition-colors space-y-1 ${
                  mode === 'track'
                    ? 'border-accent bg-accent-soft/60'
                    : 'border-hairline bg-subtle hover:bg-subtle/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-sky-600" />
                    <span>متابعة واكتشاف المتوسط</span>
                  </span>
                  {mode === 'track' && <Check className="w-4 h-4 text-accent" />}
                </div>
                <p className="text-[11px] text-muted leading-relaxed">
                  من غير سقف محدد — يحسبلك الإجمالي والمعدل اليومي والمتوسط الشهري الأول.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('cap')}
                className={`p-3 rounded-xl border text-right transition-colors space-y-1 ${
                  mode === 'cap'
                    ? 'border-accent bg-accent-soft/60'
                    : 'border-hairline bg-subtle hover:bg-subtle/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <ArrowUpRight className="w-3.5 h-3.5 text-accent" />
                    <span>سقف صرف محدد</span>
                  </span>
                  {mode === 'cap' && <Check className="w-4 h-4 text-accent" />}
                </div>
                <p className="text-[11px] text-muted leading-relaxed">
                  بتحدد حد أقصى (مثلاً 7,000 ج.م) وينبهك عند 80% وعند 100%.
                </p>
              </button>
            </div>
          </div>

          <div className={`grid grid-cols-1 ${mode === 'cap' ? 'sm:grid-cols-2' : ''} gap-3`}>
            {mode === 'cap' && (
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  سقف الصرف المحدد (ج.م)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="مثال: 7000"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm font-bold text-primary tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">الفترة</label>
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as BudgetPeriodType)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="weekly">أسبوعية</option>
                <option value="monthly">شهرية</option>
                <option value="custom">فترة محددة بتواريخ</option>
              </select>
            </div>
          </div>

          {periodType === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">من تاريخ</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">لحد تاريخ</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
            </div>
          )}

          {/* Scope Type */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-secondary">نطاق الميزانية</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-subtle rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setScopeChoice('group');
                  if (!groupId && snapshot.groups[0]) setGroupId(snapshot.groups[0].id);
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold ${
                  scopeChoice === 'group' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                }`}
              >
                مجموعة / سياق كامل
              </button>
              <button
                type="button"
                onClick={() => setScopeChoice('multi')}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold ${
                  scopeChoice === 'multi' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                }`}
              >
                تصنيفات أو بنود (متعدد)
              </button>
            </div>
          </div>

          {scopeChoice === 'group' ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                اختار المجموعة (تشمل تلقائياً كل التصنيفات جواها)
              </label>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {snapshot.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-secondary">
                  اختار تصنيف رئيسي أو أكتر (وممكن تختار بنود فرعية معينة)
                </label>
                <span className="text-muted tabular-nums">
                  متحدد: {selectedCategoryIds.length + selectedSubcategoryIds.length}
                </span>
              </div>
              <div className="max-h-60 overflow-y-auto rounded-xl border border-hairline divide-y divide-hairline">
                {expenseCategories.map((cat) => {
                  const catChecked = selectedCategoryIds.includes(cat.id);
                  return (
                    <div key={cat.id} className="p-3 space-y-2">
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={catChecked}
                            onChange={() => toggleCategoryCheck(cat.id)}
                            className="w-4 h-4 accent-teal-700"
                          />
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-white"
                            style={{ backgroundColor: cat.color }}
                          >
                            <AppIcon name={cat.icon} className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-xs font-bold text-primary">{cat.name}</span>
                        </span>
                        <span className="text-[11px] text-muted">
                          {catChecked ? 'التصنيف بالكامل' : `${cat.subcategories.length} بند فرعي`}
                        </span>
                      </label>

                      {cat.subcategories.length > 0 && !catChecked && (
                        <div className="pr-6 flex flex-wrap gap-2">
                          {cat.subcategories.map((sub) => {
                            const subChecked = selectedSubcategoryIds.includes(sub.id);
                            return (
                              <label
                                key={sub.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                                  subChecked
                                    ? 'border-accent bg-accent-soft text-accent-soft font-semibold'
                                    : 'border-hairline bg-subtle text-secondary'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={subChecked}
                                  onChange={() => toggleSubcategoryCheck(sub.id)}
                                  className="w-3.5 h-3.5 accent-teal-700"
                                />
                                <span>{sub.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            {editing ? 'احفظ التعديلات' : 'احفظ الميزانية'}
          </button>
        </form>
      </ModalSheet>

      <ConfirmDialog
        open={!!deleteTarget}
        title="تأكيد مسح الميزانية"
        message={deleteTarget ? `متأكد إنك عايز تمسح ميزانية "${deleteTarget.name}"؟` : ''}
        danger
        confirmLabel="امسح"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteBudget(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
