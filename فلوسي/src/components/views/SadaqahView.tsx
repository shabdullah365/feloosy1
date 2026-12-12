import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Edit2,
  HandHeart,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { computeSadaqahStats } from '../../db/ledger';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type { SadaqahEntity } from '../../types/finance';
import { parseEGPToPiastres, piastresToInputValue } from '../../utils/currency';
import { formatDateArabic } from '../../utils/date';
import { getTodayISO } from '../../utils/date';
import { IconPicker } from '../common/IconPicker';
import { AppIcon } from '../common/Icons';
import { ModalSheet } from '../common/ModalSheet';

export const SadaqahView: React.FC = () => {
  const {
    snapshot,
    accountBalances,
    fmt,
    updatePreferences,
    saveSadaqahEntity,
    deleteSadaqahEntity,
    logSadaqahDonation,
    deleteTransaction,
    pushToast,
  } = useFinanceStore();
  const { language, t, bi } = useI18n();
  const isEn = language === 'en';

  const enabled = Boolean(snapshot.preferences.sadaqahEnabled);
  const activeAccounts = useMemo(
    () => snapshot.accounts.filter((a) => !a.isArchived),
    [snapshot.accounts]
  );

  const stats = useMemo(
    () => computeSadaqahStats(snapshot.transactions, snapshot.sadaqahEntities),
    [snapshot.transactions, snapshot.sadaqahEntities]
  );

  // Donate Modal State
  const [donateTarget, setDonateTarget] = useState<SadaqahEntity | null>(null);
  const [donateAmount, setDonateAmount] = useState('50');
  const [donateAccountId, setDonateAccountId] = useState(activeAccounts[0]?.id || '');
  const [donateDate, setDonateDate] = useState(getTodayISO());
  const [donateNotes, setDonateNotes] = useState('');

  // Add/Edit Charity Entity Modal
  const [entityModalOpen, setEntityModalOpen] = useState(false);
  const [editingEntity, setEditingEntity] = useState<SadaqahEntity | null>(null);
  const [entName, setEntName] = useState('');
  const [entNameEn, setEntNameEn] = useState('');
  const [entAmount, setEntAmount] = useState('50');
  const [entIcon, setEntIcon] = useState('hand-heart');
  const [entColor, setEntColor] = useState('#b45309');

  const openDonate = (entity: SadaqahEntity) => {
    if (activeAccounts.length === 0) {
      pushToast(
        'error',
        isEn ? 'Please add an account first.' : 'لازم تضيف حساب أو محفظة الأول عشان نخصم منها.'
      );
      return;
    }
    setDonateTarget(entity);
    setDonateAmount(entity.defaultAmount ? piastresToInputValue(entity.defaultAmount) : '50');
    setDonateAccountId(activeAccounts[0]?.id || '');
    setDonateDate(getTodayISO());
    setDonateNotes('');
  };

  const handleConfirmDonate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donateTarget) return;
    const piastres = parseEGPToPiastres(donateAmount);
    if (piastres === null || piastres <= 0) {
      pushToast('error', isEn ? 'Enter a valid amount.' : 'اكتب مبلغ صدقة صحيح.');
      return;
    }
    const entityDisplay = isEn ? donateTarget.nameEn || donateTarget.name : donateTarget.name;
    await logSadaqahDonation({
      entityId: donateTarget.id,
      entityName: entityDisplay,
      amount: piastres,
      accountId: donateAccountId,
      date: donateDate,
      notes: donateNotes || entityDisplay,
    });
    setDonateTarget(null);
  };

  const openEntityModal = (entity?: SadaqahEntity) => {
    if (entity) {
      setEditingEntity(entity);
      setEntName(entity.name);
      setEntNameEn(entity.nameEn || '');
      setEntAmount(entity.defaultAmount ? piastresToInputValue(entity.defaultAmount) : '50');
      setEntIcon(entity.icon || 'hand-heart');
      setEntColor(entity.color || '#b45309');
    } else {
      setEditingEntity(null);
      setEntName('');
      setEntNameEn('');
      setEntAmount('50');
      setEntIcon('hand-heart');
      setEntColor('#b45309');
    }
    setEntityModalOpen(true);
  };

  const handleSaveEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entName.trim()) return;
    const parsedAmt = parseEGPToPiastres(entAmount);
    await saveSadaqahEntity({
      id: editingEntity?.id,
      name: entName.trim(),
      nameEn: entNameEn.trim() || undefined,
      defaultAmount: parsedAmt && parsedAmt > 0 ? parsedAmt : undefined,
      icon: entIcon,
      color: entColor,
      isPreset: editingEntity?.isPreset,
    });
    setEntityModalOpen(false);
  };

  if (!enabled) {
    return (
      <div className="space-y-4">
        <div className="rounded-3xl tint-sadaqah p-6 shadow-sm space-y-4 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-md">
            <HandHeart className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-primary">{t('sadaqahOptInTitle')}</h2>
            <p className="text-xs sm:text-sm text-secondary leading-relaxed">
              {t('sadaqahOptInDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void updatePreferences({ sadaqahEnabled: true })}
            className="min-h-[46px] px-6 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t('sadaqahActivateBtn')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Golden/Emerald Summary Card */}
      <section className="rounded-3xl tint-sadaqah p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <HandHeart className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-primary">
                {t('sadaqahHeroTitle')}
              </h2>
              <p className="text-xs text-secondary">{t('sadaqahSubBadge')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void updatePreferences({ sadaqahEnabled: false })}
            className="min-h-[34px] px-2.5 rounded-xl bg-surface/70 border border-hairline text-[11px] font-semibold text-secondary hover:text-primary shrink-0"
          >
            {t('sadaqahDisableBtn')}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-surface/80 border border-hairline p-3">
            <p className="text-[11px] text-secondary">{t('sadaqahTotalGiven')}</p>
            <p className="text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
              {fmt(stats.totalGiven)}
            </p>
          </div>
          <div className="rounded-2xl bg-surface/80 border border-hairline p-3">
            <p className="text-[11px] text-secondary">{t('sadaqahIncomeShare')}</p>
            <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
              {stats.percentOfIncome}%
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-surface/80 border border-hairline p-3">
            <p className="text-[11px] text-secondary">
              {isEn ? 'Contributions Logged' : 'عدد مرات العطاء'}
            </p>
            <p className="text-lg font-bold text-primary tabular-nums mt-0.5">
              {stats.donationsCount}
            </p>
          </div>
        </div>
      </section>

      {/* Gentle Reminder (>30 days) */}
      {stats.inactiveReminders.length > 0 && (
        <section className="rounded-2xl bg-surface border border-amber-400/50 p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-primary">{t('sadaqahMonthlyReminderTitle')}</h3>
            <p className="text-xs text-secondary leading-relaxed">
              {bi(
                `عدى أكتر من 30 يوم من آخر تبرع لـ: ${stats.inactiveReminders
                  .slice(0, 2)
                  .map((r) => r.name)
                  .join('، ')}. ربنا يفتحلك أبواب الخير.`,
                `مضى أكثر من 30 يوماً منذ آخر صدقة مسجلة لـ: ${stats.inactiveReminders
                  .slice(0, 2)
                  .map((r) => r.name)
                  .join('، ')}.`,
                `It's been over 30 days since your last gift to ${stats.inactiveReminders
                  .slice(0, 2)
                  .map((r) => r.nameEn || r.name)
                  .join(', ')}.`,
                `More than 30 days have passed since your last logged contribution to ${stats.inactiveReminders
                  .slice(0, 2)
                  .map((r) => r.nameEn || r.name)
                  .join(', ')}.`
              )}
            </p>
          </div>
        </section>
      )}

      {/* Trusted Charities & Custom Recipients */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-primary">
            {bi(
              'جهات الخير والمستحقين',
              'الجهات الخيرية والمستحقون',
              'Charities & Recipients',
              'Charitable Entities & Recipients'
            )}
          </h3>
          <button
            type="button"
            onClick={() => openEntityModal()}
            className="min-h-[38px] px-3 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            <span>{t('sadaqahAddEntity')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {snapshot.sadaqahEntities.map((entity) => {
            const entStat = stats.perEntityStats.find((s) => s.entityId === entity.id);
            const displayName = isEn ? entity.nameEn || entity.name : entity.name;
            return (
              <div
                key={entity.id}
                className="rounded-2xl bg-surface border border-hairline p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs"
                      style={{ backgroundColor: entity.color || '#b45309' }}
                    >
                      <AppIcon name={entity.icon} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-primary truncate">{displayName}</h4>
                      <p className="text-xs text-secondary tabular-nums">
                        {entStat && entStat.total > 0
                          ? isEn
                            ? `Total: ${fmt(entStat.total)} (${entStat.count}×)`
                            : `الإجمالي: ${fmt(entStat.total)} (${entStat.count} مرة)`
                          : entity.defaultAmount
                            ? isEn
                              ? `Suggested: ${fmt(entity.defaultAmount)}`
                              : `مبلغ مقترح: ${fmt(entity.defaultAmount)}`
                            : isEn
                              ? 'Ready for giving'
                              : 'جاهزة للتسجيل'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEntityModal(entity)}
                      aria-label={t('edit')}
                      className="w-8 h-8 rounded-lg bg-subtle text-secondary hover:text-primary flex items-center justify-center"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {!entity.isPreset && (
                      <button
                        type="button"
                        onClick={() => void deleteSadaqahEntity(entity.id)}
                        aria-label={t('delete')}
                        className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openDonate(entity)}
                  className="w-full min-h-[42px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <HandHeart className="w-4 h-4" />
                  <span>{t('sadaqahDonateNow')}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Donations History */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-bold text-primary">
          {bi(
            'سجل الصدقات الأخير',
            'سجل الصدقات والمساهمات',
            'Recent Contributions',
            'Charitable Contribution Ledger'
          )}
        </h3>
        {stats.recentDonations.length === 0 ? (
          <div className="rounded-2xl bg-surface border border-hairline p-6 text-center text-xs text-muted">
            {bi(
              'لسه مفيش صدقات متسجلة — ابدأ بأبسط مبلغ والبركة هتملا يومك.',
              'لا توجد صدقات مسجلة بعد.',
              'No contributions logged yet — even a small act counts.',
              'No charitable contributions recorded.'
            )}
          </div>
        ) : (
          <div className="divide-y divide-hairline rounded-2xl bg-surface border border-hairline">
            {stats.recentDonations.slice(0, 20).map((tx) => {
              const acc = snapshot.accounts.find((a) => a.id === tx.accountId);
              return (
                <div key={tx.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-primary truncate">
                      {tx.notes || tx.person || t('titleSadaqah')}
                    </p>
                    <p className="text-xs text-muted truncate">
                      {acc?.name || t('account')} · {formatDateArabic(tx.date, language)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {fmt(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteTransaction(tx.id)}
                      aria-label={t('delete')}
                      className="w-8 h-8 rounded-lg text-muted hover:text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Donate Confirmation Modal */}
      <ModalSheet
        open={Boolean(donateTarget)}
        onClose={() => setDonateTarget(null)}
        title={
          donateTarget
            ? `${t('sadaqahDonateNow')}: ${
                isEn ? donateTarget.nameEn || donateTarget.name : donateTarget.name
              }`
            : ''
        }
      >
        <form onSubmit={(e) => void handleConfirmDonate(e)} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-secondary block mb-1">
              {t('amount')}
            </label>
            <input
              type="number"
              step="0.01"
              value={donateAmount}
              onChange={(e) => setDonateAmount(e.target.value)}
              required
              autoFocus
              className="w-full min-h-[46px] px-3 rounded-xl bg-subtle border border-hairline text-base font-bold text-primary tabular-nums"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-secondary block mb-1">
              {t('account')}
            </label>
            <select
              value={donateAccountId}
              onChange={(e) => setDonateAccountId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            >
              {activeAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({fmt(accountBalances[acc.id] ?? acc.openingBalance)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-secondary block mb-1">
                {t('date')}
              </label>
              <input
                type="date"
                value={donateDate}
                onChange={(e) => setDonateDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-secondary block mb-1">
                {t('notes')}
              </label>
              <input
                type="text"
                value={donateNotes}
                onChange={(e) => setDonateNotes(e.target.value)}
                placeholder={isEn ? 'Optional note...' : 'ملاحظة اختيارية...'}
                className="w-full min-h-[42px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold"
          >
            {t('sadaqahDonateNow')}
          </button>
        </form>
      </ModalSheet>

      {/* Add / Edit Charity Modal */}
      <ModalSheet
        open={entityModalOpen}
        onClose={() => setEntityModalOpen(false)}
        title={editingEntity ? t('edit') : t('sadaqahAddEntity')}
      >
        <form onSubmit={(e) => void handleSaveEntity(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-secondary block mb-1">
                {isEn ? 'Name (Arabic)' : 'اسم الجهة / المستحق'}
              </label>
              <input
                type="text"
                value={entName}
                onChange={(e) => setEntName(e.target.value)}
                required
                placeholder={isEn ? 'e.g. Local Food Drive' : 'مثلاً: كفالة أسرة / جامع الحي'}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-secondary block mb-1">
                {isEn ? 'Default Amount' : 'مبلغ مقترح (ج.م)'}
              </label>
              <input
                type="number"
                step="0.01"
                value={entAmount}
                onChange={(e) => setEntAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-secondary block mb-1">
              {isEn ? 'English Display Name (Optional)' : 'الاسم بالإنجليزية (اختياري)'}
            </label>
            <input
              type="text"
              value={entNameEn}
              onChange={(e) => setEntNameEn(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            />
          </div>

          <IconPicker
            compact
            selectedIcon={entIcon}
            selectedColor={entColor}
            onSelectIcon={setEntIcon}
            onSelectColor={setEntColor}
          />

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded-xl bg-accent text-white text-sm font-bold"
            >
              {t('save')}
            </button>
            <button
              type="button"
              onClick={() => setEntityModalOpen(false)}
              className="min-h-[44px] px-4 rounded-xl bg-subtle text-sm font-semibold text-secondary"
            >
              {t('cancel')}
            </button>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
};
