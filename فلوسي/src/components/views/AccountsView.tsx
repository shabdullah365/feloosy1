import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Edit2,
  History,
  Plus,
  Scale,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type {
  Account,
  AccountIssuerCategory,
  AccountPurpose,
  AccountVisualGroup,
  CardNetworkType,
  CardPatternStyle,
  SubView,
  Transaction,
} from '../../types/finance';
import {
  ACCOUNT_PURPOSE_LABELS,
  BANK_ISSUER_PRESETS,
  CARD_GRADIENT_PRESETS,
  CARD_NETWORK_LABELS,
  CARD_PATTERN_OPTIONS,
  EWALLET_PRESETS,
  formatAccountOptionLabel,
  inferVisualGroup,
  mapVisualGroupToAccountType,
  TELECOM_WALLET_PRESETS,
  VISUAL_GROUP_META,
} from '../../utils/accountVisuals';
import { parseEGPToPiastres, piastresToEditableString } from '../../utils/currency';
import { formatDateArabic, getNowTimeHHMM, getTodayISO } from '../../utils/date';
import { getTransactionKindLabelArabic } from '../../utils/exportImport';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { IconPicker } from '../common/IconPicker';
import { ModalSheet } from '../common/ModalSheet';
import { VirtualCardPreview } from '../common/VirtualCardPreview';

interface AccountsViewProps {
  onNavigateSubView: (view: SubView) => void;
  onEditTransaction: (tx: Transaction) => void;
}

const GROUP_SELECTOR_OPTIONS: Array<{
  id: AccountVisualGroup;
  label: string;
  defaultIcon: string;
  defaultIssuerCat: AccountIssuerCategory;
}> = [
  { id: 'cash', label: 'كاش (فلوس في إيدك)', defaultIcon: 'wallet', defaultIssuerCat: 'cash' },
  {
    id: 'bank_post',
    label: 'حساب بنكي أو البريد المصري',
    defaultIcon: 'landmark',
    defaultIssuerCat: 'bank',
  },
  {
    id: 'cards',
    label: 'فيزا / كارت بنكي',
    defaultIcon: 'credit-card',
    defaultIssuerCat: 'bank',
  },
  {
    id: 'wallets',
    label: 'محفظة تليفون أو محفظة إلكترونية',
    defaultIcon: 'smartphone',
    defaultIssuerCat: 'telecom_wallet',
  },
];

const ISSUER_CATEGORY_OPTIONS: Array<{ id: AccountIssuerCategory; label: string }> = [
  { id: 'cash', label: 'كاش في الإيد' },
  { id: 'bank', label: 'بنك' },
  { id: 'egypt_post', label: 'البريد المصري' },
  { id: 'telecom_wallet', label: 'محفظة خط تليفون' },
  { id: 'ewallet', label: 'محفظة إلكترونية (إنستاباي / بايبال...)' },
];

export const AccountsView: React.FC<AccountsViewProps> = ({
  onNavigateSubView,
  onEditTransaction,
}) => {
  const {
    snapshot,
    accountBalances,
    totalAccountsBalance,
    saveAccount,
    deleteAccount,
    saveTransaction,
    pushToast,
    fmt,
    amountsHidden,
    isAuthConfigured,
    requestAuth,
  } = useFinanceStore();

  const [unlockedAccountIds, setUnlockedAccountIds] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAcc, setEditingAcc] = useState<Account | null>(null);

  // Customization form state
  const [name, setName] = useState('');
  const [visualGroup, setVisualGroup] = useState<AccountVisualGroup>('cards');
  const [purpose, setPurpose] = useState<AccountPurpose>('daily');
  const [issuerCategory, setIssuerCategory] = useState<AccountIssuerCategory>('bank');
  const [issuerName, setIssuerName] = useState('البنك الأهلي المصري');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [cardNetwork, setCardNetwork] = useState<CardNetworkType>('visa');
  const [last4Digits, setLast4Digits] = useState('');
  const [openingBalanceStr, setOpeningBalanceStr] = useState('0');
  const [cardGradientId, setCardGradientId] = useState('royal_blue');
  const [cardCustomColor, setCardCustomColor] = useState('#0f766e');
  const [cardPattern, setCardPattern] = useState<CardPatternStyle>('waves');
  const [icon, setIcon] = useState('credit-card');
  const [notes, setNotes] = useState('');

  // Transfer modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [fromAccId, setFromAccId] = useState('');
  const [toAccId, setToAccId] = useState('');
  const [transferAmountStr, setTransferAmountStr] = useState('');
  const [transferDate, setTransferDate] = useState(getTodayISO());
  const [transferNotes, setTransferNotes] = useState('');

  // Account history drawer & delete dialog
  const [historyAcc, setHistoryAcc] = useState<Account | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  const openNewAccount = (presetGroup?: AccountVisualGroup) => {
    const grp = presetGroup || 'cards';
    const meta = GROUP_SELECTOR_OPTIONS.find((g) => g.id === grp) || GROUP_SELECTOR_OPTIONS[2];
    setEditingAcc(null);
    setName('');
    setVisualGroup(grp);
    setPurpose('daily');
    setIssuerCategory(meta.defaultIssuerCat);
    setIssuerName(
      grp === 'cash'
        ? 'كاش في الإيد'
        : grp === 'wallets'
          ? 'فودافون كاش'
          : 'البنك الأهلي المصري'
    );
    setPhoneNumber('');
    setCardNetwork(grp === 'cards' ? 'visa' : grp === 'bank_post' ? 'debit' : 'none');
    setLast4Digits('');
    setOpeningBalanceStr('0');
    setCardGradientId(
      grp === 'cash'
        ? 'emerald'
        : grp === 'wallets'
          ? 'crimson'
          : grp === 'bank_post'
            ? 'royal_blue'
            : 'gold'
    );
    setCardCustomColor('#0f766e');
    setCardPattern(grp === 'cash' ? 'matte' : 'waves');
    setIcon(meta.defaultIcon);
    setNotes('');
    setFormOpen(true);
  };

  const openEditAccount = (acc: Account) => {
    const grp = inferVisualGroup(acc);
    setEditingAcc(acc);
    setName(acc.name);
    setVisualGroup(grp);
    setPurpose(acc.purpose || 'daily');
    setIssuerCategory(
      acc.issuerCategory ||
        (grp === 'cash' ? 'cash' : grp === 'wallets' ? 'ewallet' : 'bank')
    );
    setIssuerName(acc.issuerName || '');
    setPhoneNumber(acc.phoneNumber || '');
    setCardNetwork(acc.cardNetwork || 'none');
    setLast4Digits(acc.last4Digits || '');
    setOpeningBalanceStr(piastresToEditableString(acc.openingBalance));
    setCardGradientId(acc.cardGradientId || 'royal_blue');
    setCardCustomColor(acc.cardCustomColor || acc.color || '#0f766e');
    setCardPattern(acc.cardPattern || 'waves');
    setIcon(acc.icon);
    setNotes(acc.notes || '');
    setFormOpen(true);
  };

  const handleGroupChange = (nextGrp: AccountVisualGroup) => {
    setVisualGroup(nextGrp);
    const meta = GROUP_SELECTOR_OPTIONS.find((g) => g.id === nextGrp);
    if (meta && !editingAcc) {
      setIcon(meta.defaultIcon);
      setIssuerCategory(meta.defaultIssuerCat);
      if (nextGrp === 'cash') {
        setIssuerName('كاش في الإيد');
        setCardNetwork('none');
      } else if (nextGrp === 'wallets') {
        setIssuerName('فودافون كاش');
        setCardNetwork('none');
      } else if (nextGrp === 'bank_post') {
        setIssuerName('البنك الأهلي المصري');
        setCardNetwork('debit');
      } else {
        setIssuerName('البنك الأهلي المصري');
        setCardNetwork('visa');
      }
    }
  };

  const handleIssuerCategoryChange = (nextCat: AccountIssuerCategory) => {
    setIssuerCategory(nextCat);
    if (nextCat === 'egypt_post') {
      setIssuerName('البريد المصري');
    } else if (nextCat === 'cash') {
      setIssuerName('كاش في الإيد');
    } else if (nextCat === 'telecom_wallet' && !TELECOM_WALLET_PRESETS.includes(issuerName)) {
      setIssuerName(TELECOM_WALLET_PRESETS[0]);
    } else if (nextCat === 'ewallet' && !EWALLET_PRESETS.includes(issuerName)) {
      setIssuerName(EWALLET_PRESETS[0]);
    } else if (nextCat === 'bank' && !BANK_ISSUER_PRESETS.includes(issuerName)) {
      setIssuerName(BANK_ISSUER_PRESETS[0]);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('error', 'اكتب اسم الكارت أو المحفظة الأول.');
      return;
    }
    const cleanDigits = last4Digits.replace(/\D/g, '').slice(0, 4);
    if (last4Digits && cleanDigits.length !== 4) {
      pushToast('error', 'لو هتكتب آخر 4 أرقام، اكتب 4 أرقام صح أو سيبها فاضية.');
      return;
    }

    const openingBalance = parseEGPToPiastres(openingBalanceStr);
    const preset = CARD_GRADIENT_PRESETS.find((p) => p.id === cardGradientId);
    const resolvedColor =
      cardGradientId === 'custom' ? cardCustomColor : preset?.primaryColor || '#0f766e';

    const payload = {
      id: editingAcc?.id,
      name: name.trim(),
      type: mapVisualGroupToAccountType(visualGroup),
      visualGroup,
      purpose,
      issuerCategory,
      issuerName: issuerName.trim() || undefined,
      phoneNumber: phoneNumber.trim() || undefined,
      cardNetwork,
      last4Digits: cleanDigits || undefined,
      cardGradientId,
      cardCustomColor: cardGradientId === 'custom' ? cardCustomColor : undefined,
      cardPattern,
      openingBalance,
      color: resolvedColor,
      icon,
      notes: notes.trim() || undefined,
    };

    const isBalanceEdited = Boolean(editingAcc && openingBalance !== editingAcc.openingBalance);
    const needEditAuth =
      isBalanceEdited &&
      isAuthConfigured &&
      snapshot.preferences.protectedActions?.editBalances !== false;

    if (needEditAuth) {
      requestAuth(`تأكيد الهوية لتعديل رصيد البداية لحساب "${name.trim()}"`, async () => {
        await saveAccount(payload);
        setFormOpen(false);
      });
      return;
    }

    await saveAccount(payload);
    setFormOpen(false);
  };

  const openTransferModal = () => {
    if (snapshot.accounts.length < 2) {
      pushToast('error', 'لازم يكون عندك حسابين على الأقل عشان تحول بينهم.');
      return;
    }
    setFromAccId(snapshot.accounts[0].id);
    setToAccId(snapshot.accounts[1].id);
    setTransferAmountStr('');
    setTransferDate(getTodayISO());
    setTransferNotes('');
    setTransferOpen(true);
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseEGPToPiastres(transferAmountStr);
    if (amt <= 0) {
      pushToast('error', 'اكتب مبلغ صح للتحويل.');
      return;
    }
    if (!fromAccId || !toAccId || fromAccId === toAccId) {
      pushToast('error', 'اختار حسابين مختلفين عشان تحول بينهم.');
      return;
    }
    await saveTransaction({
      kind: 'transfer',
      amount: amt,
      accountId: fromAccId,
      toAccountId: toAccId,
      date: transferDate,
      time: getNowTimeHHMM(),
      notes: transferNotes.trim() || 'تحويل داخلي بين الحسابات',
    });
    setTransferOpen(false);
  };

  const groupedAccounts = useMemo(() => {
    return VISUAL_GROUP_META.map((grp) => {
      const items = snapshot.accounts.filter(
        (acc) => !acc.isArchived && inferVisualGroup(acc) === grp.id
      );
      const subtotal = items.reduce(
        (sum, acc) => sum + (accountBalances[acc.id] ?? acc.openingBalance),
        0
      );
      return { ...grp, items, subtotal };
    });
  }, [snapshot.accounts, accountBalances]);

  const accountHistoryTx = useMemo(() => {
    if (!historyAcc) return [];
    return snapshot.transactions.filter(
      (t) => t.accountId === historyAcc.id || t.toAccountId === historyAcc.id
    );
  }, [historyAcc, snapshot.transactions]);

  const previewPreset = CARD_GRADIENT_PRESETS.find((p) => p.id === cardGradientId);
  const previewOpening = parseEGPToPiastres(openingBalanceStr);
  const previewBalance = editingAcc
    ? (accountBalances[editingAcc.id] ?? editingAcc.openingBalance) -
      editingAcc.openingBalance +
      previewOpening
    : previewOpening;

  const issuerSuggestions =
    issuerCategory === 'bank'
      ? BANK_ISSUER_PRESETS
      : issuerCategory === 'telecom_wallet'
        ? TELECOM_WALLET_PRESETS
        : issuerCategory === 'ewallet'
          ? EWALLET_PRESETS
          : [];

  return (
    <div className="space-y-6">
      {/* Top Summary & Actions */}
      <div className="rounded-2xl bg-surface border border-hairline p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 card-elevated">
        <div>
          <p className="text-xs font-medium text-muted">إجمالي فلوسك في كل الكروت والمحافظ</p>
          <p className="text-2xl font-bold text-primary tabular-nums mt-1">
            {fmt(totalAccountsBalance)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openTransferModal}
            className="min-h-[44px] px-4 rounded-xl border border-hairline text-sm font-medium text-primary hover:bg-subtle flex items-center gap-2 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>تحويل بين حساباتك</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSubView('reconciliation')}
            className="min-h-[44px] px-4 rounded-xl border border-hairline text-sm font-medium text-primary hover:bg-subtle flex items-center gap-2 whitespace-nowrap"
          >
            <Scale className="w-4 h-4" />
            <span>تسوية الرصيد</span>
          </button>
          <button
            type="button"
            onClick={() => openNewAccount('cards')}
            className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>ضِيف كارت / محفظة</span>
          </button>
        </div>
      </div>

      {/* Grouped Visual Wallet Sections */}
      {snapshot.accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="w-6 h-6" />}
          title="مفيش كروت أو محافظ متسجلة لسه"
          description="ضِيف محفظتك الكاش، حساب البنك أو البريد المصري، كروت الفيزا، ومحافظ الموبايل بتصميمك المفضل."
          actionLabel="ضِيف أول كارت أو حساب"
          onAction={() => openNewAccount('cards')}
        />
      ) : (
        <div className="space-y-7">
          {groupedAccounts.map((section) => {
            if (section.items.length === 0) return null;
            return (
              <section key={section.id} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                  <div>
                    <h2 className="text-base font-bold text-primary">{section.title}</h2>
                    <p className="text-xs text-muted">
                      {section.subtitle} · {section.items.length} حساب
                    </p>
                  </div>
                  <div className="text-left">
                    <span className="text-xs text-muted ml-1.5">إجمالي القسم:</span>
                    <span className="text-sm font-bold text-primary tabular-nums">
                      {fmt(section.subtotal)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {section.items.map((acc) => {
                    const currentBal = accountBalances[acc.id] ?? acc.openingBalance;
                    const txCount = snapshot.transactions.filter(
                      (t) => t.accountId === acc.id || t.toAccountId === acc.id
                    ).length;
                    const isLocked = Boolean(
                      isAuthConfigured &&
                        snapshot.preferences.lockedAccountIds?.includes(acc.id) &&
                        !unlockedAccountIds.includes(acc.id)
                    );

                    const runWithAccountUnlock = (fn: () => void) => {
                      if (!isLocked) {
                        fn();
                        return;
                      }
                      requestAuth(`تأكيد الهوية لفتح حساب "${acc.name}"`, () => {
                        setUnlockedAccountIds((prev) => [...prev, acc.id]);
                        fn();
                      });
                    };

                    return (
                      <div
                        key={acc.id}
                        className="rounded-2xl bg-surface border border-hairline p-3 space-y-2.5 card-elevated"
                      >
                        <div
                          onClick={isLocked ? () => runWithAccountUnlock(() => {}) : undefined}
                          className={isLocked ? 'cursor-pointer' : undefined}
                        >
                          <VirtualCardPreview
                            account={acc}
                            balance={currentBal}
                            masked={amountsHidden}
                            locked={isLocked}
                          />
                        </div>

                        <div className="px-1 flex items-center justify-between gap-2 text-xs">
                          <span className="text-muted truncate tabular-nums">
                            {isLocked
                              ? `${txCount} عملية · محمي بقفل`
                              : `${txCount} عملية · بداية: ${fmt(acc.openingBalance)}`}
                          </span>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => runWithAccountUnlock(() => setHistoryAcc(acc))}
                              className="min-h-[40px] px-2.5 rounded-xl bg-subtle text-xs font-medium text-primary hover:opacity-90 flex items-center gap-1 whitespace-nowrap"
                            >
                              <History className="w-3.5 h-3.5" />
                              <span>السجل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => runWithAccountUnlock(() => openEditAccount(acc))}
                              aria-label="تعديل الكارت أو الحساب"
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-primary"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => runWithAccountUnlock(() => setDeleteTarget(acc))}
                              aria-label="حذف الكارت أو الحساب"
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Add/Edit Visual Card & Wallet Modal */}
      <ModalSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingAcc ? 'تعديل الكارت / الحساب' : 'ضِيف كارت أو محفظة جديدة'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          {/* Live Interactive Preview */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted">معاينة مباشرة لشكل الكارت</p>
            <VirtualCardPreview
              compact
              balance={previewBalance}
              account={{
                name: name.trim() || 'فيزا المرتب',
                type: mapVisualGroupToAccountType(visualGroup),
                visualGroup,
                purpose,
                issuerCategory,
                issuerName: issuerName.trim() || undefined,
                phoneNumber: phoneNumber.trim() || undefined,
                cardNetwork,
                last4Digits: last4Digits.replace(/\D/g, '').slice(0, 4) || undefined,
                cardGradientId,
                cardCustomColor: cardGradientId === 'custom' ? cardCustomColor : undefined,
                cardPattern,
                color:
                  cardGradientId === 'custom'
                    ? cardCustomColor
                    : previewPreset?.primaryColor || '#0f766e',
                icon,
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                اسم الكارت أو المحفظة المخصص
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: فيزا المرتب، كارت البريد، فودافون كاش"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                رصيد البداية (ج.م)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={openingBalanceStr}
                onChange={(e) => setOpeningBalanceStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">القسم / المجموعة</label>
              <select
                value={visualGroup}
                onChange={(e) => handleGroupChange(e.target.value as AccountVisualGroup)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {GROUP_SELECTOR_OPTIONS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                الهدف / التصنيف المالي
              </label>
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as AccountPurpose)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {(Object.keys(ACCOUNT_PURPOSE_LABELS) as AccountPurpose[]).map((p) => (
                  <option key={p} value={p}>
                    {ACCOUNT_PURPOSE_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Issuer / Provider */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                الجهة المُصدِرة / المصدر
              </label>
              <select
                value={issuerCategory}
                onChange={(e) => handleIssuerCategoryChange(e.target.value as AccountIssuerCategory)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {ISSUER_CATEGORY_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                اسم البنك / المحفظة / الجهة
              </label>
              <input
                type="text"
                list="feloosy-issuer-presets"
                value={issuerName}
                onChange={(e) => setIssuerName(e.target.value)}
                placeholder="اختار من القائمة أو اكتب اسم الجهة"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
              {issuerSuggestions.length > 0 && (
                <datalist id="feloosy-issuer-presets">
                  {issuerSuggestions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          {/* Quick Issuer Chips */}
          {issuerSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {issuerSuggestions.slice(0, 6).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setIssuerName(s)}
                  className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                    issuerName === s
                      ? 'bg-accent text-white border-accent'
                      : 'bg-subtle text-secondary border-hairline hover:text-primary'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Optional Card Network / Last 4 Digits / Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                نوع الكارت (اختياري)
              </label>
              <select
                value={cardNetwork}
                onChange={(e) => setCardNetwork(e.target.value as CardNetworkType)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {(Object.keys(CARD_NETWORK_LABELS) as CardNetworkType[]).map((net) => (
                  <option key={net} value={net}>
                    {CARD_NETWORK_LABELS[net]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                آخر 4 أرقام (اختياري)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={last4Digits}
                onChange={(e) => setLast4Digits(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="مثال: 8687"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                رقم الموبايل / تعريف (اختياري)
              </label>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="مثال: 010xxxxxxxx"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary font-mono"
              />
            </div>
          </div>

          {/* Card Color & Gradient Presets + Custom Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-secondary">لون وتدرج الكارت</label>
            <div className="flex flex-wrap items-center gap-2">
              {CARD_GRADIENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setCardGradientId(preset.id)}
                  title={preset.label}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-transform ${
                    cardGradientId === preset.id
                      ? 'border-accent ring-2 ring-accent/30 bg-surface text-primary'
                      : 'border-hairline bg-subtle text-secondary hover:text-primary'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${preset.primaryColor}, ${preset.secondaryColor})`,
                    }}
                  />
                  <span>{preset.label}</span>
                </button>
              ))}

              <label
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                  cardGradientId === 'custom'
                    ? 'border-accent ring-2 ring-accent/30 bg-surface text-primary'
                    : 'border-hairline bg-subtle text-secondary'
                }`}
              >
                <input
                  type="color"
                  value={cardCustomColor}
                  onChange={(e) => {
                    setCardCustomColor(e.target.value);
                    setCardGradientId('custom');
                  }}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <span>لون مخصص</span>
              </label>
            </div>
          </div>

          {/* Card Pattern / Style */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-secondary">شكل وتصميم الكارت</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CARD_PATTERN_OPTIONS.map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => setCardPattern(pat.id)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                    cardPattern === pat.id
                      ? 'bg-accent text-white border-accent'
                      : 'bg-subtle text-secondary border-hairline hover:text-primary'
                  }`}
                >
                  {pat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Icon */}
          <IconPicker
            compact
            selectedIcon={icon}
            selectedColor={
              cardGradientId === 'custom'
                ? cardCustomColor
                : previewPreset?.primaryColor || '#0f766e'
            }
            onSelectIcon={setIcon}
          />

          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات (اختياري)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: حساب المرتب الشهري أو مصاريف البيت"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            {editingAcc ? 'حفظ التعديلات' : 'حفظ الكارت / المحفظة'}
          </button>
        </form>
      </ModalSheet>

      {/* Internal Transfer Modal */}
      <ModalSheet
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="تحويل بين حساباتك"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <p className="text-xs text-muted bg-subtle p-3 rounded-xl leading-relaxed">
            التحويل الداخلي بينقل الفلوس من حساب للتاني ومبيتسجلش كمصروف أو دخل جديد عشان ميزانياتك متبوظش.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">من حساب</label>
              <select
                value={fromAccId}
                onChange={(e) => setFromAccId(e.target.value)}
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
              <label className="block text-xs font-medium text-secondary mb-1.5">إلى حساب</label>
              <select
                value={toAccId}
                onChange={(e) => setToAccId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                {snapshot.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatAccountOptionLabel(a)} ({fmt(accountBalances[a.id] ?? 0)})
                  </option>
                ))}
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
                value={transferAmountStr}
                onChange={(e) => setTransferAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
              />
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
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">ملاحظات</label>
            <input
              type="text"
              value={transferNotes}
              onChange={(e) => setTransferNotes(e.target.value)}
              placeholder="مثال: سحب من الـ ATM أو شحن فودافون كاش"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            نفّذ التحويل دلوقتي
          </button>
        </form>
      </ModalSheet>

      {/* Account History Drawer */}
      <ModalSheet
        open={!!historyAcc}
        onClose={() => setHistoryAcc(null)}
        title={historyAcc ? `سجل عمليات: ${historyAcc.name}` : ''}
        maxWidth="max-w-2xl"
      >
        {historyAcc && (
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-subtle rounded-xl p-3.5 text-sm">
              <span className="text-secondary">الرصيد دلوقتي:</span>
              <span className="font-bold text-primary tabular-nums">
                {fmt(accountBalances[historyAcc.id] ?? historyAcc.openingBalance)}
              </span>
            </div>
            {accountHistoryTx.length === 0 ? (
              <p className="text-sm text-muted text-center py-6">مفيش عمليات متسجلة على الحساب ده لسه.</p>
            ) : (
              <div className="divide-y divide-hairline">
                {accountHistoryTx.map((tx) => {
                  const isSadaqah = tx.kind === 'sadaqah';
                  const isIncoming =
                    tx.kind === 'income' ||
                    tx.kind === 'debt_collect' ||
                    tx.kind === 'debt_borrow' ||
                    tx.kind === 'gamiya_payout' ||
                    (tx.kind === 'transfer' && tx.toAccountId === historyAcc.id) ||
                    (tx.kind === 'savings_contribution' && tx.toAccountId === historyAcc.id) ||
                    (tx.kind === 'savings_withdrawal' && tx.accountId === historyAcc.id) ||
                    (tx.kind === 'reconciliation_adjustment' && tx.reconciliationDirection === 'in');
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setHistoryAcc(null);
                        onEditTransaction(tx);
                      }}
                      className="w-full py-3 flex items-center justify-between gap-3 text-right hover:bg-subtle/60 px-2 rounded-lg"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-primary truncate">
                          {tx.notes || getTransactionKindLabelArabic(tx.kind)}
                        </p>
                        <p className="text-xs text-muted">
                          {getTransactionKindLabelArabic(tx.kind)} · {formatDateArabic(tx.date)}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums shrink-0 ${
                          isIncoming
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isSadaqah
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmt(tx.amount, { showSign: !amountsHidden })}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </ModalSheet>

      {/* Confirm Delete Account */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="تأكيد مسح الحساب"
        message={
          deleteTarget
            ? `متأكد إنك عايز تمسح حساب "${deleteTarget.name}"؟ مش هينفع يتمسح لو عليه عمليات متسجلة.`
            : ''
        }
        danger
        confirmLabel="امسح الحساب"
        onConfirm={async () => {
          if (!deleteTarget) return;
          const res = await deleteAccount(deleteTarget.id);
          if (!res.ok && res.error) pushToast('error', res.error);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
