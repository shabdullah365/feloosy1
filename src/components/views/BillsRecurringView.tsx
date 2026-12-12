import React, { useMemo, useState } from 'react';
import { CalendarClock, Check, Edit2, Plus, SkipForward, Trash2 } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { RecurrenceFrequency, RecurringBill } from '../../types/finance';
import { parseEGPToPiastres, piastresToEditableString } from '../../utils/currency';
import { daysBetweenISO, formatDateArabic, getTodayISO } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { ModalSheet } from '../common/ModalSheet';

const FREQ_LABELS: Record<RecurrenceFrequency, string> = {
  daily: 'كل يوم',
  weekly: 'كل أسبوع',
  monthly: 'كل شهر',
  yearly: 'كل سنة',
  custom: 'كل مدة محددة',
};

export const BillsRecurringView: React.FC = () => {
  const {
    snapshot,
    saveBill,
    deleteBill,
    recordBillOccurrence,
    skipBillOccurrence,
    pushToast,
    fmt,
  } = useFinanceStore();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringBill | null>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [isBill, setIsBill] = useState(true);
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [customIntervalDays, setCustomIntervalDays] = useState('30');
  const [nextDueDate, setNextDueDate] = useState(getTodayISO());
  const [autoMode, setAutoMode] = useState<'manual_confirm' | 'local_auto'>('manual_confirm');
  const [notes, setNotes] = useState('');

  const [confirmBill, setConfirmBill] = useState<RecurringBill | null>(null);
  const [confirmAccountId, setConfirmAccountId] = useState('');
  const [confirmAmountStr, setConfirmAmountStr] = useState('');
  const [confirmDate, setConfirmDate] = useState(getTodayISO());
  const [deleteTarget, setDeleteTarget] = useState<RecurringBill | null>(null);

  const today = getTodayISO();

  const sortedBills = useMemo(
    () => [...snapshot.recurringBills].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)),
    [snapshot.recurringBills]
  );

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setKind('expense');
    setIsBill(true);
    setAmountStr('');
    setAccountId(snapshot.accounts[0]?.id || '');
    setCategoryId(snapshot.categories[0]?.id || '');
    setGroupId(snapshot.groups[0]?.id || '');
    setFrequency('monthly');
    setCustomIntervalDays('30');
    setNextDueDate(getTodayISO());
    setAutoMode('manual_confirm');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (bill: RecurringBill) => {
    setEditing(bill);
    setTitle(bill.title);
    setKind(bill.kind);
    setIsBill(bill.isBill);
    setAmountStr(piastresToEditableString(bill.amount));
    setAccountId(bill.accountId);
    setCategoryId(bill.categoryId || '');
    setGroupId(bill.groupId || '');
    setFrequency(bill.frequency);
    setCustomIntervalDays(String(bill.customIntervalDays || 30));
    setNextDueDate(bill.nextDueDate);
    setAutoMode(bill.autoMode || 'manual_confirm');
    setNotes(bill.notes || '');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseEGPToPiastres(amountStr);
    if (!title.trim() || amount <= 0 || !accountId) {
      pushToast('error', 'اكتب اسم الفاتورة والمبلغ واختار الحساب.');
      return;
    }
    const diff = daysBetweenISO(today, nextDueDate);
    await saveBill({
      id: editing?.id,
      title: title.trim(),
      kind,
      amount,
      accountId,
      categoryId: kind === 'transfer' ? undefined : categoryId || undefined,
      groupId: kind === 'transfer' ? undefined : groupId || undefined,
      frequency,
      customIntervalDays:
        frequency === 'custom' ? Math.max(1, parseInt(customIntervalDays, 10) || 30) : undefined,
      startDate: editing?.startDate || nextDueDate,
      nextDueDate,
      isBill,
      status: diff < 0 ? 'overdue' : diff === 0 ? 'due' : 'upcoming',
      requireConfirmation: autoMode !== 'local_auto',
      autoMode,
      notes: notes.trim() || undefined,
    });
    setFormOpen(false);
  };

  const openRecordConfirm = (bill: RecurringBill) => {
    setConfirmBill(bill);
    setConfirmAccountId(bill.accountId);
    setConfirmAmountStr(piastresToEditableString(bill.amount));
    setConfirmDate(getTodayISO());
  };

  const handleConfirmRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmBill) return;
    const amt = parseEGPToPiastres(confirmAmountStr);
    if (amt <= 0) {
      pushToast('error', 'اكتب مبلغ صح أكبر من صفر.');
      return;
    }
    const res = await recordBillOccurrence(
      confirmBill.id,
      confirmAccountId,
      amt,
      confirmDate
    );
    if (!res.ok && res.error) {
      pushToast('error', res.error);
    } else {
      setConfirmBill(null);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-primary">الفواتير والمصاريف المتكررة</h2>
          <p className="text-xs text-muted">
            تقدر تخليها للتذكير اليدوي بس أو تتسجل أوتوماتيك في دفترك المحلي في ميعادها من غير تكرار.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={snapshot.accounts.length === 0}
          className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>ضِيف فاتورة أو ميعاد متكرر</span>
        </button>
      </div>

      {sortedBills.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="مفيش فواتير أو حاجات متكررة لسه"
          description="سجّل فواتير الكهرباء والنت أو الإيجار أو مرتبك الشهري عشان تتابع مواعيدها في مركز الإشعارات."
          actionLabel={snapshot.accounts.length > 0 ? 'ضِيف أول فاتورة' : undefined}
          onAction={snapshot.accounts.length > 0 ? openNew : undefined}
        />
      ) : (
        <div className="space-y-3">
          {sortedBills.map((bill) => {
            const acc = snapshot.accounts.find((a) => a.id === bill.accountId);
            const diff = daysBetweenISO(today, bill.nextDueDate);
            const isOverdue = diff < 0;
            const isDueToday = diff === 0;
            const statusText = isOverdue
              ? `متأخرة (${Math.abs(diff)} يوم)`
              : isDueToday
                ? 'معادها النهارده'
                : `بعد ${diff} يوم`;

            return (
              <div
                key={bill.id}
                className="rounded-2xl bg-surface border border-hairline p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-primary">{bill.title}</h3>
                    <span
                      className={`text-xs font-semibold ${
                        isOverdue
                          ? 'text-rose-600 dark:text-rose-400'
                          : isDueToday
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      · {statusText}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-subtle text-secondary">
                      {bill.autoMode === 'local_auto' ? 'تسجيل تلقائي محلي' : 'تأكيد يدوي'}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {bill.isBill ? 'فاتورة' : 'عملية متكررة'} ·{' '}
                    {bill.frequency === 'custom'
                      ? `كل ${bill.customIntervalDays || 30} يوم`
                      : FREQ_LABELS[bill.frequency]}{' '}
                    · الميعاد الجاي: {formatDateArabic(bill.nextDueDate)} · {acc?.name || 'حساب'}
                  </p>
                  {bill.notes && <p className="text-xs text-secondary">{bill.notes}</p>}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <span className="text-base font-bold tabular-nums text-primary ml-2">
                    {fmt(bill.amount)}
                  </span>

                  <button
                    type="button"
                    onClick={() => openRecordConfirm(bill)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-accent text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Check className="w-4 h-4" />
                    <span>سجّلها في الدفتر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void skipBillOccurrence(bill.id)}
                    title="فوّت المرة دي"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-hairline text-muted hover:bg-subtle hover:text-primary"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(bill)}
                    aria-label="تعديل"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-primary"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(bill)}
                    aria-label="مسح"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Bill Modal */}
      <ModalSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'تعديل الفاتورة أو الجدول' : 'ضِيف فاتورة أو عملية متكررة'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">الاسم</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: فاتورة الكهرباء، اشتراك النت، الإيجار"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">دي إيه؟</label>
              <select
                value={isBill ? 'bill' : 'recurring'}
                onChange={(e) => setIsBill(e.target.value === 'bill')}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="bill">فاتورة أو التزام</option>
                <option value="recurring">عملية متكررة</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">نوعها</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as 'expense' | 'income')}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="expense">مصروف</option>
                <option value="income">دخل</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ (ج.م)</label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">بتتكرر كل قد إيه؟</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="daily">كل يوم</option>
                <option value="weekly">كل أسبوع</option>
                <option value="monthly">كل شهر</option>
                <option value="yearly">كل سنة</option>
                <option value="custom">مدة محددة بالأيام</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">الميعاد الجاي</label>
              <input
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
          </div>

          {frequency === 'custom' && (
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">عدد الأيام بين كل مرة</label>
              <input
                type="number"
                min={1}
                value={customIntervalDays}
                onChange={(e) => setCustomIntervalDays(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
          )}

          {/* AutoMode Selector */}
          <div className="rounded-xl bg-subtle border border-hairline p-3.5 space-y-2">
            <label className="block text-xs font-bold text-primary">طريقة التسجيل في الميعاد</label>
            <div className="space-y-2 text-xs">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="billAutoMode"
                  checked={autoMode === 'manual_confirm'}
                  onChange={() => setAutoMode('manual_confirm')}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-primary">تذكير بس للتأكيد اليدوي (الأضمن)</strong> — يجيلك إشعار في الميعاد وانت تأكد وتسجل السعر الحقيقي بنفسك.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="billAutoMode"
                  checked={autoMode === 'local_auto'}
                  onChange={() => setAutoMode('local_auto')}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-primary">تسجيل تلقائي محلي في الدفتر</strong> — لما تفتح التطبيق في الميعاد أو بعده يتسجل في دفترك أوتوماتيك من غير تكرار (للحسابات المحلية بس، مش دفع بنكي).
                </span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
            {editing ? 'احفظ التعديلات' : 'احفظ الميعاد'}
          </button>
        </form>
      </ModalSheet>

      {/* Confirm Recording Occurrence Modal */}
      <ModalSheet
        open={!!confirmBill}
        onClose={() => setConfirmBill(null)}
        title="تأكيد تسجيل العملية في الدفتر"
      >
        {confirmBill && (
          <form onSubmit={handleConfirmRecord} className="space-y-4">
            <p className="text-xs text-secondary bg-subtle p-3 rounded-xl leading-relaxed">
              هتتسجل «{confirmBill.title}» بتاعة ميعاد {formatDateArabic(confirmBill.nextDueDate)} في دفترك المحلي ويتحدث رصيد الحساب (ده تسجيل حسابات بس مش دفع إلكتروني).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">الحساب</label>
                <select
                  value={confirmAccountId}
                  onChange={(e) => setConfirmAccountId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                >
                  {snapshot.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ الحقيقي (ج.م)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={confirmAmountStr}
                  onChange={(e) => setConfirmAmountStr(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">تاريخ التسجيل</label>
              <input
                type="date"
                required
                value={confirmDate}
                onChange={(e) => setConfirmDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              أكّد التسجيل دلوقتي
            </button>
          </form>
        )}
      </ModalSheet>

      <ConfirmDialog
        open={!!deleteTarget}
        title="تأكيد المسح"
        message={deleteTarget ? `متأكد إنك عايز تمسح "${deleteTarget.title}"؟` : ''}
        danger
        confirmLabel="امسح"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteBill(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
