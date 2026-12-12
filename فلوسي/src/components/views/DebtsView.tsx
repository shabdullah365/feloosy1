import React, { useMemo, useState } from 'react';
import { CheckCircle2, HandCoins, History, Plus, Trash2 } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { Debt, DebtDirection } from '../../types/finance';
import { parseEGPToPiastres, piastresToEditableString } from '../../utils/currency';
import { formatDateArabic, getTodayISO } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { ModalSheet } from '../common/ModalSheet';

export const DebtsView: React.FC = () => {
  const { snapshot, createDebt, recordDebtPayment, deleteDebt, pushToast, fmt } = useFinanceStore();

  const [tab, setTab] = useState<'all' | DebtDirection>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [direction, setDirection] = useState<DebtDirection>('owed_to_me');
  const [person, setPerson] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState('');
  const [createdDate, setCreatedDate] = useState(getTodayISO());
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [affectAccountBalance, setAffectAccountBalance] = useState(true);

  const [payDebt, setPayDebt] = useState<Debt | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payAccountId, setPayAccountId] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNotes, setPayNotes] = useState('');

  const [historyDebt, setHistoryDebt] = useState<Debt | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null);

  const totals = useMemo(() => {
    let receivable = 0;
    let payable = 0;
    for (const d of snapshot.debts) {
      if (d.direction === 'owed_to_me') receivable += d.remainingAmount;
      else payable += d.remainingAmount;
    }
    return { receivable, payable };
  }, [snapshot.debts]);

  const filteredDebts = useMemo(() => {
    return snapshot.debts.filter((d) => (tab === 'all' ? true : d.direction === tab));
  }, [snapshot.debts, tab]);

  const openNew = () => {
    setDirection('owed_to_me');
    setPerson('');
    setAmountStr('');
    setAccountId(snapshot.accounts[0]?.id || '');
    setCreatedDate(getTodayISO());
    setDueDate('');
    setNotes('');
    setAffectAccountBalance(true);
    setFormOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const principal = parseEGPToPiastres(amountStr);
    if (!person.trim() || principal <= 0 || !accountId) {
      pushToast('error', 'اكتب اسم الشخص والمبلغ الصح واختار الحساب.');
      return;
    }
    await createDebt({
      direction,
      person: person.trim(),
      principalAmount: principal,
      accountId,
      createdDate,
      dueDate: dueDate || undefined,
      notes: notes.trim() || undefined,
      affectAccountBalance,
    });
    setFormOpen(false);
  };

  const openPaymentModal = (debt: Debt, full = false) => {
    setPayDebt(debt);
    setPayAmountStr(full ? piastresToEditableString(debt.remainingAmount) : '');
    setPayAccountId(debt.accountId || snapshot.accounts[0]?.id || '');
    setPayDate(getTodayISO());
    setPayNotes('');
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDebt) return;
    const amt = parseEGPToPiastres(payAmountStr);
    const res = await recordDebtPayment(
      payDebt.id,
      amt,
      payAccountId,
      payDate,
      payNotes.trim() || undefined
    );
    if (!res.ok && res.error) {
      pushToast('error', res.error);
    } else {
      setPayDebt(null);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-surface border border-hairline p-4">
          <p className="text-xs text-muted">فلوس ليك بره (مستحقة ليك)</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
            {fmt(totals.receivable)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface border border-hairline p-4">
          <p className="text-xs text-muted">فلوس عليك للناس (لازم تسددها)</p>
          <p className="text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-1">
            {fmt(totals.payable)}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted bg-subtle rounded-xl p-3 leading-relaxed">
        ملحوظة حسابية مهمة: السلف وتحصيل الديون أو سدادها بيأثر على رصيد حسابك بس، ومبيتحسبش ضمن مصاريفك أو دخلك الشهري عشان حساباتك تفضل صح.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-subtle rounded-xl">
          {[
            { id: 'all' as const, label: 'الكل' },
            { id: 'owed_to_me' as const, label: 'فلوس ليك بره' },
            { id: 'owed_by_me' as const, label: 'فلوس عليك' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium ${
                tab === t.id ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={snapshot.accounts.length === 0}
          className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>سجّل دين جديد</span>
        </button>
      </div>

      {filteredDebts.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="w-6 h-6" />}
          title="مفيش ديون متسجلة"
          description="سجّل الفلوس اللي ليك عند الناس أو اللي عليك، وتابع الأقساط والسداد الجزئي أو الكامل بمواعيده."
          actionLabel={snapshot.accounts.length > 0 ? 'سجّل أول دين' : undefined}
          onAction={snapshot.accounts.length > 0 ? openNew : undefined}
        />
      ) : (
        <div className="space-y-3">
          {filteredDebts.map((debt) => {
            const isReceivable = debt.direction === 'owed_to_me';
            const isSettled = debt.status === 'settled' || debt.remainingAmount === 0;
            return (
              <div
                key={debt.id}
                className="rounded-2xl bg-surface border border-hairline p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-primary">{debt.person}</h3>
                      <span
                        className={`text-xs font-semibold ${
                          isReceivable
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        · {isReceivable ? 'ليك (هتحصله)' : 'عليك (هتسدده)'}
                      </span>
                      {isSettled && (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>خلص بالكامل</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted">
                      أصل المبلغ: <span className="tabular-nums">{fmt(debt.principalAmount)}</span> · اللي باقي:{' '}
                      <strong className="text-primary tabular-nums">{fmt(debt.remainingAmount)}</strong>
                      {debt.dueDate ? ` · الميعاد: ${formatDateArabic(debt.dueDate)}` : ''}
                    </p>
                    {debt.notes && <p className="text-xs text-secondary">{debt.notes}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isSettled && (
                      <>
                        <button
                          type="button"
                          onClick={() => openPaymentModal(debt, false)}
                          className="min-h-[40px] px-3 rounded-xl bg-subtle text-xs font-medium text-primary hover:opacity-90"
                        >
                          دفعة على الحساب
                        </button>
                        <button
                          type="button"
                          onClick={() => openPaymentModal(debt, true)}
                          className="min-h-[40px] px-3 rounded-xl bg-accent text-white text-xs font-medium"
                        >
                          {isReceivable ? 'تحصيل الباقي كله' : 'سداد الباقي كله'}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setHistoryDebt(debt)}
                      className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-medium text-secondary hover:bg-subtle flex items-center gap-1"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>السجل ({debt.payments.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(debt)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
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

      {/* Create Debt Modal */}
      <ModalSheet open={formOpen} onClose={() => setFormOpen(false)} title="سجّل دين جديد">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-subtle rounded-xl">
            <button
              type="button"
              onClick={() => setDirection('owed_to_me')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold ${
                direction === 'owed_to_me' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              فلوس ليك (سلّفت حد)
            </button>
            <button
              type="button"
              onClick={() => setDirection('owed_by_me')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold ${
                direction === 'owed_by_me' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              فلوس عليك (استلفت من حد)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">اسم الشخص أو الجهة</label>
              <input
                type="text"
                required
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder="مثال: طارق، كريم"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">المبلغ الكلي (ج.م)</label>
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">تاريخ الدين</label>
              <input
                type="date"
                required
                value={createdDate}
                onChange={(e) => setCreatedDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">ميعاد السداد (اختياري)</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={affectAccountBalance}
              onChange={(e) => setAffectAccountBalance(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span>خصم أو إضافة المبلغ على رصيد الحساب المختار دلوقتي</span>
          </label>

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
            احفظ الدين
          </button>
        </form>
      </ModalSheet>

      {/* Debt Payment Modal */}
      <ModalSheet
        open={!!payDebt}
        onClose={() => setPayDebt(null)}
        title={
          payDebt
            ? payDebt.direction === 'owed_to_me'
              ? `تحصيل من ${payDebt.person}`
              : `سداد لـ ${payDebt.person}`
            : ''
        }
      >
        {payDebt && (
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <p className="text-xs text-muted bg-subtle p-3 rounded-xl tabular-nums">
              اللي باقي دلوقتي: <strong>{fmt(payDebt.remainingAmount)}</strong>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">مبلغ الدفعة (ج.م)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={payAmountStr}
                  onChange={(e) => setPayAmountStr(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">الحساب</label>
                <select
                  value={payAccountId}
                  onChange={(e) => setPayAccountId(e.target.value)}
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
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">تاريخ الدفعة</label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              سجّل الدفعة
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Debt Payment History */}
      <ModalSheet
        open={!!historyDebt}
        onClose={() => setHistoryDebt(null)}
        title={historyDebt ? `سجل دفعات: ${historyDebt.person}` : ''}
      >
        {historyDebt && (
          <div className="space-y-3">
            {historyDebt.payments.length === 0 ? (
              <p className="text-sm text-muted text-center py-6">مفيش دفعات متسجلة لسه.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {historyDebt.payments.map((p) => {
                  const acc = snapshot.accounts.find((a) => a.id === p.accountId);
                  return (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-primary">
                          {p.notes || (historyDebt.direction === 'owed_to_me' ? 'تحصيل دفعة' : 'سداد دفعة')}
                        </p>
                        <p className="text-xs text-muted">
                          {acc?.name || 'حساب'} · {formatDateArabic(p.date)}
                        </p>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-primary">
                        {fmt(p.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </ModalSheet>

      <ConfirmDialog
        open={!!deleteTarget}
        title="تأكيد مسح الدين"
        message={
          deleteTarget
            ? `متأكد إنك عايز تمسح سجل الدين بتاع "${deleteTarget.person}" وكل العمليات المرتبطة بيه؟`
            : ''
        }
        danger
        confirmLabel="امسح"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteDebt(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
