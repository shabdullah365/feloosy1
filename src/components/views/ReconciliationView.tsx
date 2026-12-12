import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, RotateCcw, Scale, Trash2 } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { AccountReconciliation, ReconciliationReason } from '../../types/finance';
import { parseEGPToPiastres, piastresToEditableString } from '../../utils/currency';
import { formatDateArabic, getTodayISO } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ModalSheet } from '../common/ModalSheet';

const REASON_OPTIONS: Array<{ id: ReconciliationReason; label: string; defaultDir: 'in' | 'out' }> = [
  { id: 'missing_expense', label: 'مصروف نسيت أسجله', defaultDir: 'out' },
  { id: 'missing_income', label: 'فلوس دخلتلي ونسيت أسجلها', defaultDir: 'in' },
  { id: 'refund', label: 'فلوس رجعتلي (استرداد)', defaultDir: 'in' },
  { id: 'withdrawal', label: 'سحب كاش مش متسجل', defaultDir: 'out' },
  { id: 'deposit', label: 'إيداع مش متسجل', defaultDir: 'in' },
  { id: 'other_explained', label: 'سبب تاني معروف', defaultDir: 'out' },
  { id: 'unexplained', label: 'فرق لسه مش عارف سببه', defaultDir: 'out' },
];

interface DraftItem {
  key: string;
  reason: ReconciliationReason;
  amountStr: string;
  direction: 'in' | 'out';
  date: string;
  categoryId: string;
  groupId: string;
  notes: string;
}

export const ReconciliationView: React.FC = () => {
  const {
    snapshot,
    accountBalances,
    createReconciliation,
    explainPendingReconciliation,
    reverseReconciliation,
    pushToast,
    fmt,
    amountsHidden,
    isAuthConfigured,
    requestAuth,
  } = useFinanceStore();

  const [accountId, setAccountId] = useState(snapshot.accounts[0]?.id || '');
  const [actualStr, setActualStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [reverseTarget, setReverseTarget] = useState<AccountReconciliation | null>(null);

  // Pending reconciliation completion modal
  const [pendingTarget, setPendingTarget] = useState<AccountReconciliation | null>(null);
  const [pendingItems, setPendingItems] = useState<DraftItem[]>([]);

  const selectedAccount = useMemo(
    () => snapshot.accounts.find((a) => a.id === accountId) || snapshot.accounts[0],
    [snapshot.accounts, accountId]
  );

  const expectedBalance = selectedAccount
    ? accountBalances[selectedAccount.id] ?? selectedAccount.openingBalance
    : 0;

  const actualBalance = actualStr.trim() === '' ? expectedBalance : parseEGPToPiastres(actualStr);
  const difference = actualBalance - expectedBalance; // actual - expected

  const itemsSignedSum = useMemo(() => {
    return items.reduce((sum, item) => {
      const amt = Math.abs(parseEGPToPiastres(item.amountStr));
      return sum + (item.direction === 'in' ? amt : -amt);
    }, 0);
  }, [items]);

  const remainingUnexplained = difference - itemsSignedSum;

  const createDraftRow = (rem: number, defaultDate: string, presetReason?: ReconciliationReason): DraftItem => {
    const defaultDir: 'in' | 'out' = rem >= 0 ? 'in' : 'out';
    const defaultReason: ReconciliationReason =
      presetReason || (defaultDir === 'in' ? 'missing_income' : 'missing_expense');
    return {
      key: `${Date.now()}_${Math.random()}`,
      reason: defaultReason,
      amountStr: rem !== 0 ? piastresToEditableString(Math.abs(rem)) : '',
      direction: defaultDir,
      date: defaultDate,
      categoryId: '',
      groupId: '',
      notes: '',
    };
  };

  const addExplanationRow = (presetReason?: ReconciliationReason) => {
    setItems((prev) => [...prev, createDraftRow(remainingUnexplained, date, presetReason)]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    if (actualStr.trim() === '') {
      pushToast('error', 'اكتب الرصيد الحقيقي الموجود في إيدك أو الحساب دلوقتي.');
      return;
    }

    const parsedItems = items
      .map((item) => ({
        reason: item.reason,
        amount: Math.abs(parseEGPToPiastres(item.amountStr)),
        direction: item.direction,
        date: item.date || date,
        categoryId: item.categoryId || undefined,
        groupId: item.groupId || undefined,
        notes: item.notes.trim() || undefined,
      }))
      .filter((x) => x.amount > 0);

    const submitReconciliation = async () => {
      await createReconciliation({
        accountId: selectedAccount.id,
        date,
        expectedBalance,
        actualBalance,
        items: parsedItems,
        notes: notes.trim() || undefined,
      });

      setActualStr('');
      setItems([]);
      setNotes('');
    };

    const requiresAuth =
      isAuthConfigured &&
      (snapshot.preferences.protectedActions?.editBalances !== false ||
        snapshot.preferences.lockedAccountIds?.includes(selectedAccount.id));

    if (requiresAuth) {
      requestAuth(`تأكيد الهوية لاعتماد تسوية حساب "${selectedAccount.name}"`, () => {
        void submitReconciliation();
      });
      return;
    }

    await submitReconciliation();
  };

  const openPendingModal = (rec: AccountReconciliation) => {
    setPendingTarget(rec);
    setPendingItems([createDraftRow(rec.unexplainedDifference, rec.date)]);
  };

  const pendingSignedSum = useMemo(() => {
    return pendingItems.reduce((sum, item) => {
      const amt = Math.abs(parseEGPToPiastres(item.amountStr));
      return sum + (item.direction === 'in' ? amt : -amt);
    }, 0);
  }, [pendingItems]);

  const handleSavePendingExplanation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingTarget) return;
    const parsed = pendingItems
      .map((item) => ({
        reason: item.reason,
        amount: Math.abs(parseEGPToPiastres(item.amountStr)),
        direction: item.direction,
        date: item.date || pendingTarget.date,
        categoryId: item.categoryId || undefined,
        groupId: item.groupId || undefined,
        notes: item.notes.trim() || undefined,
      }))
      .filter((x) => x.amount > 0);

    if (parsed.length === 0) {
      pushToast('error', 'اكتب مبلغ صح لبند واحد على الأقل عشان تفسّر الفرق.');
      return;
    }

    await explainPendingReconciliation(pendingTarget.id, parsed);
    setPendingTarget(null);
    setPendingItems([]);
  };

  if (snapshot.accounts.length === 0) {
    return (
      <div className="rounded-2xl bg-surface border border-hairline p-8 text-center max-w-lg mx-auto">
        <p className="text-sm text-muted">ضِيف حساب الأول عشان تقدر تعمل تسوية رصيد.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-surface border border-hairline p-5 space-y-5"
      >
        <div className="flex items-center gap-2">
          <Scale className="w-5 h-5 text-accent" />
          <div>
            <h2 className="text-base font-bold text-primary">تسوية رصيد الحساب</h2>
            <p className="text-xs text-muted">
              قارن رصيد التطبيق بالرصيد الحقيقي؛ تقدر تفسّر الفرق دلوقتي أو تحفظه معلق وتفسره على مهلك بعدين.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">الحساب</label>
            <select
              value={selectedAccount?.id || ''}
              onChange={(e) => {
                setAccountId(e.target.value);
                setItems([]);
              }}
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
            <label className="block text-xs font-medium text-secondary mb-1.5">الرصيد الحقيقي دلوقتي (ج.م)</label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={actualStr}
              onChange={(e) => setActualStr(e.target.value)}
              placeholder={amountsHidden ? '•••••' : piastresToEditableString(expectedBalance)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">تاريخ التسوية</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>
        </div>

        {/* Comparison Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-subtle rounded-xl p-4">
          <div>
            <p className="text-xs text-muted">المتوقع في التطبيق</p>
            <p className="text-base font-bold text-primary tabular-nums mt-0.5">
              {fmt(expectedBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">الفرق الكلي (الحقيقي - المتوقع)</p>
            <p
              className={`text-base font-bold tabular-nums mt-0.5 ${
                difference === 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {fmt(difference, { showSign: !amountsHidden })}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">الباقي اللي لسه متفسرش</p>
            <p
              className={`text-base font-bold tabular-nums mt-0.5 ${
                remainingUnexplained === 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {fmt(remainingUnexplained, { showSign: !amountsHidden })}
            </p>
          </div>
        </div>

        {/* Explanation Items */}
        {actualStr.trim() !== '' && difference !== 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-xs font-bold text-secondary">
                تفاصيل الفرق (تقدر تضيف سبب وتاريخ قديم وتصنيف، أو تسيبه معلق لبعدين)
              </h3>
              <button
                type="button"
                onClick={() => addExplanationRow()}
                className="min-h-[38px] px-3 rounded-xl bg-subtle text-xs font-medium text-primary flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ضِيف سبب للفرق</span>
              </button>
            </div>

            {items.length === 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-900/30 rounded-xl p-3">
                لو مش فاكر سبب الفرق دلوقتي، تقدر تحفظ التسوية كـ «فرق معلق» وهتجيلك تذكيرة في الإشعارات عشان تفسّره لما تفتكر.
              </p>
            )}

            {items.map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-hairline p-3 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-muted mb-1">السبب</label>
                    <select
                      value={item.reason}
                      onChange={(e) => {
                        const nextReason = e.target.value as ReconciliationReason;
                        const found = REASON_OPTIONS.find((r) => r.id === nextReason);
                        setItems((prev) =>
                          prev.map((x) =>
                            x.key === item.key
                              ? { ...x, reason: nextReason, direction: found?.defaultDir || x.direction }
                              : x
                          )
                        );
                      }}
                      className="w-full min-h-[40px] px-2.5 rounded-lg bg-subtle border border-hairline text-xs text-primary"
                    >
                      {REASON_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-muted mb-1">التأثير</label>
                    <select
                      value={item.direction}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.key === item.key ? { ...x, direction: e.target.value as 'in' | 'out' } : x
                          )
                        )
                      }
                      className="w-full min-h-[40px] px-2.5 rounded-lg bg-subtle border border-hairline text-xs text-primary"
                    >
                      <option value="in">زيادة (+)</option>
                      <option value="out">نقص (-)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] text-muted mb-1">المبلغ (ج.م)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={item.amountStr}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.key === item.key ? { ...x, amountStr: e.target.value } : x))
                        )
                      }
                      className="w-full min-h-[40px] px-2.5 rounded-lg bg-subtle border border-hairline text-xs text-primary tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-muted mb-1">تاريخها الفعلي</label>
                    <input
                      type="date"
                      value={item.date}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.key === item.key ? { ...x, date: e.target.value } : x))
                        )
                      }
                      className="w-full min-h-[40px] px-2 rounded-lg bg-subtle border border-hairline text-xs text-primary"
                    />
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.key !== item.key))}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      aria-label="مسح البند"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={item.categoryId}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.key === item.key ? { ...x, categoryId: e.target.value } : x))
                      )
                    }
                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-subtle border border-hairline text-xs text-primary"
                  >
                    <option value="">تصنيف (اختياري)</option>
                    {snapshot.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={item.groupId}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.key === item.key ? { ...x, groupId: e.target.value } : x))
                      )
                    }
                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-subtle border border-hairline text-xs text-primary"
                  >
                    <option value="">مجموعة (اختياري)</option>
                    {snapshot.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={item.notes}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.key === item.key ? { ...x, notes: e.target.value } : x))
                      )
                    }
                    placeholder="وصف البند (اختياري)"
                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-subtle border border-hairline text-xs text-primary"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات التسوية</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="أي ملاحظة تفكرك بالتسوية دي..."
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
          />
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
        >
          {remainingUnexplained === 0
            ? 'اعتماد التسوية الكاملة'
            : items.length === 0
              ? 'حفظ الفارق كـ «معلق غير مفسر» مؤقتاً'
              : 'حفظ التسوية الجزئية والباقي معلق'}
        </button>
      </form>

      {/* Reconciliation History */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3">
        <h3 className="text-sm font-bold text-primary">سجل التسويات السابقة</h3>
        {snapshot.reconciliations.length === 0 ? (
          <p className="text-xs text-muted py-4">مفيش عمليات تسوية متسجلة لسه.</p>
        ) : (
          <div className="divide-y divide-hairline">
            {snapshot.reconciliations.map((rec) => {
              const acc = snapshot.accounts.find((a) => a.id === rec.accountId);
              return (
                <div
                  key={rec.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-primary">{acc?.name || 'حساب'}</span>
                      <span
                        className={`text-xs font-semibold ${
                          rec.status === 'completed'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : rec.status === 'partial'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-muted line-through'
                        }`}
                      >
                        ·{' '}
                        {rec.status === 'completed'
                          ? 'تسوية مكتملة'
                          : rec.status === 'partial'
                            ? 'تسوية جزئية / معلقة'
                            : 'اتلغت بأمان'}
                      </span>
                    </div>
                    <p className="text-xs text-muted tabular-nums">
                      {formatDateArabic(rec.date)} · المتوقع: {fmt(rec.expectedBalance)} · الحقيقي:{' '}
                      {fmt(rec.actualBalance)} · الفرق:{' '}
                      {fmt(rec.difference, { showSign: !amountsHidden })}
                    </p>
                    {rec.unexplainedDifference !== 0 && rec.status === 'partial' && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 tabular-nums">
                        مبلغ لسه معلق من غير تفسير: {fmt(rec.unexplainedDifference, { showSign: !amountsHidden })}
                      </p>
                    )}
                  </div>

                  {rec.status !== 'reversed' && (
                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                      {rec.status === 'partial' && rec.unexplainedDifference !== 0 && (
                        <button
                          type="button"
                          onClick={() => openPendingModal(rec)}
                          className="min-h-[38px] px-3 rounded-xl bg-accent text-white text-xs font-medium flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>كمّل تفسير الفرق</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReverseTarget(rec)}
                        className="min-h-[38px] px-3 rounded-xl border border-hairline text-xs font-medium text-secondary hover:bg-subtle flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>تراجع آمن</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Complete Pending Reconciliation Modal */}
      <ModalSheet
        open={!!pendingTarget}
        onClose={() => setPendingTarget(null)}
        title="استكمال تفسير الفارق المعلق"
        maxWidth="max-w-2xl"
      >
        {pendingTarget && (
          <form onSubmit={handleSavePendingExplanation} className="space-y-4">
            <div className="rounded-xl bg-subtle p-3 flex items-center justify-between text-xs">
              <span>المبلغ المعلق حالياً:</span>
              <strong className="tabular-nums text-amber-600 dark:text-amber-400">
                {fmt(pendingTarget.unexplainedDifference, { showSign: !amountsHidden })}
              </strong>
            </div>

            <div className="space-y-3">
              {pendingItems.map((item) => (
                <div key={item.key} className="rounded-xl border border-hairline p-3 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] text-muted mb-1">السبب</label>
                      <select
                        value={item.reason}
                        onChange={(e) => {
                          const nextReason = e.target.value as ReconciliationReason;
                          const found = REASON_OPTIONS.find((r) => r.id === nextReason);
                          setPendingItems((prev) =>
                            prev.map((x) =>
                              x.key === item.key
                                ? { ...x, reason: nextReason, direction: found?.defaultDir || x.direction }
                                : x
                            )
                          );
                        }}
                        className="w-full min-h-[38px] px-2 rounded-lg bg-subtle border border-hairline text-xs"
                      >
                        {REASON_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-muted mb-1">التأثير</label>
                      <select
                        value={item.direction}
                        onChange={(e) =>
                          setPendingItems((prev) =>
                            prev.map((x) =>
                              x.key === item.key ? { ...x, direction: e.target.value as 'in' | 'out' } : x
                            )
                          )
                        }
                        className="w-full min-h-[38px] px-2 rounded-lg bg-subtle border border-hairline text-xs"
                      >
                        <option value="in">زيادة (+)</option>
                        <option value="out">نقص (-)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-muted mb-1">المبلغ (ج.م)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.amountStr}
                        onChange={(e) =>
                          setPendingItems((prev) =>
                            prev.map((x) => (x.key === item.key ? { ...x, amountStr: e.target.value } : x))
                          )
                        }
                        className="w-full min-h-[38px] px-2 rounded-lg bg-subtle border border-hairline text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-muted mb-1">التاريخ الفعلي</label>
                      <input
                        type="date"
                        value={item.date}
                        onChange={(e) =>
                          setPendingItems((prev) =>
                            prev.map((x) => (x.key === item.key ? { ...x, date: e.target.value } : x))
                          )
                        }
                        className="w-full min-h-[38px] px-2 rounded-lg bg-subtle border border-hairline text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={item.categoryId}
                      onChange={(e) =>
                        setPendingItems((prev) =>
                          prev.map((x) => (x.key === item.key ? { ...x, categoryId: e.target.value } : x))
                        )
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-subtle border border-hairline text-xs"
                    >
                      <option value="">تصنيف (اختياري)</option>
                      {snapshot.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={item.groupId}
                      onChange={(e) =>
                        setPendingItems((prev) =>
                          prev.map((x) => (x.key === item.key ? { ...x, groupId: e.target.value } : x))
                        )
                      }
                      className="w-full min-h-[36px] px-2 rounded-lg bg-subtle border border-hairline text-xs"
                    >
                      <option value="">مجموعة (اختياري)</option>
                      {snapshot.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={item.notes}
                      onChange={(e) =>
                        setPendingItems((prev) =>
                          prev.map((x) => (x.key === item.key ? { ...x, notes: e.target.value } : x))
                        )
                      }
                      placeholder="توضيح..."
                      className="w-full min-h-[36px] px-2 rounded-lg bg-subtle border border-hairline text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() =>
                  setPendingItems((prev) => [
                    ...prev,
                    createDraftRow(pendingTarget.unexplainedDifference - pendingSignedSum, pendingTarget.date),
                  ])
                }
                className="text-accent font-medium hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ضِيف بند تاني</span>
              </button>
              <span className="text-muted tabular-nums">
                الباقي بعد التعديل:{' '}
                {fmt(pendingTarget.unexplainedDifference - pendingSignedSum, { showSign: !amountsHidden })}
              </span>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              احفظ التفسير وحدث التسوية
            </button>
          </form>
        )}
      </ModalSheet>

      <ConfirmDialog
        open={!!reverseTarget}
        title="التراجع الآمن عن التسوية"
        message="هيتلغي سجل التسوية دي وتتمسح قيود التعديل بتاعتها من الدفتر من غير ما يأثر على باقي عملياتك."
        danger
        confirmLabel="أكّد التراجع"
        onConfirm={async () => {
          if (reverseTarget) {
            await reverseReconciliation(reverseTarget.id);
            setReverseTarget(null);
          }
        }}
        onCancel={() => setReverseTarget(null)}
      />
    </div>
  );
};
