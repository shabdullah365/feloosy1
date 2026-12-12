import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Edit2, History, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { SavingsGoal } from '../../types/finance';
import { parseEGPToPiastres, piastresToEditableString, safePercent } from '../../utils/currency';
import { daysBetweenISO, formatDateArabic, getTodayISO } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { IconPicker } from '../common/IconPicker';
import { AppIcon } from '../common/Icons';
import { ModalSheet } from '../common/ModalSheet';

export const SavingsGoalsView: React.FC = () => {
  const {
    snapshot,
    accountBalances,
    saveSavingsGoal,
    contributeToSavings,
    withdrawFromSavings,
    deleteSavingsGoal,
    pushToast,
    fmt,
    amountsHidden,
  } = useFinanceStore();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);
  const [name, setName] = useState('');
  const [targetStr, setTargetStr] = useState('');
  const [savedStr, setSavedStr] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [color, setColor] = useState('#0f766e');
  const [icon, setIcon] = useState('piggy-bank');
  const [notes, setNotes] = useState('');

  const [transferGoal, setTransferGoal] = useState<{ goal: SavingsGoal; mode: 'deposit' | 'withdraw' } | null>(null);
  const [transferAmtStr, setTransferAmtStr] = useState('');
  const [transferAccId, setTransferAccId] = useState('');
  const [transferDate, setTransferDate] = useState(getTodayISO());
  const [transferNotes, setTransferNotes] = useState('');

  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);

  const today = getTodayISO();

  const historyTransactions = useMemo(() => {
    if (!historyGoal) return [];
    return snapshot.transactions.filter((t) => t.savingsGoalId === historyGoal.id);
  }, [historyGoal, snapshot.transactions]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setTargetStr('');
    setSavedStr('0');
    setTargetDate('');
    setLinkedAccountId('');
    setColor('#0f766e');
    setIcon('piggy-bank');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (g: SavingsGoal) => {
    setEditing(g);
    setName(g.name);
    setTargetStr(piastresToEditableString(g.targetAmount));
    setSavedStr(piastresToEditableString(g.savedAmount));
    setTargetDate(g.targetDate || '');
    setLinkedAccountId(g.linkedAccountId || '');
    setColor(g.color);
    setIcon(g.icon || 'piggy-bank');
    setNotes(g.notes || '');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAmount = parseEGPToPiastres(targetStr);
    const savedAmount = parseEGPToPiastres(savedStr);
    if (!name.trim() || targetAmount <= 0) {
      pushToast('error', 'اكتب اسم الهدف والمبلغ اللي عايز تحوشه.');
      return;
    }
    await saveSavingsGoal({
      id: editing?.id,
      name: name.trim(),
      targetAmount,
      savedAmount,
      targetDate: targetDate || undefined,
      linkedAccountId: linkedAccountId || undefined,
      color,
      icon,
      notes: notes.trim() || undefined,
    });
    setFormOpen(false);
  };

  const openTransfer = (goal: SavingsGoal, mode: 'deposit' | 'withdraw') => {
    if (snapshot.accounts.length === 0) {
      pushToast('error', 'ضِيف حساب الأول عشان تعرف تحول منه أو ليه.');
      return;
    }
    setTransferGoal({ goal, mode });
    setTransferAmtStr('');
    const fallbackAcc =
      snapshot.accounts.find((a) => a.id !== goal.linkedAccountId)?.id || snapshot.accounts[0].id;
    setTransferAccId(mode === 'withdraw' ? goal.linkedAccountId || snapshot.accounts[0].id : fallbackAcc);
    setTransferDate(getTodayISO());
    setTransferNotes('');
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferGoal) return;
    const amt = parseEGPToPiastres(transferAmtStr);
    if (amt <= 0) {
      pushToast('error', 'اكتب مبلغ صح أكبر من صفر.');
      return;
    }
    if (transferGoal.mode === 'deposit') {
      await contributeToSavings(
        transferGoal.goal.id,
        amt,
        transferAccId,
        transferGoal.goal.linkedAccountId,
        transferDate,
        transferNotes.trim() || undefined
      );
      setTransferGoal(null);
    } else {
      const res = await withdrawFromSavings(
        transferGoal.goal.id,
        amt,
        transferAccId,
        transferDate,
        transferNotes.trim() || undefined
      );
      if (!res.ok && res.error) pushToast('error', res.error);
      else setTransferGoal(null);
    }
  };

  const getSuggestedContributions = (goal: SavingsGoal) => {
    const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
    if (!goal.targetDate || remaining <= 0) return null;
    const daysLeft = daysBetweenISO(today, goal.targetDate);
    if (daysLeft <= 0) return null;
    const weeksLeft = Math.max(1, daysLeft / 7);
    const monthsLeft = Math.max(1, daysLeft / 30);
    return {
      weekly: Math.ceil(remaining / weeksLeft),
      monthly: Math.ceil(remaining / monthsLeft),
      daysLeft,
    };
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-primary">أهداف التحويش</h2>
          <p className="text-xs text-muted">
            أي فلوس بتحطها في التحويش بتتحسب تحويل داخلي مش مصروف، وتقدر تحسب المطلوب أسبوعياً وشهرياً.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>هدف تحويش جديد</span>
        </button>
      </div>

      {snapshot.savingsGoals.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="w-6 h-6" />}
          title="مفيش أهداف تحويش لسه"
          description="حدد هدف تحويش زي صندوق طوارئ أو سفرية أو عربية، وتابع وصلت لكام في المية."
          actionLabel="اعمل أول هدف تحويش"
          onAction={openNew}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {snapshot.savingsGoals.map((goal) => {
            const pct = safePercent(goal.savedAmount, goal.targetAmount);
            const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
            const linkedAcc = goal.linkedAccountId
              ? snapshot.accounts.find((a) => a.id === goal.linkedAccountId)
              : undefined;
            const suggestion = getSuggestedContributions(goal);
            const txCount = snapshot.transactions.filter((t) => t.savingsGoalId === goal.id).length;

            return (
              <div
                key={goal.id}
                className="rounded-2xl bg-surface border border-hairline p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: goal.color }}
                    >
                      <AppIcon name={goal.icon || 'piggy-bank'} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-primary truncate">{goal.name}</h3>
                      <p className="text-xs text-muted truncate">
                        {goal.targetDate ? `الموعد: ${formatDateArabic(goal.targetDate)}` : 'من غير موعد محدد'}
                        {linkedAcc ? ` · حساب: ${linkedAcc.name}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(goal)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-primary"
                      aria-label="تعديل"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(goal)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                      aria-label="مسح"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="tabular-nums text-secondary">
                      متحوش: <strong className="text-primary">{fmt(goal.savedAmount)}</strong> /{' '}
                      {fmt(goal.targetAmount)}
                    </span>
                    <span className="font-bold tabular-nums text-accent">{pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, pct)}%`, backgroundColor: goal.color }}
                    />
                  </div>
                  <p className="text-xs text-muted tabular-nums">
                    الباقي عشان توصل لهدفك: {fmt(remaining)}
                  </p>
                  {suggestion && (
                    <p className="text-[11px] text-secondary bg-subtle rounded-lg px-2.5 py-1.5 tabular-nums">
                      عشان توصل في الميعاد ({suggestion.daysLeft} يوم): حوّش حوالي{' '}
                      <strong>{fmt(suggestion.weekly)}</strong> / أسبوع أو{' '}
                      <strong>{fmt(suggestion.monthly)}</strong> / شهر
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openTransfer(goal, 'deposit')}
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-accent text-white text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>زوّد تحويش</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openTransfer(goal, 'withdraw')}
                    disabled={goal.savedAmount <= 0}
                    className="min-h-[42px] px-3 rounded-xl border border-hairline text-xs font-medium text-secondary hover:bg-subtle flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>اسحب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryGoal(goal)}
                    className="min-h-[42px] px-3 rounded-xl border border-hairline text-xs font-medium text-secondary hover:bg-subtle flex items-center gap-1"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>({txCount})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Savings Goal History Modal */}
      <ModalSheet
        open={!!historyGoal}
        onClose={() => setHistoryGoal(null)}
        title={historyGoal ? `سجل تحويش: ${historyGoal.name}` : ''}
      >
        {historyGoal && (
          <div className="space-y-3">
            {historyTransactions.length === 0 ? (
              <p className="text-sm text-muted text-center py-6">مفيش عمليات إيداع أو سحب متسجلة للهدف ده لسه.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {historyTransactions.map((tx) => {
                  const acc = snapshot.accounts.find((a) => a.id === tx.accountId);
                  const isWithdraw = tx.kind === 'savings_withdrawal';
                  return (
                    <div key={tx.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-primary">
                          {tx.notes || (isWithdraw ? 'سحب من التحويش' : 'إيداع في التحويش')}
                        </p>
                        <p className="text-xs text-muted">
                          {acc?.name || 'حساب'} · {formatDateArabic(tx.date)}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          isWithdraw
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {!amountsHidden && (isWithdraw ? '-' : '+')}
                        {fmt(tx.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </ModalSheet>

      {/* Create/Edit Savings Goal */}
      <ModalSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'تعديل هدف التحويش' : 'هدف تحويش جديد'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">اسم الهدف</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: صندوق الطوارئ، مصيف، عربية"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ المطلوب (ج.م)</label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={targetStr}
                onChange={(e) => setTargetStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">اللي متحوش حالياً (ج.م)</label>
              <input
                type="text"
                inputMode="decimal"
                value={savedStr}
                onChange={(e) => setSavedStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">الميعاد المستهدف (اختياري)</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                حساب التحويش المربوط (اختياري)
              </label>
              <select
                value={linkedAccountId}
                onChange={(e) => setLinkedAccountId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="">من غير حساب مخصص</option>
                {snapshot.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <IconPicker
            compact
            selectedIcon={icon}
            selectedColor={color}
            onSelectIcon={setIcon}
            onSelectColor={setColor}
          />
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            {editing ? 'احفظ التعديلات' : 'اعمل الهدف'}
          </button>
        </form>
      </ModalSheet>

      {/* Contribution / Withdrawal Modal */}
      <ModalSheet
        open={!!transferGoal}
        onClose={() => setTransferGoal(null)}
        title={
          transferGoal
            ? transferGoal.mode === 'deposit'
              ? `إيداع في: ${transferGoal.goal.name}`
              : `سحب من: ${transferGoal.goal.name}`
            : ''
        }
      >
        {transferGoal && (
          <form onSubmit={handleTransfer} className="space-y-4">
            <p className="text-xs text-muted bg-subtle p-3 rounded-xl">
              العملية دي بتتحسب كتحويل داخلي مش مصروف أو دخل جديد.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ (ج.م)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={transferAmtStr}
                  onChange={(e) => setTransferAmtStr(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  {transferGoal.mode === 'deposit' ? 'من حساب' : 'إلى حساب'}
                </label>
                <select
                  value={transferAccId}
                  onChange={(e) => setTransferAccId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                >
                  {snapshot.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({fmt(accountBalances[a.id] ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">التاريخ</label>
              <input
                type="date"
                required
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات</label>
              <input
                type="text"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              تأكيد التحويل
            </button>
          </form>
        )}
      </ModalSheet>

      <ConfirmDialog
        open={!!deleteTarget}
        title="تأكيد مسح الهدف"
        message={deleteTarget ? `متأكد إنك عايز تمسح هدف التحويش "${deleteTarget.name}"؟` : ''}
        danger
        confirmLabel="امسح"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteSavingsGoal(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
