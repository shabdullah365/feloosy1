import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Edit2, Plus, ShieldCheck, Trash2, Zap } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type { QuickAction, QuickActionRetroMode } from '../../types/finance';
import { parseEGPToPiastres, piastresToEditableString } from '../../utils/currency';
import { getTodayISO } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { IconPicker } from '../common/IconPicker';
import { AppIcon } from '../common/Icons';
import { ModalSheet } from '../common/ModalSheet';

export const QuickActionsView: React.FC = () => {
  const {
    snapshot,
    saveQuickAction,
    duplicateQuickAction,
    reorderQuickActions,
    deleteQuickAction,
    executeQuickAction,
    pushToast,
    fmt,
  } = useFinanceStore();
  const { t, bi } = useI18n();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<QuickAction | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [groupLabel, setGroupLabel] = useState('');
  const [icon, setIcon] = useState('coffee');
  const [color, setColor] = useState('#0f766e');
  const [notes, setNotes] = useState('');
  const [executionMode, setExecutionMode] = useState<'immediate' | 'confirm'>('confirm');

  // Historical Data Protection when editing
  const [retroMode, setRetroMode] = useState<QuickActionRetroMode>('future_only');
  const [retroFromDate, setRetroFromDate] = useState('');
  const [retroToDate, setRetroToDate] = useState(getTodayISO());

  const [deleteTarget, setDeleteTarget] = useState<QuickAction | null>(null);

  const linkedTransactions = useMemo(() => {
    if (!editing) return [];
    return snapshot.transactions.filter((t) => t.quickActionId === editing.id);
  }, [editing, snapshot.transactions]);

  const affectedRetroCount = useMemo(() => {
    if (!editing || retroMode === 'future_only') return 0;
    if (retroMode === 'all_past') return linkedTransactions.length;
    return linkedTransactions.filter(
      (t) => (!retroFromDate || t.date >= retroFromDate) && (!retroToDate || t.date <= retroToDate)
    ).length;
  }, [editing, retroMode, linkedTransactions, retroFromDate, retroToDate]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setKind('expense');
    setAmountStr('');
    setAccountId(snapshot.accounts[0]?.id || '');
    setToAccountId(snapshot.accounts[1]?.id || '');
    setCategoryId(snapshot.categories[0]?.id || '');
    setGroupId(snapshot.groups[0]?.id || '');
    setGroupLabel('');
    setIcon('coffee');
    setColor('#0f766e');
    setNotes('');
    setExecutionMode('confirm');
    setRetroMode('future_only');
    setRetroFromDate('');
    setRetroToDate(getTodayISO());
    setFormOpen(true);
  };

  const openEdit = (qa: QuickAction) => {
    setEditing(qa);
    setName(qa.name);
    setKind(qa.kind);
    setAmountStr(piastresToEditableString(qa.defaultAmount));
    setAccountId(qa.accountId);
    setToAccountId(qa.toAccountId || '');
    setCategoryId(qa.categoryId || '');
    setGroupId(qa.groupId || '');
    setGroupLabel(qa.groupLabel || '');
    setIcon(qa.icon);
    setColor(qa.color);
    setNotes(qa.notes || '');
    setExecutionMode(qa.executionMode);
    setRetroMode('future_only');
    setRetroFromDate('');
    setRetroToDate(getTodayISO());
    setFormOpen(true);
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= snapshot.quickActions.length) return;
    const ids = snapshot.quickActions.map((q) => q.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderQuickActions(ids);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const defaultAmount = parseEGPToPiastres(amountStr);
    if (!name.trim() || defaultAmount <= 0 || !accountId) {
      pushToast('error', 'اكتب اسم الزرار والمبلغ الافتراضي والحساب.');
      return;
    }
    if (kind === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      pushToast('error', 'اختار حساب تاني مختلف للتحويل.');
      return;
    }
    await saveQuickAction(
      {
        id: editing?.id,
        name: name.trim(),
        kind,
        defaultAmount,
        accountId,
        toAccountId: kind === 'transfer' ? toAccountId : undefined,
        categoryId: kind === 'transfer' ? undefined : categoryId || undefined,
        groupId: kind === 'transfer' ? undefined : groupId || undefined,
        groupLabel: groupLabel.trim() || undefined,
        order: editing?.order,
        icon,
        color,
        notes: notes.trim() || undefined,
        executionMode,
      },
      editing
        ? {
            retroMode,
            fromDate: retroMode === 'date_range' ? retroFromDate : undefined,
            toDate: retroMode === 'date_range' ? retroToDate : undefined,
          }
        : undefined
    );
    setFormOpen(false);
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-primary">{t('titleQuickActions')}</h2>
          <p className="text-xs text-muted">
            {bi(
              'كل عملية بتتسجل بزرار سريع بتحتفظ ببياناتها التاريخية؛ وتقدر تكرر أو ترتب أو تعدل السعر زي ما تحب.',
              'تحتفظ كل عملية ببياناتها التاريخية، ويمكنك إعادة الترتيب أو التكرار وتحديث الأسعار بأمان.',
              'Every entry keeps its original historical price; reorder, duplicate, or update prices anytime.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={snapshot.accounts.length === 0}
          className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{bi('زرار سريع جديد', 'زر سريع جديد', 'New Quick Action')}</span>
        </button>
      </div>

      {snapshot.quickActions.length === 0 ? (
        <EmptyState
          icon={<Zap className="w-6 h-6" />}
          title="مفيش أزرار سريعة لسه"
          description="اعمل أزرار لمصاريفك المتكررة زي القهوة والمواصلات والشحن عشان تسجلها في ثانية."
          actionLabel={snapshot.accounts.length > 0 ? 'اعمل أول زرار سريع' : undefined}
          onAction={snapshot.accounts.length > 0 ? openNew : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {snapshot.quickActions.map((qa, idx) => {
            const acc = snapshot.accounts.find((a) => a.id === qa.accountId);
            return (
              <div
                key={qa.id}
                className="rounded-2xl bg-surface border border-hairline p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: qa.color }}
                    >
                      <AppIcon name={qa.icon} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-primary truncate">{qa.name}</h3>
                        {qa.groupLabel && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-subtle text-secondary shrink-0">
                            {qa.groupLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted truncate tabular-nums">
                        {fmt(qa.defaultAmount)} · {acc?.name || 'حساب'} ·{' '}
                        {qa.executionMode === 'immediate' ? 'تنفيذ فوري' : 'تأكيد قبل الحفظ'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void executeQuickAction(qa)}
                    className="min-h-[38px] px-3 rounded-xl bg-accent text-white text-xs font-medium shrink-0"
                  >
                    نفّذ
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-hairline">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      aria-label="طلّع لفوق"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary disabled:opacity-30"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === snapshot.quickActions.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      aria-label="نزّل لتحت"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary disabled:opacity-30"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void duplicateQuickAction(qa)}
                      aria-label="كرر الزرار"
                      title="نسخة تانية من الزرار"
                      className="min-h-[36px] px-2.5 flex items-center gap-1 rounded-lg text-xs text-secondary hover:bg-subtle hover:text-primary"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>تكرار</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(qa)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary"
                      aria-label="تعديل"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(qa)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                      aria-label="مسح"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'تعديل الزرار السريع' : 'زرار سريع جديد'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">اسم الزرار</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: قهوة الصبح، أوبر"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ الافتراضي (ج.م)</label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">نوع العملية</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="expense">مصروف</option>
                <option value="income">دخل</option>
                <option value="transfer">تحويل بين حساباتك</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">طريقة التنفيذ</label>
              <select
                value={executionMode}
                onChange={(e) => setExecutionMode(e.target.value as 'immediate' | 'confirm')}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="confirm">اسألني وأكّد قبل الحفظ (تقدر تعدل السعر)</option>
                <option value="immediate">نفّذ على طول بضغطة واحدة</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">الحساب</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {snapshot.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            {kind === 'transfer' ? (
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">إلى حساب</label>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                >
                  {snapshot.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">التصنيف</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                >
                  <option value="">من غير تصنيف</option>
                  {snapshot.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {kind !== 'transfer' && (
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
            )}
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                تصنيف/مجموعة للزرار (اختياري)
              </label>
              <input
                type="text"
                value={groupLabel}
                onChange={(e) => setGroupLabel(e.target.value)}
                placeholder="مثال: يومي، مواصلات، قهوة"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
          </div>

          {/* Historical Data Protection Section when editing */}
          {editing && (
            <div className="rounded-2xl bg-subtle border border-hairline p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
                <span>حماية البيانات القديمة (فيه {linkedTransactions.length} عملية اتسجلت بالزرار ده)</span>
              </div>
              <div className="space-y-2 text-xs">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="retroMode"
                    checked={retroMode === 'future_only'}
                    onChange={() => setRetroMode('future_only')}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="text-primary">العمليات الجديدة بس (الأضمن)</strong> — القديم يفضل متسجل زي ما كان وقتها.
                  </span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="retroMode"
                    checked={retroMode === 'all_past'}
                    onChange={() => setRetroMode('all_past')}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="text-primary">عدّل كل العمليات القديمة المرتبطة بالزرار ده</strong>{' '}
                    ({linkedTransactions.length} عملية).
                  </span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="retroMode"
                    checked={retroMode === 'date_range'}
                    onChange={() => setRetroMode('date_range')}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="text-primary">عدّل العمليات القديمة في فترة معينة بس</strong>.
                  </span>
                </label>
              </div>

              {retroMode === 'date_range' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] text-muted mb-1">من تاريخ</label>
                    <input
                      type="date"
                      value={retroFromDate}
                      onChange={(e) => setRetroFromDate(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-lg bg-surface border border-hairline text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted mb-1">لحد تاريخ</label>
                    <input
                      type="date"
                      value={retroToDate}
                      onChange={(e) => setRetroToDate(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 rounded-lg bg-surface border border-hairline text-xs"
                    />
                  </div>
                </div>
              )}

              {retroMode !== 'future_only' && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-900/30 rounded-lg px-3 py-2">
                  معاينة التعديل: هيتم تحديث {affectedRetroCount} عملية قديمة وإعادة حساب أرصدة الحسابات تلقائياً.
                </p>
              )}
            </div>
          )}

          <IconPicker
            compact
            selectedIcon={icon}
            selectedColor={color}
            onSelectIcon={setIcon}
            onSelectColor={setColor}
          />

          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات افتراضية</label>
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
            {editing ? 'احفظ التعديلات' : 'اعمل الزرار السريع'}
          </button>
        </form>
      </ModalSheet>

      <ConfirmDialog
        open={!!deleteTarget}
        title="تأكيد المسح"
        message={deleteTarget ? `متأكد إنك عايز تمسح الزرار السريع "${deleteTarget.name}"؟ العمليات القديمة هتفضل متسجلة زي ما هي.` : ''}
        danger
        confirmLabel="امسح"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteQuickAction(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
