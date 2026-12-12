import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit2,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { Gamiya, GamiyaInstallment, MainTab } from '../../types/finance';
import { formatAccountOptionLabel } from '../../utils/accountVisuals';
import {
  parseEGPToPiastres,
  piastresToEditableString,
  safePercent,
} from '../../utils/currency';
import { formatDateArabic, getNowTimeHHMM, getTodayISO } from '../../utils/date';
import { computeGamiyaTurnDate } from '../../utils/gamiyaSchedule';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { ModalSheet } from '../common/ModalSheet';

interface GamiyatViewProps {
  onNavigateTab?: (tab: MainTab) => void;
}

export const GamiyatView: React.FC<GamiyatViewProps> = ({ onNavigateTab }) => {
  const {
    snapshot,
    accountBalances,
    saveGamiya,
    payGamiyaInstallment,
    receiveGamiyaPayout,
    deleteGamiya,
    pushToast,
    fmt,
  } = useFinanceStore();

  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'completed'>('active');
  const [expandedId, setExpandedId] = useState<string | null>(snapshot.gamiyat[0]?.id || null);

  // Create / Edit Gamiya form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingGam, setEditingGam] = useState<Gamiya | null>(null);
  const [name, setName] = useState('');
  const [installmentStr, setInstallmentStr] = useState('');
  const [totalMembersStr, setTotalMembersStr] = useState('10');
  const [customPayoutEnabled, setCustomPayoutEnabled] = useState(false);
  const [customPayoutStr, setCustomPayoutStr] = useState('');
  const [frequency, setFrequency] = useState<'monthly' | 'weekly'>('monthly');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [paymentDayStr, setPaymentDayStr] = useState('5');
  const [payoutTurnStr, setPayoutTurnStr] = useState('1');
  const [expectedPayoutDate, setExpectedPayoutDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');

  // Pay installment modal state
  const [payModal, setPayModal] = useState<{
    gamiya: Gamiya;
    installment: GamiyaInstallment;
  } | null>(null);
  const [payAccountId, setPayAccountId] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payTime, setPayTime] = useState(getNowTimeHHMM());
  const [payNotes, setPayNotes] = useState('');

  // Receive payout modal state
  const [payoutModal, setPayoutModal] = useState<Gamiya | null>(null);
  const [payoutAccountId, setPayoutAccountId] = useState('');
  const [payoutAmountStr, setPayoutAmountStr] = useState('');
  const [payoutDate, setPayoutDate] = useState(getTodayISO());
  const [payoutTime, setPayoutTime] = useState(getNowTimeHHMM());
  const [payoutNotes, setPayoutNotes] = useState('');

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<Gamiya | null>(null);

  const accountsMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );

  const summaryStats = useMemo(() => {
    const active = snapshot.gamiyat.filter((g) => g.status === 'active');
    let paidTotal = 0;
    let remainingTotal = 0;
    for (const g of active) {
      for (const inst of g.installments) {
        if (inst.paid) paidTotal += g.installmentAmount;
        else remainingTotal += g.installmentAmount;
      }
    }
    return {
      activeCount: active.length,
      paidTotal,
      remainingTotal,
    };
  }, [snapshot.gamiyat]);

  const filteredGamiyat = useMemo(() => {
    if (filterStatus === 'all') return snapshot.gamiyat;
    return snapshot.gamiyat.filter((g) => g.status === filterStatus);
  }, [snapshot.gamiyat, filterStatus]);

  const recalcExpectedDate = (
    sDate: string,
    freq: 'monthly' | 'weekly',
    pDay: string,
    turn: string
  ) => {
    const dayNum = Math.max(1, Math.min(31, Number(pDay) || 1));
    const turnNum = Math.max(1, Number(turn) || 1);
    setExpectedPayoutDate(computeGamiyaTurnDate(sDate, freq, dayNum, turnNum));
  };

  const openNewForm = () => {
    const today = getTodayISO();
    const todayDay = String(new Date().getDate());
    setEditingGam(null);
    setName('');
    setInstallmentStr('');
    setTotalMembersStr('10');
    setCustomPayoutEnabled(false);
    setCustomPayoutStr('');
    setFrequency('monthly');
    setStartDate(today);
    setPaymentDayStr(todayDay);
    setPayoutTurnStr('4');
    setExpectedPayoutDate(computeGamiyaTurnDate(today, 'monthly', Number(todayDay), 4));
    setNotes('');
    setFormOpen(true);
  };

  const openEditForm = (g: Gamiya) => {
    const autoPayout = g.installmentAmount * g.totalMembers;
    setEditingGam(g);
    setName(g.name);
    setInstallmentStr(piastresToEditableString(g.installmentAmount));
    setTotalMembersStr(String(g.totalMembers));
    setCustomPayoutEnabled(g.payoutAmount !== autoPayout);
    setCustomPayoutStr(piastresToEditableString(g.payoutAmount));
    setFrequency(g.frequency);
    setStartDate(g.startDate);
    setPaymentDayStr(String(g.paymentDayOfMonth));
    setPayoutTurnStr(String(g.payoutTurn));
    setExpectedPayoutDate(g.expectedPayoutDate);
    setNotes(g.notes || '');
    setFormOpen(true);
  };

  const computedInstallmentPiastres = parseEGPToPiastres(installmentStr);
  const computedMembersCount = Math.max(2, Math.min(120, Math.trunc(Number(totalMembersStr) || 0)));
  const computedAutoPayout = Math.max(0, computedInstallmentPiastres) * computedMembersCount;

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('error', 'اكتب اسم الجمعية الأول.');
      return;
    }
    const instAmt = parseEGPToPiastres(installmentStr);
    if (instAmt <= 0) {
      pushToast('error', 'اكتب قيمة قسط صح أكبر من صفر.');
      return;
    }
    const members = Math.trunc(Number(totalMembersStr) || 0);
    if (members < 2 || members > 120) {
      pushToast('error', 'عدد الأفراد / الشهور لازم يكون بين 2 و 120.');
      return;
    }
    const turn = Math.trunc(Number(payoutTurnStr) || 1);
    if (turn < 1 || turn > members) {
      pushToast('error', `دور القبض لازم يكون بين 1 و ${members}.`);
      return;
    }
    const payoutAmt = customPayoutEnabled
      ? parseEGPToPiastres(customPayoutStr)
      : instAmt * members;
    if (payoutAmt <= 0) {
      pushToast('error', 'إجمالي مبلغ القبض لازم يكون أكبر من صفر.');
      return;
    }

    const saved = await saveGamiya({
      id: editingGam?.id,
      name: name.trim(),
      installmentAmount: instAmt,
      totalMembers: members,
      payoutAmount: payoutAmt,
      frequency,
      startDate,
      paymentDayOfMonth: Math.max(1, Math.min(31, Math.trunc(Number(paymentDayStr) || 1))),
      payoutTurn: turn,
      expectedPayoutDate,
      notes: notes.trim() || undefined,
    });
    setExpandedId(saved.id);
    setFormOpen(false);
  };

  const openPayModal = (gamiya: Gamiya, installment: GamiyaInstallment) => {
    if (snapshot.accounts.length === 0) {
      pushToast('error', 'لازم تضيف حساب أو محفظة الأول عشان تدفع منها القسط.');
      if (onNavigateTab) onNavigateTab('accounts');
      return;
    }
    setPayModal({ gamiya, installment });
    setPayAccountId(snapshot.accounts[0].id);
    setPayDate(getTodayISO());
    setPayTime(getNowTimeHHMM());
    setPayNotes('');
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal || !payAccountId) return;
    const res = await payGamiyaInstallment(
      payModal.gamiya.id,
      payModal.installment.number,
      payAccountId,
      payDate,
      payTime,
      payNotes
    );
    if (!res.ok && res.error) {
      pushToast('error', res.error);
      return;
    }
    setPayModal(null);
  };

  const openPayoutModal = (gamiya: Gamiya) => {
    if (snapshot.accounts.length === 0) {
      pushToast('error', 'لازم يكون عندك حساب واحد على الأقل عشان تدخل فيه مبلغ القبض.');
      if (onNavigateTab) onNavigateTab('accounts');
      return;
    }
    setPayoutModal(gamiya);
    // Prefer a savings-purpose card if available, otherwise first account
    const preferredAcc =
      snapshot.accounts.find((a) => a.purpose === 'savings') || snapshot.accounts[0];
    setPayoutAccountId(preferredAcc.id);
    setPayoutAmountStr(piastresToEditableString(gamiya.payoutAmount));
    setPayoutDate(getTodayISO());
    setPayoutTime(getNowTimeHHMM());
    setPayoutNotes('');
  };

  const handlePayoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutModal || !payoutAccountId) return;
    const amt = parseEGPToPiastres(payoutAmountStr);
    if (amt <= 0) {
      pushToast('error', 'اكتب مبلغ القبض صح أكبر من صفر.');
      return;
    }
    const res = await receiveGamiyaPayout(
      payoutModal.id,
      payoutAccountId,
      payoutDate,
      payoutTime,
      amt,
      payoutNotes
    );
    if (!res.ok && res.error) {
      pushToast('error', res.error);
      return;
    }
    setPayoutModal(null);
  };

  const today = getTodayISO();

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header Summary Card */}
      <div className="rounded-2xl bg-surface border border-hairline p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-primary">إدارة الجمعيات المالية</h2>
            <p className="text-xs text-muted mt-0.5">
              تابع أقساطك ومواعيد القبض وحوّل الفلوس لحسابك أو كارتك من غير ما تلخبط مصاريفك ودخلك.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewForm}
            className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>ضِيف جمعية جديدة</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-subtle p-3.5">
            <span className="text-xs text-muted block">جمعيات شغالة دلوقتي</span>
            <span className="text-lg font-bold text-primary tabular-nums mt-0.5 block">
              {summaryStats.activeCount} جمعية
            </span>
          </div>
          <div className="rounded-xl bg-subtle p-3.5">
            <span className="text-xs text-muted block">إجمالي اللي اتدفع (في النشطة)</span>
            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 block">
              {fmt(summaryStats.paidTotal)}
            </span>
          </div>
          <div className="rounded-xl bg-subtle p-3.5">
            <span className="text-xs text-muted block">الأقساط اللي لسه باقية</span>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5 block">
              {fmt(summaryStats.remainingTotal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-subtle rounded-xl w-fit">
          {(
            [
              { id: 'active', label: 'الجمعيات الشغالة' },
              { id: 'completed', label: 'اللي خلصت' },
              { id: 'all', label: 'الكل' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap ${
                filterStatus === tab.id ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gamiyat List */}
      {filteredGamiyat.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title={filterStatus === 'completed' ? 'مفيش جمعيات خلصانة لسه' : 'مفيش جمعيات متسجلة لسه'}
          description="سجّل الجمعية اللي دخلتها، حدد قيمة القسط والدور وميعاد الدفع، وهنفكرك قبل كل قسط وقبل القبض."
          actionLabel="اعمل أول جمعية"
          onAction={openNewForm}
        />
      ) : (
        <div className="space-y-4">
          {filteredGamiyat.map((gam) => {
            const paidCount = gam.installments.filter((i) => i.paid).length;
            const remainingCount = gam.totalMembers - paidCount;
            const pct = safePercent(paidCount, gam.totalMembers);
            const nextUnpaid = gam.installments.find((i) => !i.paid);
            const isExpanded = expandedId === gam.id;
            const payoutAccName = gam.payoutAccountId
              ? accountsMap.get(gam.payoutAccountId)?.name || 'الحساب المختار'
              : '';

            return (
              <div
                key={gam.id}
                className="rounded-2xl bg-surface border border-hairline p-5 space-y-4"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-primary">{gam.name}</h3>
                      <span
                        className={`text-xs font-semibold ${
                          gam.status === 'completed'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-accent'
                        }`}
                      >
                        · {gam.status === 'completed' ? 'خلصانة' : 'شغالة'}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      {gam.frequency === 'monthly'
                        ? `كل شهر يوم ${gam.paymentDayOfMonth}`
                        : 'قسط أسبوعي'}{' '}
                      · البداية {formatDateArabic(gam.startDate)}
                      {gam.notes ? ` · ${gam.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(gam)}
                      aria-label="تعديل الجمعية"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-primary"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(gam)}
                      aria-label="حذف الجمعية"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-subtle p-3">
                    <span className="text-muted block">قيمة القسط</span>
                    <span className="text-sm font-bold text-primary tabular-nums mt-0.5 block">
                      {fmt(gam.installmentAmount)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-subtle p-3">
                    <span className="text-muted block">مبلغ القبض</span>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 block">
                      {fmt(gam.payoutAmount)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-subtle p-3">
                    <span className="text-muted block">دورك وميعاد القبض</span>
                    <span className="text-sm font-bold text-primary tabular-nums mt-0.5 block">
                      الدور {gam.payoutTurn} من {gam.totalMembers}
                    </span>
                    <span className="text-[11px] text-muted block mt-0.5">
                      {formatDateArabic(gam.expectedPayoutDate)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-subtle p-3">
                    <span className="text-muted block">الأقساط</span>
                    <span className="text-sm font-bold text-primary tabular-nums mt-0.5 block">
                      اتدفع {paidCount} · باقي {remainingCount}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted tabular-nums">
                    <span>نسبة الأقساط المدفوعة</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>

                {/* Payout Received Status Banner */}
                {gam.payoutReceived && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      تم استلام القبض ({fmt(gam.payoutAmount)}) يوم{' '}
                      {gam.payoutReceivedDate ? formatDateArabic(gam.payoutReceivedDate) : ''}{' '}
                      واتضاف في حساب «{payoutAccName}».
                    </span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {nextUnpaid && (
                    <button
                      type="button"
                      onClick={() => openPayModal(gam, nextUnpaid)}
                      className="min-h-[42px] px-4 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Banknote className="w-4 h-4" />
                      <span>ادفع القسط الجاي (#{nextUnpaid.number})</span>
                    </button>
                  )}

                  {!gam.payoutReceived && (
                    <button
                      type="button"
                      onClick={() => openPayoutModal(gam)}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تسجيل استلام القبض (قبضت الجمعية)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : gam.id)}
                    className="min-h-[42px] px-3.5 rounded-xl border border-hairline text-xs font-medium text-primary hover:bg-subtle flex items-center gap-1.5 whitespace-nowrap mr-auto"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>{isExpanded ? 'اخفي سجل الأقساط' : `سجل الأقساط (${gam.totalMembers})`}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Installments Timeline */}
                {isExpanded && (
                  <div className="pt-3 border-t border-hairline space-y-2">
                    <h4 className="text-xs font-bold text-secondary">جدول وسجل الأقساط</h4>
                    <div className="divide-y divide-hairline rounded-xl border border-hairline overflow-hidden">
                      {gam.installments.map((inst) => {
                        const isPayoutTurn = inst.number === gam.payoutTurn;
                        const isOverdue = !inst.paid && inst.dueDate < today;
                        const paidAccName = inst.accountId
                          ? accountsMap.get(inst.accountId)?.name || 'الحساب'
                          : '';

                        return (
                          <div
                            key={inst.number}
                            className={`px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                              inst.paid
                                ? 'bg-surface'
                                : isOverdue
                                  ? 'bg-rose-50/60 dark:bg-rose-950/15'
                                  : 'bg-surface'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-primary tabular-nums">
                                  القسط #{inst.number}
                                </span>
                                <span className="text-muted">· {formatDateArabic(inst.dueDate)}</span>
                                {isPayoutTurn && (
                                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    · ★ دور القبض بتاعك
                                  </span>
                                )}
                                {isOverdue && (
                                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                                    · متأخر
                                  </span>
                                )}
                              </div>
                              {inst.paid ? (
                                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    اتدفع يوم {inst.paidDate ? formatDateArabic(inst.paidDate) : ''}
                                    {inst.paidTime ? ` الساعة ${inst.paidTime}` : ''}
                                    {paidAccName ? ` · من ${paidAccName}` : ''}
                                  </span>
                                </p>
                              ) : (
                                <p className="text-[11px] text-muted flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  <span>مبلغ القسط: {fmt(gam.installmentAmount)}</span>
                                </p>
                              )}
                            </div>

                            {inst.paid ? (
                              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                مدفوع
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openPayModal(gam, inst)}
                                className="min-h-[38px] px-3 rounded-xl bg-accent-soft text-accent-soft text-xs font-semibold whitespace-nowrap"
                              >
                                ادفع القسط
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Gamiya Modal */}
      <ModalSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingGam ? 'تعديل بيانات الجمعية' : 'ضِيف جمعية جديدة'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveForm} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">اسم الجمعية</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: جمعية الشغل، جمعية العيلة، جمعية الجهاز"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                قيمة القسط في المرة (ج.م)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={installmentStr}
                onChange={(e) => setInstallmentStr(e.target.value)}
                placeholder="مثال: 2000"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm font-bold text-primary tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                عدد الأفراد / الأقساط الكلي
              </label>
              <input
                type="number"
                min={2}
                max={120}
                required
                value={totalMembersStr}
                onChange={(e) => setTotalMembersStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
          </div>

          {/* Payout Amount Auto/Custom */}
          <div className="rounded-xl bg-subtle p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-secondary">إجمالي مبلغ القبض المحسوب تلقائياً:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums text-sm">
                {fmt(computedAutoPayout)}
              </span>
            </div>
            <label className="flex items-center gap-2 text-xs text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={customPayoutEnabled}
                onChange={(e) => {
                  setCustomPayoutEnabled(e.target.checked);
                  if (e.target.checked && !customPayoutStr) {
                    setCustomPayoutStr(piastresToEditableString(computedAutoPayout));
                  }
                }}
              />
              <span>اكتب مبلغ قبض مخصص (مثلاً لو داخل نص فرد أو أسهم مختلفة)</span>
            </label>
            {customPayoutEnabled && (
              <input
                type="text"
                inputMode="decimal"
                required
                value={customPayoutStr}
                onChange={(e) => setCustomPayoutStr(e.target.value)}
                placeholder="إجمالي مبلغ القبض بالـ ج.م"
                className="w-full min-h-[42px] px-3 rounded-xl bg-surface border border-hairline text-sm font-bold text-primary tabular-nums"
              />
            )}
          </div>

          {/* Payment Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">مواعيد الدفع</label>
              <select
                value={frequency}
                onChange={(e) => {
                  const freq = e.target.value as 'monthly' | 'weekly';
                  setFrequency(freq);
                  recalcExpectedDate(startDate, freq, paymentDayStr, payoutTurnStr);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="monthly">شهري</option>
                <option value="weekly">أسبوعي</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">تاريخ البداية</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  recalcExpectedDate(e.target.value, frequency, paymentDayStr, payoutTurnStr);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>

            {frequency === 'monthly' && (
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  يوم الدفع في الشهر
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  required
                  value={paymentDayStr}
                  onChange={(e) => {
                    setPaymentDayStr(e.target.value);
                    recalcExpectedDate(startDate, frequency, e.target.value, payoutTurnStr);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
                />
              </div>
            )}
          </div>

          {/* Payout Turn & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                ترتيب دورك في القبض (من 1 لـ {computedMembersCount})
              </label>
              <input
                type="number"
                min={1}
                max={computedMembersCount}
                required
                value={payoutTurnStr}
                onChange={(e) => {
                  setPayoutTurnStr(e.target.value);
                  recalcExpectedDate(startDate, frequency, paymentDayStr, e.target.value);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                تاريخ القبض المتوقع
              </label>
              <input
                type="date"
                required
                value={expectedPayoutDate}
                onChange={(e) => setExpectedPayoutDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              ملاحظات (زي اسم مدير الجمعية)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: مدير الجمعية أستاذ محمد"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            {editingGam ? 'حفظ التعديلات' : 'احفظ الجمعية'}
          </button>
        </form>
      </ModalSheet>

      {/* Pay Installment Modal */}
      <ModalSheet
        open={!!payModal}
        onClose={() => setPayModal(null)}
        title={payModal ? `دفع القسط #${payModal.installment.number} — ${payModal.gamiya.name}` : ''}
        maxWidth="max-w-md"
      >
        {payModal && (
          <form onSubmit={(e) => void handlePaySubmit(e)} className="space-y-4">
            <div className="rounded-xl bg-subtle p-3.5 flex items-center justify-between text-xs">
              <span className="text-secondary">قيمة القسط اللي هيتخصم:</span>
              <span className="text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {fmt(payModal.gamiya.installmentAmount)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                دفعت القسط من أنهي حساب / كارت / محفظة؟
              </label>
              <select
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {snapshot.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatAccountOptionLabel(a)} ({fmt(accountBalances[a.id] ?? 0)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">تاريخ الدفع</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">الوقت</label>
                <input
                  type="time"
                  value={payTime}
                  onChange={(e) => setPayTime(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات (اختياري)</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="مثال: تحويل إنستاباي لمدير الجمعية"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-accent text-white text-sm font-semibold"
            >
              تأكيد دفع القسط
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Receive Payout Modal ("قبضت الجمعية") */}
      <ModalSheet
        open={!!payoutModal}
        onClose={() => setPayoutModal(null)}
        title={payoutModal ? `تسجيل استلام القبض — ${payoutModal.name}` : ''}
        maxWidth="max-w-md"
      >
        {payoutModal && (
          <form onSubmit={(e) => void handlePayoutSubmit(e)} className="space-y-4">
            <p className="text-xs text-muted bg-subtle p-3 rounded-xl leading-relaxed">
              مبروك! لما تسجل استلام القبض، المبلغ هيتضاف لرصيد الحساب أو الفيزا اللي تختارها من غير ما يبوظ إحصائيات الدخل والمصاريف الشهرية.
            </p>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                اختار الفلوس دخلت فين (كاش / فيزا / حساب / محفظة)
              </label>
              <select
                value={payoutAccountId}
                onChange={(e) => setPayoutAccountId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {snapshot.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatAccountOptionLabel(a)} ({fmt(accountBalances[a.id] ?? 0)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                مبلغ القبض المستلم (ج.م)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={payoutAmountStr}
                onChange={(e) => setPayoutAmountStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">تاريخ القبض</label>
                <input
                  type="date"
                  required
                  value={payoutDate}
                  onChange={(e) => setPayoutDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">الوقت</label>
                <input
                  type="time"
                  value={payoutTime}
                  onChange={(e) => setPayoutTime(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات (اختياري)</label>
              <input
                type="text"
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
                placeholder="مثال: اتقبضت كاش واتعملت إيداع في فيزا الادخار"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              تأكيد استلام القبض
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Delete Gamiya Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="تأكيد مسح الجمعية"
        message={
          deleteTarget
            ? `متأكد إنك عايز تمسح جمعية "${deleteTarget.name}"؟ كل أقساطها وعمليات قبضها اللي اتسجلت في الدفتر هتتمسح والأرصدة هتتعدل.`
            : ''
        }
        danger
        confirmLabel="امسح الجمعية"
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteGamiya(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
