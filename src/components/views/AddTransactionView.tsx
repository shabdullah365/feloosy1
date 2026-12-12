import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Target, Trash2 } from 'lucide-react';
import { doesTransactionMatchBudgetScope, evaluateBudget } from '../../db/ledger';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { MainTab, QuickAction, SubView, Transaction } from '../../types/finance';
import { formatAccountOptionLabel } from '../../utils/accountVisuals';
import { parseEGPToPiastres, piastresToEditableString } from '../../utils/currency';
import { getNowTimeHHMM, getTodayISO } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { AppIcon } from '../common/Icons';

interface AddTransactionViewProps {
  editingTx: Transaction | null;
  onClearEditing: () => void;
  onNavigateTab: (tab: MainTab) => void;
  onNavigateSubView: (view: SubView) => void;
}

export const AddTransactionView: React.FC<AddTransactionViewProps> = ({
  editingTx,
  onClearEditing,
  onNavigateTab,
  onNavigateSubView,
}) => {
  const {
    snapshot,
    accountBalances,
    saveTransaction,
    deleteTransaction,
    executeQuickAction,
    pushToast,
    fmt,
  } = useFinanceStore();

  const [kind, setKind] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(getNowTimeHHMM());
  const [person, setPerson] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (editingTx) {
      const k =
        editingTx.kind === 'income'
          ? 'income'
          : editingTx.kind === 'transfer'
            ? 'transfer'
            : 'expense';
      setKind(k);
      setAmountStr(piastresToEditableString(editingTx.amount));
      setAccountId(editingTx.accountId);
      setToAccountId(editingTx.toAccountId || '');
      setCategoryId(editingTx.categoryId || '');
      setSubcategoryId(editingTx.subcategoryId || '');
      setGroupId(editingTx.groupId || '');
      setDate(editingTx.date);
      setTime(editingTx.time || getNowTimeHHMM());
      setPerson(editingTx.person || '');
      setNotes(editingTx.notes || '');
    } else {
      setKind('expense');
      setAmountStr('');
      setAccountId(snapshot.accounts[0]?.id || '');
      setToAccountId(snapshot.accounts[1]?.id || '');
      setCategoryId('');
      setSubcategoryId('');
      setGroupId(snapshot.groups[0]?.id || '');
      setDate(getTodayISO());
      setTime(getNowTimeHHMM());
      setPerson('');
      setNotes('');
    }
  }, [editingTx, snapshot.accounts, snapshot.groups]);

  const filteredCategories = useMemo(
    () =>
      snapshot.categories.filter(
        (c) => c.type === 'both' || c.type === (kind === 'income' ? 'income' : 'expense')
      ),
    [snapshot.categories, kind]
  );

  const selectedCategory = useMemo(
    () => snapshot.categories.find((c) => c.id === categoryId),
    [snapshot.categories, categoryId]
  );

  // Live budget indicator for the selected group / category
  const matchingBudgetPreviews = useMemo(() => {
    if (kind !== 'expense' || snapshot.budgets.length === 0) return [];
    const draftAmount = parseEGPToPiastres(amountStr);
    const fakeTx: Transaction = {
      id: editingTx?.id || '__draft__',
      kind: 'expense',
      amount: draftAmount,
      accountId,
      categoryId: categoryId || undefined,
      subcategoryId: subcategoryId || undefined,
      groupId: groupId || undefined,
      date,
      createdAt: '',
      updatedAt: '',
    };

    const otherTransactions = editingTx
      ? snapshot.transactions.filter((t) => t.id !== editingTx.id)
      : snapshot.transactions;

    return snapshot.budgets
      .filter((b) => doesTransactionMatchBudgetScope(b, fakeTx))
      .map((b) => {
        const ev = evaluateBudget(b, otherTransactions, snapshot.categories);
        const inRange = date >= ev.rangeStart && date <= ev.rangeEnd;
        if (!inRange) return null;
        const projectedSpent = ev.spent + (draftAmount > 0 ? draftAmount : 0);
        const projectedRemaining =
          ev.mode === 'cap' ? ev.budget.amount - projectedSpent : 0;
        const projectedPct =
          ev.mode === 'cap' && ev.budget.amount > 0
            ? Math.round((projectedSpent * 100) / ev.budget.amount)
            : 0;
        return {
          ev,
          draftAmount,
          projectedSpent,
          projectedRemaining,
          projectedPct,
          isGroupMatch: Boolean(groupId && b.groupId === groupId),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => Number(b.isGroupMatch) - Number(a.isGroupMatch));
  }, [
    kind,
    snapshot.budgets,
    snapshot.transactions,
    snapshot.categories,
    amountStr,
    editingTx,
    accountId,
    categoryId,
    subcategoryId,
    groupId,
    date,
  ]);

  const applyQuickActionFill = async (qa: QuickAction) => {
    if (qa.executionMode === 'immediate' && !editingTx) {
      await executeQuickAction(qa);
      return;
    }
    setKind(qa.kind);
    setAmountStr(piastresToEditableString(qa.defaultAmount));
    setAccountId(qa.accountId);
    setToAccountId(qa.toAccountId || '');
    setCategoryId(qa.categoryId || '');
    setGroupId(qa.groupId || '');
    setNotes(qa.notes || qa.name);
    pushToast('info', `اتملت بيانات "${qa.name}" — راجعها واضغط حفظ.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (snapshot.accounts.length === 0) {
      pushToast('error', 'لازم تضيف حساب واحد على الأقل قبل ما تسجل عمليات.');
      onNavigateTab('accounts');
      return;
    }

    const amount = parseEGPToPiastres(amountStr);
    if (amount <= 0) {
      pushToast('error', 'اكتب مبلغ صح أكبر من صفر.');
      return;
    }

    if (!accountId) {
      pushToast('error', 'اختار الحساب الأول.');
      return;
    }

    if (kind === 'transfer') {
      if (!toAccountId || toAccountId === accountId) {
        pushToast('error', 'اختار حساب تاني مختلف تحول له.');
        return;
      }
    }

    const finalKind =
      editingTx &&
      (editingTx.kind === 'debt_lend' ||
        editingTx.kind === 'debt_collect' ||
        editingTx.kind === 'debt_borrow' ||
        editingTx.kind === 'debt_repay' ||
        editingTx.kind === 'savings_contribution' ||
        editingTx.kind === 'savings_withdrawal' ||
        editingTx.kind === 'gamiya_installment' ||
        editingTx.kind === 'gamiya_payout' ||
        editingTx.kind === 'sadaqah' ||
        editingTx.kind === 'reconciliation_adjustment')
        ? editingTx.kind
        : kind;

    await saveTransaction({
      id: editingTx?.id,
      kind: finalKind,
      amount,
      accountId,
      toAccountId: finalKind === 'transfer' ? toAccountId : editingTx?.toAccountId,
      categoryId: finalKind === 'transfer' ? undefined : categoryId || undefined,
      subcategoryId: finalKind === 'transfer' ? undefined : subcategoryId || undefined,
      groupId: finalKind === 'transfer' ? undefined : groupId || undefined,
      date,
      time,
      person: person.trim() || undefined,
      notes: notes.trim() || undefined,
      quickActionId: editingTx?.quickActionId,
      quickActionSnapshot: editingTx?.quickActionSnapshot,
      recurringBillId: editingTx?.recurringBillId,
      occurrenceKey: editingTx?.occurrenceKey,
      debtId: editingTx?.debtId,
      savingsGoalId: editingTx?.savingsGoalId,
      gamiyaId: editingTx?.gamiyaId,
      gamiyaInstallmentNumber: editingTx?.gamiyaInstallmentNumber,
      sadaqahEntityId: editingTx?.sadaqahEntityId,
      reconciliationId: editingTx?.reconciliationId,
      reconciliationReason: editingTx?.reconciliationReason,
      reconciliationDirection: editingTx?.reconciliationDirection,
      importBatchId: editingTx?.importBatchId,
    });

    if (editingTx) {
      onClearEditing();
      onNavigateTab('dashboard');
    } else {
      setAmountStr('');
      setNotes('');
      setPerson('');
    }
  };

  if (snapshot.accounts.length === 0) {
    return (
      <div className="rounded-2xl bg-surface border border-hairline p-8 text-center space-y-3 max-w-lg mx-auto">
        <h2 className="text-base font-bold text-primary">ضِيف حساب الأول</h2>
        <p className="text-sm text-secondary">
          عشان أرصدة فلوسك تفضل مظبوطة، لازم تعمل حساب واحد على الأقل (زي المحفظة الكاش أو حساب البنك) قبل ما تسجل أي عملية.
        </p>
        <button
          type="button"
          onClick={() => onNavigateTab('accounts')}
          className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-sm font-medium"
        >
          روح للحسابات
        </button>
      </div>
    );
  }

  const isSpecialLedgerTx = Boolean(
    editingTx && !['expense', 'income', 'transfer'].includes(editingTx.kind)
  );

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Quick Actions Presets */}
      {!editingTx && snapshot.quickActions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">تعبئة أو تنفيذ سريع</span>
            <button
              type="button"
              onClick={() => onNavigateSubView('quick_actions')}
              className="text-xs text-accent hover:underline"
            >
              تظبيط الأزرار
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {snapshot.quickActions.map((qa) => (
              <button
                key={qa.id}
                type="button"
                onClick={() => void applyQuickActionFill(qa)}
                className="min-h-[44px] px-3 rounded-xl bg-surface border border-hairline hover:bg-subtle flex items-center gap-2 shrink-0 text-xs font-medium text-primary"
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-white"
                  style={{ backgroundColor: qa.color }}
                >
                  <AppIcon name={qa.icon} className="w-3.5 h-3.5" />
                </span>
                <span>{qa.name}</span>
                <span className="text-muted tabular-nums">({fmt(qa.defaultAmount)})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-surface border border-hairline p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-primary">
            {editingTx ? 'تعديل العملية' : 'سجّل عملية جديدة'}
          </h2>
          {editingTx && (
            <button
              type="button"
              onClick={onClearEditing}
              className="text-xs font-medium text-muted hover:text-primary"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        {/* Transaction Type Segmented Control */}
        {!isSpecialLedgerTx && (
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-subtle rounded-xl">
            <button
              type="button"
              onClick={() => setKind('expense')}
              className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                kind === 'expense'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>مصروف</span>
            </button>
            <button
              type="button"
              onClick={() => setKind('income')}
              className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                kind === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>دخل</span>
            </button>
            <button
              type="button"
              onClick={() => setKind('transfer')}
              className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                kind === 'transfer'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>تحويل بين حساباتك</span>
            </button>
          </div>
        )}

        {/* Amount Input */}
        <div>
          <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ (جنيه مصري)</label>
          <div className="relative">
            <input
              type="text"
              inputMode="decimal"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="0.00"
              className="w-full min-h-[56px] px-4 pl-14 rounded-2xl bg-subtle border border-hairline text-2xl font-bold text-primary tabular-nums focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
              ج.م
            </span>
          </div>
        </div>

        {/* Account(s) */}
        <div className={`grid grid-cols-1 ${kind === 'transfer' ? 'sm:grid-cols-2' : ''} gap-3`}>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              {kind === 'transfer' ? 'من حساب' : 'الحساب'}
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            >
              {snapshot.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {formatAccountOptionLabel(acc)} ({fmt(accountBalances[acc.id] ?? acc.openingBalance)})
                </option>
              ))}
            </select>
          </div>

          {kind === 'transfer' && (
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">إلى حساب</label>
              <select
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="">اختار الحساب...</option>
                {snapshot.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {formatAccountOptionLabel(acc)} ({fmt(accountBalances[acc.id] ?? acc.openingBalance)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Category, Subcategory, Group (not for transfers) */}
        {kind !== 'transfer' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">التصنيف</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="">من غير تصنيف</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">التصنيف الفرعي</label>
              <select
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                disabled={!selectedCategory || selectedCategory.subcategories.length === 0}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary disabled:opacity-50"
              >
                <option value="">اختياري</option>
                {selectedCategory?.subcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">المجموعة</label>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="">من غير مجموعة</option>
                {snapshot.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Live Matching Budget Remaining Indicator */}
        {kind === 'expense' && matchingBudgetPreviews.length > 0 && (
          <div className="rounded-xl border border-hairline bg-subtle/80 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-secondary">
              <span className="flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-accent" />
                <span>تأثير العملية على الميزانية المرتبطة</span>
              </span>
            </div>
            <div className="space-y-1.5">
              {matchingBudgetPreviews.slice(0, 2).map((item) => {
                const isTrack = item.ev.mode === 'track';
                const willExceed = !isTrack && item.projectedRemaining < 0;
                const willWarn = !isTrack && !willExceed && item.projectedPct >= 80;
                return (
                  <div
                    key={item.ev.budget.id}
                    className="rounded-lg bg-surface px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-primary truncate">{item.ev.budget.name}</p>
                      <p className="text-[11px] text-muted tabular-nums">
                        {isTrack
                          ? `متابعة · اتصرف ${fmt(item.ev.spent)}`
                          : `الباقي حالياً: ${fmt(item.ev.remaining)}`}
                      </p>
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      {isTrack ? (
                        <span className="text-xs font-bold text-accent">
                          {item.draftAmount > 0
                            ? `بعد الحفظ: ${fmt(item.projectedSpent)}`
                            : `${fmt(item.ev.spent)}`}
                        </span>
                      ) : (
                        <span
                          className={`text-xs font-bold flex items-center gap-1 ${
                            willExceed
                              ? 'text-rose-600 dark:text-rose-400'
                              : willWarn
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {(willExceed || willWarn) && <AlertCircle className="w-3.5 h-3.5" />}
                          <span>
                            {item.draftAmount > 0
                              ? willExceed
                                ? `هتعدي بـ ${fmt(Math.abs(item.projectedRemaining))}`
                                : `باقي بعدها: ${fmt(item.projectedRemaining)}`
                              : `باقي: ${fmt(item.ev.remaining)}`}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Date, Time, Person */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">التاريخ</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">الوقت</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              الشخص أو المكان (اختياري)
            </label>
            <input
              type="text"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              placeholder="مثال: كافيه، سوبرماركت، محمد"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="أي تفاصيل تانية تفكرك بالعملية..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-subtle border border-hairline text-sm text-primary resize-none"
          />
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            className="flex-1 min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            {editingTx ? 'احفظ التعديلات' : 'احفظ العملية'}
          </button>
          {editingTx && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="min-h-[48px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-sm font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>مسح</span>
            </button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="تأكيد مسح العملية"
        message="متأكد إنك عايز تمسح العملية دي؟ أرصدة الحسابات هتتحدث لوحدها فوراً."
        danger
        confirmLabel="امسح"
        onConfirm={async () => {
          if (editingTx) {
            await deleteTransaction(editingTx.id);
            setConfirmDeleteOpen(false);
            onClearEditing();
            onNavigateTab('dashboard');
          }
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
