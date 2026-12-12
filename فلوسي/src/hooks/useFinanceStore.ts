import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearAllUserDataExceptDefaults,
  createVerifiedBackupPayload,
  DEFAULT_CATEGORIES,
  DEFAULT_GROUPS,
  DEFAULT_PREFERENCES,
  DEFAULT_SADAQAH_ENTITIES,
  deleteItemFromStore,
  type FullDatabaseSnapshot,
  isDemoModeActive,
  loadSnapshot,
  normalizePreferences,
  putItemInStore,
  putManyInStore,
  replaceAllDataAtomically,
  replaceUndoableStoresAtomically,
  setDatabaseDemoMode,
  type UndoableStoresSlice,
} from '../db/indexedDb';
import {
  type BackupStatusInfo,
  computeAllAccountBalances,
  computeBackupStatus,
  syncInternalNotifications,
} from '../db/ledger';
import type {
  Account,
  AccountReconciliation,
  AppNotification,
  AppPreferences,
  BackupPayload,
  Budget,
  Category,
  Debt,
  DebtPaymentRecord,
  Gamiya,
  GroupItem,
  Piastres,
  QuickAction,
  QuickActionRetroMode,
  ReconciliationAdjustmentItem,
  ReconciliationReason,
  RecurringBill,
  SadaqahEntity,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { resolveLocaleTone, TRANSLATIONS } from '../i18n/translations';
import { formatDisplayPiastres } from '../utils/currency';
import { computeNextDueDate, getNowTimeHHMM, getTodayISO } from '../utils/date';
import { createDemoSnapshot } from '../utils/demoData';
import { triggerBlobDownload } from '../utils/exportImport';
import { buildGamiyaInstallments } from '../utils/gamiyaSchedule';
import { playInteractiveSound, type SoundEffectType } from '../utils/soundEffects';

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface PushToastOptions {
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface QuickActionUpdateOptions {
  retroMode: QuickActionRetroMode;
  fromDate?: string;
  toDate?: string;
}

export interface UndoHistoryEntry {
  id: string;
  label: string;
  before: UndoableStoresSlice;
  after: UndoableStoresSlice;
}

export interface AuthPromptRequest {
  id: string;
  reason: string;
  onSuccess: () => void;
  onCancel?: () => void;
}

interface FinanceContextValue {
  loading: boolean;
  error: string | null;
  snapshot: FullDatabaseSnapshot;
  accountBalances: Record<string, Piastres>;
  totalAccountsBalance: Piastres;
  unreadNotificationsCount: number;
  demoMode: boolean;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string, options?: PushToastOptions) => void;
  dismissToast: (id: string) => void;

  // Privacy & Security
  amountsHidden: boolean;
  setAmountsHidden: (hidden: boolean) => void;
  toggleAmountsVisibility: () => void;
  fmt: (
    piastres: Piastres,
    options?: { showSign?: boolean; compact?: boolean; includeCurrency?: boolean }
  ) => string;
  isAuthConfigured: boolean;
  authPrompt: AuthPromptRequest | null;
  requestAuth: (reason: string, onSuccess: () => void, onCancel?: () => void) => void;
  closeAuthPrompt: (succeeded: boolean) => void;

  // Undo / Redo & Interactive Sound
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  undoLastAction: () => Promise<void>;
  redoLastAction: () => Promise<void>;
  playSound: (type: SoundEffectType) => void;

  // Backup Status & Quick Export
  backupStatus: BackupStatusInfo;
  exportBackupNow: () => Promise<boolean>;
  snoozeBackupReminderOneDay: () => Promise<void>;

  // Preferences & Demo Mode
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  toggleDemoMode: (enable: boolean) => Promise<void>;
  resetAllData: () => Promise<void>;

  // Accounts
  saveAccount: (draft: Omit<Account, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Account>;
  deleteAccount: (id: string) => Promise<{ ok: boolean; error?: string }>;

  // Transactions
  saveTransaction: (draft: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  importTransactionsBatch: (items: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>>, warningNote?: string) => Promise<number>;

  // Quick Actions
  saveQuickAction: (
    draft: Omit<QuickAction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    updateOptions?: QuickActionUpdateOptions
  ) => Promise<QuickAction>;
  duplicateQuickAction: (qa: QuickAction) => Promise<QuickAction>;
  reorderQuickActions: (orderedIds: string[]) => Promise<void>;
  deleteQuickAction: (id: string) => Promise<void>;
  executeQuickAction: (qa: QuickAction, overrideAmount?: Piastres, overrideDate?: string) => Promise<Transaction>;

  // Categories & Groups
  saveCategory: (cat: Category) => Promise<void>;
  reorderCategories: (orderedIds: string[]) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  saveGroup: (grp: GroupItem) => Promise<void>;
  reorderGroups: (orderedIds: string[]) => Promise<void>;
  deleteGroup: (id: string) => Promise<void>;

  // Budgets
  saveBudget: (draft: Omit<Budget, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  linkTransactionsToBudget: (
    budgetId: string,
    selectedManualTxIds: string[],
    autoAssignGroupTxIds?: string[]
  ) => Promise<void>;

  // Bills & Recurring
  saveBill: (draft: Omit<RecurringBill, 'id' | 'createdAt' | 'updatedAt' | 'recordedOccurrences'> & { id?: string; recordedOccurrences?: string[] }) => Promise<void>;
  deleteBill: (id: string) => Promise<void>;
  recordBillOccurrence: (billId: string, accountIdOverride?: string, amountOverride?: Piastres, dateOverride?: string) => Promise<{ ok: boolean; error?: string }>;
  skipBillOccurrence: (billId: string) => Promise<void>;

  // Debts
  createDebt: (draft: {
    direction: Debt['direction'];
    person: string;
    principalAmount: Piastres;
    accountId: string;
    createdDate: string;
    dueDate?: string;
    notes?: string;
    affectAccountBalance: boolean;
  }) => Promise<void>;
  recordDebtPayment: (debtId: string, amount: Piastres, accountId: string, date: string, notes?: string) => Promise<{ ok: boolean; error?: string }>;
  deleteDebt: (debtId: string) => Promise<void>;

  // Savings Goals
  saveSavingsGoal: (draft: Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  contributeToSavings: (goalId: string, amount: Piastres, fromAccountId: string, toAccountId?: string, date?: string, notes?: string) => Promise<void>;
  withdrawFromSavings: (goalId: string, amount: Piastres, toAccountId: string, date?: string, notes?: string) => Promise<{ ok: boolean; error?: string }>;
  deleteSavingsGoal: (goalId: string) => Promise<void>;

  // Gamiyat (Rotating Savings Groups)
  saveGamiya: (draft: {
    id?: string;
    name: string;
    installmentAmount: Piastres;
    totalMembers: number;
    payoutAmount: Piastres;
    frequency: 'monthly' | 'weekly';
    startDate: string;
    paymentDayOfMonth: number;
    payoutTurn: number;
    expectedPayoutDate: string;
    notes?: string;
  }) => Promise<Gamiya>;
  payGamiyaInstallment: (
    gamiyaId: string,
    installmentNumber: number,
    accountId: string,
    date: string,
    time?: string,
    notes?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  receiveGamiyaPayout: (
    gamiyaId: string,
    accountId: string,
    date: string,
    time?: string,
    amountOverride?: Piastres,
    notes?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteGamiya: (gamiyaId: string) => Promise<void>;

  // Sadaqah Wallet
  saveSadaqahEntity: (
    draft: Omit<SadaqahEntity, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<SadaqahEntity>;
  deleteSadaqahEntity: (id: string) => Promise<void>;
  logSadaqahDonation: (draft: {
    entityId?: string;
    entityName: string;
    amount: Piastres;
    accountId: string;
    date?: string;
    notes?: string;
  }) => Promise<Transaction>;

  // Reconciliation
  createReconciliation: (draft: {
    accountId: string;
    date: string;
    expectedBalance: Piastres;
    actualBalance: Piastres;
    items: Array<{
      reason: ReconciliationReason;
      amount: Piastres;
      direction: 'in' | 'out';
      date?: string;
      categoryId?: string;
      groupId?: string;
      notes?: string;
    }>;
    notes?: string;
  }) => Promise<AccountReconciliation>;
  explainPendingReconciliation: (
    recId: string,
    newItems: Array<{
      reason: ReconciliationReason;
      amount: Piastres;
      direction: 'in' | 'out';
      date?: string;
      categoryId?: string;
      groupId?: string;
      notes?: string;
    }>
  ) => Promise<void>;
  reverseReconciliation: (recId: string) => Promise<void>;

  // Notifications
  markNotificationRead: (id: string, read: boolean) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  dismissNotification: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;

  // Backup & Restore
  createBackup: () => Promise<BackupPayload>;
  restoreFromBackup: (payload: BackupPayload) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

const EMPTY_SNAPSHOT: FullDatabaseSnapshot = {
  accounts: [],
  transactions: [],
  categories: DEFAULT_CATEGORIES,
  groups: DEFAULT_GROUPS,
  budgets: [],
  recurringBills: [],
  debts: [],
  savingsGoals: [],
  gamiyat: [],
  sadaqahEntities: DEFAULT_SADAQAH_ENTITIES,
  quickActions: [],
  reconciliations: [],
  notifications: [],
  preferences: DEFAULT_PREFERENCES,
};

function captureUndoSlice(snap: FullDatabaseSnapshot): UndoableStoresSlice {
  return {
    accounts: snap.accounts,
    transactions: snap.transactions,
    budgets: snap.budgets,
    recurringBills: snap.recurringBills,
    debts: snap.debts,
    savingsGoals: snap.savingsGoals,
    gamiyat: snap.gamiyat,
    sadaqahEntities: snap.sadaqahEntities,
    quickActions: snap.quickActions,
    reconciliations: snap.reconciliations,
  };
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<FullDatabaseSnapshot>(EMPTY_SNAPSHOT);
  const [demoMode, setDemoMode] = useState<boolean>(isDemoModeActive());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Privacy & Lock Prompt state
  const [amountsHidden, setAmountsHidden] = useState<boolean>(false);
  const [authPrompt, setAuthPrompt] = useState<AuthPromptRequest | null>(null);

  // Undo / Redo Stacks (bounded to 25 actions)
  const [undoStack, setUndoStack] = useState<UndoHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoHistoryEntry[]>([]);

  const latestRef = useRef({ snapshot, undoStack, redoStack });
  latestRef.current = { snapshot, undoStack, redoStack };

  const pushToast = useCallback(
    (type: ToastMessage['type'], text: string, options?: PushToastOptions) => {
      const id = uid('toast');
      setToasts((prev) => [
        ...prev,
        {
          id,
          type,
          text,
          actionLabel: options?.actionLabel,
          onAction: options?.onAction,
        },
      ]);
      const duration = options?.durationMs ?? 4500;
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const playSound = useCallback(
    (type: SoundEffectType) => {
      playInteractiveSound(type, snapshot.preferences.soundEnabled !== false);
    },
    [snapshot.preferences.soundEnabled]
  );

  const pushUndoEntry = useCallback(
    (label: string, before: UndoableStoresSlice, after: UndoableStoresSlice) => {
      const entryId = uid('undo');
      setUndoStack((prev) => [...prev.slice(-24), { id: entryId, label, before, after }]);
      setRedoStack([]);
      return entryId;
    },
    []
  );

  const syncAndSetSnapshot = useCallback(async (next: FullDatabaseSnapshot) => {
    const syncedNotifs = syncInternalNotifications({
      transactions: next.transactions,
      budgets: next.budgets,
      bills: next.recurringBills,
      debts: next.debts,
      savingsGoals: next.savingsGoals,
      gamiyat: next.gamiyat,
      reconciliations: next.reconciliations,
      accounts: next.accounts,
      categories: next.categories,
      groups: next.groups,
      preferences: next.preferences,
      existingNotifications: next.notifications,
    });

    const updated = { ...next, notifications: syncedNotifs };
    setSnapshot(updated);
    await putManyInStore('notifications', syncedNotifs);
  }, []);

  /**
   * Automatically records due occurrences ONLY for bills explicitly configured by the user as `local_auto`.
   * Enforces strict occurrenceKey deduplication so an occurrence can never be recorded twice.
   */
  const processLocalAutoBills = useCallback(
    async (data: FullDatabaseSnapshot): Promise<{ snapshot: FullDatabaseSnapshot; autoRecordedCount: number }> => {
      const today = getTodayISO();
      const now = new Date().toISOString();
      const existingOccKeys = new Set(
        data.transactions.map((t) => t.occurrenceKey).filter(Boolean) as string[]
      );

      let autoRecordedCount = 0;
      const newTxs: Transaction[] = [];
      const updatedBills: RecurringBill[] = [];
      let anyChanged = false;

      for (const bill of data.recurringBills) {
        if (bill.autoMode !== 'local_auto' || bill.status === 'paid' || bill.status === 'skipped') {
          updatedBills.push(bill);
          continue;
        }

        let currentBill = { ...bill, recordedOccurrences: [...bill.recordedOccurrences] };
        let safety = 0;
        while (currentBill.nextDueDate <= today && safety < 12) {
          safety += 1;
          const occKey = `${currentBill.id}:${currentBill.nextDueDate}`;
          if (
            !currentBill.recordedOccurrences.includes(currentBill.nextDueDate) &&
            !existingOccKeys.has(occKey)
          ) {
            const tx: Transaction = {
              id: uid('tx'),
              kind: currentBill.kind,
              amount: Math.abs(Math.trunc(currentBill.amount)),
              accountId: currentBill.accountId,
              toAccountId: currentBill.toAccountId,
              categoryId: currentBill.categoryId,
              groupId: currentBill.groupId,
              date: currentBill.nextDueDate,
              time: getNowTimeHHMM(),
              notes: currentBill.notes
                ? `${currentBill.title} (تسجيل تلقائي محلي) — ${currentBill.notes}`
                : `${currentBill.title} (تسجيل تلقائي محلي)`,
              recurringBillId: currentBill.id,
              occurrenceKey: occKey,
              createdAt: now,
              updatedAt: now,
            };
            newTxs.push(tx);
            existingOccKeys.add(occKey);
            currentBill.recordedOccurrences.push(currentBill.nextDueDate);
            currentBill.lastRecordedAt = now;
            autoRecordedCount += 1;
            anyChanged = true;
          }

          const nextDue = computeNextDueDate(
            currentBill.nextDueDate,
            currentBill.frequency,
            currentBill.customIntervalDays
          );
          if (nextDue === currentBill.nextDueDate) break;
          currentBill.nextDueDate = nextDue;
          currentBill.status = nextDue < today ? 'overdue' : nextDue === today ? 'due' : 'upcoming';
          currentBill.updatedAt = now;
        }
        updatedBills.push(currentBill);
      }

      if (!anyChanged) {
        return { snapshot: data, autoRecordedCount: 0 };
      }

      await putManyInStore('transactions', newTxs);
      await putManyInStore('recurringBills', updatedBills);

      const combinedTx = [...newTxs, ...data.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );

      return {
        snapshot: {
          ...data,
          transactions: combinedTx,
          recurringBills: updatedBills,
        },
        autoRecordedCount,
      };
    },
    []
  );

  const reloadFromDB = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const raw = await loadSnapshot();
      const { snapshot: processed, autoRecordedCount } = await processLocalAutoBills(raw);
      await syncAndSetSnapshot(processed);
      setAmountsHidden(Boolean(processed.preferences.privacyHideAmounts));
      setUndoStack([]);
      setRedoStack([]);
      if (autoRecordedCount > 0) {
        pushToast(
          'info',
          `اتسجلت ${autoRecordedCount} عملية متكررة تلقائياً في دفترك المحلي حسب إعداداتك.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حصلت مشكلة وإحنا بنقرأ قاعدة البيانات المحلية.');
    } finally {
      setLoading(false);
    }
  }, [syncAndSetSnapshot, processLocalAutoBills, pushToast]);

  useEffect(() => {
    void reloadFromDB();
  }, [reloadFromDB]);

  const accountBalances = useMemo(
    () => computeAllAccountBalances(snapshot.accounts, snapshot.transactions),
    [snapshot.accounts, snapshot.transactions]
  );

  const totalAccountsBalance = useMemo(() => {
    return snapshot.accounts
      .filter((a) => !a.isArchived)
      .reduce((sum, acc) => sum + (accountBalances[acc.id] ?? acc.openingBalance), 0);
  }, [snapshot.accounts, accountBalances]);

  const unreadNotificationsCount = useMemo(
    () => snapshot.notifications.filter((n) => !n.read && !n.dismissed && !n.resolved).length,
    [snapshot.notifications]
  );

  const isAuthConfigured = Boolean(
    snapshot.preferences.lockEnabled && snapshot.preferences.passwordHash
  );

  const requestAuth = useCallback(
    (reason: string, onSuccess: () => void, onCancel?: () => void) => {
      if (!isAuthConfigured) {
        onSuccess();
        return;
      }
      setAuthPrompt({
        id: uid('auth'),
        reason,
        onSuccess,
        onCancel,
      });
    },
    [isAuthConfigured]
  );

  const closeAuthPrompt = useCallback(
    (succeeded: boolean) => {
      if (!authPrompt) return;
      const current = authPrompt;
      setAuthPrompt(null);
      if (succeeded) {
        current.onSuccess();
      } else {
        current.onCancel?.();
      }
    },
    [authPrompt]
  );

  const toggleAmountsVisibility = useCallback(() => {
    if (!amountsHidden) {
      setAmountsHidden(true);
      return;
    }
    if (isAuthConfigured && snapshot.preferences.protectedActions?.revealAmounts !== false) {
      requestAuth('تأكيد الهوية لإظهار الأرقام والمبالغ المالية', () => {
        setAmountsHidden(false);
      });
    } else {
      setAmountsHidden(false);
    }
  }, [amountsHidden, isAuthConfigured, snapshot.preferences.protectedActions, requestAuth]);

  const fmt = useCallback(
    (
      piastres: Piastres,
      options?: { showSign?: boolean; compact?: boolean; includeCurrency?: boolean }
    ) =>
      formatDisplayPiastres(piastres, amountsHidden, {
        ...options,
        lang: snapshot.preferences.language === 'en' ? 'en' : 'ar',
      }),
    [amountsHidden, snapshot.preferences.language]
  );

  const backupStatus = useMemo(
    () => computeBackupStatus(snapshot.transactions, snapshot.accounts, snapshot.preferences),
    [snapshot.transactions, snapshot.accounts, snapshot.preferences]
  );

  const undoLastAction = useCallback(async () => {
    const currentStack = latestRef.current.undoStack;
    const currentSnap = latestRef.current.snapshot;
    if (currentStack.length === 0) return;
    const entry = currentStack[currentStack.length - 1];
    await replaceUndoableStoresAtomically(entry.before);
    const nextSnap: FullDatabaseSnapshot = {
      ...currentSnap,
      ...entry.before,
    };
    await syncAndSetSnapshot(nextSnap);
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-24), entry]);
    playSound('undo');
    const isEn = currentSnap.preferences.language === 'en';
    pushToast('info', isEn ? `Undid: ${entry.label}` : `تم التراجع عن: ${entry.label}`);
  }, [syncAndSetSnapshot, playSound, pushToast]);

  const undoEntryOrTx = useCallback(
    async (entryId: string, fallbackTxId?: string) => {
      const { undoStack: currentStack, snapshot: currentSnap } = latestRef.current;
      const topEntry = currentStack[currentStack.length - 1];
      if (topEntry && topEntry.id === entryId) {
        await undoLastAction();
        return;
      }
      if (fallbackTxId && currentSnap.transactions.some((t) => t.id === fallbackTxId)) {
        await deleteItemFromStore('transactions', fallbackTxId);
        const nextTx = currentSnap.transactions.filter((t) => t.id !== fallbackTxId);
        await syncAndSetSnapshot({ ...currentSnap, transactions: nextTx });
        playSound('undo');
        const isEn = currentSnap.preferences.language === 'en';
        pushToast('info', isEn ? 'Quick action reverted.' : 'تم التراجع عن العملية السريعة.');
      }
    },
    [undoLastAction, syncAndSetSnapshot, playSound, pushToast]
  );

  const redoLastAction = useCallback(async () => {
    const currentRedo = latestRef.current.redoStack;
    const currentSnap = latestRef.current.snapshot;
    if (currentRedo.length === 0) return;
    const entry = currentRedo[currentRedo.length - 1];
    await replaceUndoableStoresAtomically(entry.after);
    const nextSnap: FullDatabaseSnapshot = {
      ...currentSnap,
      ...entry.after,
    };
    await syncAndSetSnapshot(nextSnap);
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-24), entry]);
    playSound('redo');
    const isEn = currentSnap.preferences.language === 'en';
    pushToast('info', isEn ? `Redid: ${entry.label}` : `تمت إعادة: ${entry.label}`);
  }, [syncAndSetSnapshot, playSound, pushToast]);

  const updatePreferences = useCallback(
    async (patch: Partial<AppPreferences>) => {
      const nextPrefs = normalizePreferences({ ...snapshot.preferences, ...patch });
      await putItemInStore('preferences', nextPrefs);
      await syncAndSetSnapshot({ ...snapshot, preferences: nextPrefs });
      if (patch.privacyHideAmounts !== undefined) {
        setAmountsHidden(Boolean(patch.privacyHideAmounts));
      }
    },
    [snapshot, syncAndSetSnapshot]
  );

  const toggleDemoMode = useCallback(
    async (enable: boolean) => {
      await setDatabaseDemoMode(enable);
      setDemoMode(enable);
      if (enable) {
        const existingDemo = await loadSnapshot();
        if (existingDemo.accounts.length === 0) {
          const demoSnap = createDemoSnapshot();
          await replaceAllDataAtomically(demoSnap);
        }
      }
      await reloadFromDB();
      pushToast(
        'info',
        enable
          ? 'تم تشغيل الوضع التجريبي في قاعدة بيانات منفصلة تماماً عن بياناتك الحقيقية.'
          : 'رجعت لبياناتك الحقيقية المحفوظة على جهازك.'
      );
    },
    [reloadFromDB, pushToast]
  );

  const resetAllData = useCallback(async () => {
    await clearAllUserDataExceptDefaults();
    await reloadFromDB();
    pushToast('success', 'تم مسح كل البيانات ورجّعنا التطبيق زي الأول.');
  }, [reloadFromDB, pushToast]);

  // Accounts
  const saveAccount = useCallback(
    async (draft: Omit<Account, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = draft.id ? snapshot.accounts.find((a) => a.id === draft.id) : undefined;
      const item: Account = {
        ...draft,
        id: existing ? existing.id : uid('acc'),
        openingBalance: Math.trunc(draft.openingBalance),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const beforeSlice = captureUndoSlice(snapshot);
      await putItemInStore('accounts', item);
      const nextAccounts = existing
        ? snapshot.accounts.map((a) => (a.id === item.id ? item : a))
        : [...snapshot.accounts, item];
      const nextSnap = { ...snapshot, accounts: nextAccounts };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(
        existing ? `تعديل حساب ${item.name}` : `إضافة حساب ${item.name}`,
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound('save');
      pushToast('success', existing ? 'تم تعديل بيانات الحساب.' : 'تم إضافة الحساب بنجاح.');
      return item;
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const deleteAccount = useCallback(
    async (id: string) => {
      const hasTx = snapshot.transactions.some((t) => t.accountId === id || t.toAccountId === id);
      if (hasTx) {
        playSound('error');
        return {
          ok: false,
          error: 'مينفعش نحذف الحساب ده عشان عليه عمليات متسجلة. امسح أو عدّل عملياته الأول.',
        };
      }
      const target = snapshot.accounts.find((a) => a.id === id);
      const beforeSlice = captureUndoSlice(snapshot);
      await deleteItemFromStore('accounts', id);
      const nextAccounts = snapshot.accounts.filter((a) => a.id !== id);
      const nextSnap = { ...snapshot, accounts: nextAccounts };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(
        `حذف حساب ${target?.name || ''}`.trim(),
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound('save');
      pushToast('success', 'تم حذف الحساب.');
      return { ok: true };
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  // Transactions
  const saveTransaction = useCallback(
    async (draft: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = draft.id ? snapshot.transactions.find((t) => t.id === draft.id) : undefined;
      const item: Transaction = {
        ...draft,
        id: existing ? existing.id : uid('tx'),
        amount: Math.abs(Math.trunc(draft.amount)),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const beforeSlice = captureUndoSlice(snapshot);
      await putItemInStore('transactions', item);
      const nextTx = existing
        ? snapshot.transactions.map((t) => (t.id === item.id ? item : t))
        : [item, ...snapshot.transactions];
      nextTx.sort((a, b) => `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`));
      const nextSnap = { ...snapshot, transactions: nextTx };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(
        existing ? 'تعديل عملية مالية' : 'تسجيل عملية جديدة',
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound(existing ? 'save' : 'add');
      pushToast('success', existing ? 'تم تعديل العملية وتحديث الأرصدة.' : 'تم تسجيل العملية بنجاح.');
      return item;
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      const target = snapshot.transactions.find((t) => t.id === id);
      const beforeSlice = captureUndoSlice(snapshot);
      await deleteItemFromStore('transactions', id);
      const nextTx = snapshot.transactions.filter((t) => t.id !== id);

      let nextSavings = snapshot.savingsGoals;
      if (target?.savingsGoalId) {
        nextSavings = snapshot.savingsGoals.map((g) => {
          if (g.id !== target.savingsGoalId) return g;
          const delta =
            target.kind === 'savings_contribution'
              ? -target.amount
              : target.kind === 'savings_withdrawal'
                ? target.amount
                : 0;
          return { ...g, savedAmount: Math.max(0, g.savedAmount + delta), updatedAt: new Date().toISOString() };
        });
        await putManyInStore('savingsGoals', nextSavings);
      }

      let nextDebts = snapshot.debts;
      if (target?.debtId) {
        nextDebts = snapshot.debts.map((d) => {
          if (d.id !== target.debtId) return d;
          const hadPayment = d.payments.some((p) => p.transactionId === target.id);
          if (!hadPayment) return d;
          const payments = d.payments.filter((p) => p.transactionId !== target.id);
          const paidSum = payments.reduce((s, p) => s + p.amount, 0);
          const remaining = Math.max(0, d.principalAmount - paidSum);
          return {
            ...d,
            payments,
            remainingAmount: remaining,
            status: remaining === 0 ? 'settled' : paidSum > 0 ? 'partial' : 'open',
            updatedAt: new Date().toISOString(),
          };
        });
        await putManyInStore('debts', nextDebts);
      }

      let nextGamiyat = snapshot.gamiyat;
      if (target?.gamiyaId) {
        nextGamiyat = snapshot.gamiyat.map((g) => {
          if (g.id !== target.gamiyaId) return g;
          if (target.kind === 'gamiya_installment') {
            const updatedInstallments = g.installments.map((inst) =>
              inst.transactionId === target.id || inst.number === target.gamiyaInstallmentNumber
                ? { number: inst.number, dueDate: inst.dueDate, paid: false }
                : inst
            );
            return {
              ...g,
              installments: updatedInstallments,
              status: 'active',
              updatedAt: new Date().toISOString(),
            };
          }
          if (target.kind === 'gamiya_payout' && g.payoutTransactionId === target.id) {
            return {
              ...g,
              payoutReceived: false,
              payoutReceivedDate: undefined,
              payoutReceivedTime: undefined,
              payoutAccountId: undefined,
              payoutTransactionId: undefined,
              status: 'active',
              updatedAt: new Date().toISOString(),
            };
          }
          return g;
        });
        await putManyInStore('gamiyat', nextGamiyat);
      }

      const nextSnap = {
        ...snapshot,
        transactions: nextTx,
        savingsGoals: nextSavings,
        debts: nextDebts,
        gamiyat: nextGamiyat,
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry('حذف عملية مالية', beforeSlice, captureUndoSlice(nextSnap));
      playSound('save');
      pushToast('success', 'تم حذف العملية وتعديل الأرصدة مظبوط.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const importTransactionsBatch = useCallback(
    async (
      items: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>>,
      warningNote?: string
    ) => {
      const now = new Date().toISOString();
      const batchId = uid('imp');
      const created: Transaction[] = items.map((d) => ({
        ...d,
        id: uid('tx'),
        amount: Math.abs(Math.trunc(d.amount)),
        importBatchId: batchId,
        createdAt: now,
        updatedAt: now,
      }));
      const beforeSlice = captureUndoSlice(snapshot);
      await putManyInStore('transactions', created);
      const nextTx = [...created, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );

      let nextNotifs = snapshot.notifications;
      if (warningNote) {
        const warnNotif: AppNotification = {
          id: uid('notif_imp'),
          eventKey: `import_warning:${batchId}`,
          category: 'import_warning',
          priority: 'medium',
          title: 'ملاحظات على ملف الاستيراد',
          description: warningNote,
          date: now,
          read: false,
          dismissed: false,
          targetTab: 'more',
          targetSubView: 'transactions',
        };
        nextNotifs = [warnNotif, ...nextNotifs];
      }

      const nextSnap = { ...snapshot, transactions: nextTx, notifications: nextNotifs };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`استيراد ${created.length} عملية`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('save');
      pushToast('success', `تم استيراد ${created.length} عملية بنجاح.`);
      return created.length;
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  // Quick Actions with Historical Data Protection
  const saveQuickAction = useCallback(
    async (
      draft: Omit<QuickAction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
      updateOptions?: QuickActionUpdateOptions
    ) => {
      const now = new Date().toISOString();
      const today = getTodayISO();
      const existing = draft.id ? snapshot.quickActions.find((q) => q.id === draft.id) : undefined;
      const beforeSlice = captureUndoSlice(snapshot);
      const item: QuickAction = {
        ...draft,
        id: existing ? existing.id : uid('qa'),
        defaultAmount: Math.abs(Math.trunc(draft.defaultAmount)),
        order: existing ? existing.order : draft.order ?? snapshot.quickActions.length,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      await putItemInStore('quickActions', item);
      const nextQA = existing
        ? snapshot.quickActions.map((q) => (q.id === item.id ? item : q))
        : [...snapshot.quickActions, item];

      let nextTransactions = snapshot.transactions;
      let retroUpdatedCount = 0;

      if (existing && updateOptions && updateOptions.retroMode !== 'future_only') {
        const modifiedTxs: Transaction[] = [];
        const endDate = updateOptions.toDate || today;
        nextTransactions = snapshot.transactions.map((tx) => {
          if (tx.quickActionId !== item.id) return tx;
          if (updateOptions.retroMode === 'date_range') {
            if (updateOptions.fromDate && tx.date < updateOptions.fromDate) return tx;
            if (endDate && tx.date > endDate) return tx;
          }
          retroUpdatedCount += 1;
          const updatedTx: Transaction = {
            ...tx,
            kind: item.kind,
            amount: item.defaultAmount,
            accountId: item.accountId,
            toAccountId: item.kind === 'transfer' ? item.toAccountId : undefined,
            categoryId: item.kind === 'transfer' ? undefined : item.categoryId,
            groupId: item.kind === 'transfer' ? undefined : item.groupId,
            notes: item.notes || item.name,
            quickActionSnapshot: {
              name: item.name,
              icon: item.icon,
              color: item.color,
              executionMode: item.executionMode,
              kind: item.kind,
              defaultAmount: item.defaultAmount,
              accountId: item.accountId,
              toAccountId: item.toAccountId,
              categoryId: item.categoryId,
              groupId: item.groupId,
            },
            updatedAt: now,
          };
          modifiedTxs.push(updatedTx);
          return updatedTx;
        });
        if (modifiedTxs.length > 0) {
          await putManyInStore('transactions', modifiedTxs);
        }
      }

      const nextSnap = {
        ...snapshot,
        quickActions: nextQA,
        transactions: nextTransactions,
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(
        existing ? `تعديل الزر السريع: ${item.name}` : `إضافة الزر السريع: ${item.name}`,
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound('save');

      const isEn = snapshot.preferences.language === 'en';
      if (existing) {
        pushToast(
          'success',
          retroUpdatedCount > 0
            ? isEn
              ? `Updated button & ${retroUpdatedCount} past transactions.`
              : `تم تعديل الزر وتحديث ${retroUpdatedCount} عملية مرتبطة.`
            : isEn
              ? 'Updated button for future entries (past history preserved).'
              : 'تم تعديل الزر السريع للعمليات الجديدة من غير ما نغير السجل القديم.'
        );
      } else {
        pushToast('success', isEn ? 'Quick action saved.' : 'تم إضافة الزر السريع بنجاح.');
      }
      return item;
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const duplicateQuickAction = useCallback(
    async (qa: QuickAction) => {
      const now = new Date().toISOString();
      const copy: QuickAction = {
        ...qa,
        id: uid('qa'),
        name: `${qa.name} (نسخة)`,
        order: snapshot.quickActions.length,
        createdAt: now,
        updatedAt: now,
      };
      await putItemInStore('quickActions', copy);
      await syncAndSetSnapshot({
        ...snapshot,
        quickActions: [...snapshot.quickActions, copy],
      });
      pushToast('success', 'تم عمل نسخة من الزر السريع.');
      return copy;
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  const reorderQuickActions = useCallback(
    async (orderedIds: string[]) => {
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      const nextQA = [...snapshot.quickActions]
        .map((q) => ({ ...q, order: orderMap.get(q.id) ?? q.order ?? 999 }))
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
      await putManyInStore('quickActions', nextQA);
      await syncAndSetSnapshot({ ...snapshot, quickActions: nextQA });
    },
    [snapshot, syncAndSetSnapshot]
  );

  const deleteQuickAction = useCallback(
    async (id: string) => {
      await deleteItemFromStore('quickActions', id);
      await syncAndSetSnapshot({
        ...snapshot,
        quickActions: snapshot.quickActions.filter((q) => q.id !== id),
      });
      pushToast('success', 'تم حذف الزر السريع.');
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  const executeQuickAction = useCallback(
    async (qa: QuickAction, overrideAmount?: Piastres, overrideDate?: string) => {
      const amount = Math.abs(Math.trunc(overrideAmount ?? qa.defaultAmount));
      const txDate = overrideDate || getTodayISO();
      const now = new Date().toISOString();
      const beforeSlice = captureUndoSlice(snapshot);

      const todayCount =
        snapshot.transactions.filter((t) => t.quickActionId === qa.id && t.date === txDate).length +
        1;

      const item: Transaction = {
        id: uid('tx'),
        kind: qa.kind,
        amount,
        accountId: qa.accountId,
        toAccountId: qa.toAccountId,
        categoryId: qa.categoryId,
        groupId: qa.groupId,
        date: txDate,
        time: getNowTimeHHMM(),
        notes: qa.notes || qa.name,
        quickActionId: qa.id,
        quickActionSnapshot: {
          name: qa.name,
          icon: qa.icon,
          color: qa.color,
          executionMode: qa.executionMode,
          kind: qa.kind,
          defaultAmount: qa.defaultAmount,
          accountId: qa.accountId,
          toAccountId: qa.toAccountId,
          categoryId: qa.categoryId,
          groupId: qa.groupId,
        },
        createdAt: now,
        updatedAt: now,
      };

      await putItemInStore('transactions', item);
      const nextTx = [item, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );
      const nextSnap = { ...snapshot, transactions: nextTx };
      await syncAndSetSnapshot(nextSnap);

      const undoId = pushUndoEntry(qa.name, beforeSlice, captureUndoSlice(nextSnap));
      playSound('add');

      const lang = snapshot.preferences.language === 'en' ? 'en' : 'ar';
      const toneKey = resolveLocaleTone(
        lang,
        snapshot.preferences.arabicTone,
        snapshot.preferences.englishTone
      );
      const formattedAmt = formatDisplayPiastres(amount, false, { includeCurrency: true, lang });
      const msg =
        lang === 'en'
          ? `Recorded ${qa.name} (${formattedAmt}) · Today: ${todayCount}×`
          : `تم تسجيل ${qa.name} بقيمة ${formattedAmt} · استخدام اليوم: ${todayCount}`;

      pushToast('success', msg, {
        durationMs: 4000,
        actionLabel: TRANSLATIONS.instantUndo[toneKey],
        onAction: () => {
          void undoEntryOrTx(undoId, item.id);
        },
      });
      return item;
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast, undoEntryOrTx]
  );

  // Categories & Groups
  const saveCategory = useCallback(
    async (cat: Category) => {
      const exists = snapshot.categories.some((c) => c.id === cat.id);
      const item: Category = {
        ...cat,
        order: cat.order ?? snapshot.categories.length,
      };
      await putItemInStore('categories', item);
      const next = exists
        ? snapshot.categories.map((c) => (c.id === item.id ? item : c))
        : [...snapshot.categories, item];
      await syncAndSetSnapshot({ ...snapshot, categories: next });
      pushToast('success', 'تم حفظ التصنيف.');
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  const reorderCategories = useCallback(
    async (orderedIds: string[]) => {
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      const next = [...snapshot.categories]
        .map((c) => ({ ...c, order: orderMap.get(c.id) ?? c.order ?? 999 }))
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
      await putManyInStore('categories', next);
      await syncAndSetSnapshot({ ...snapshot, categories: next });
    },
    [snapshot, syncAndSetSnapshot]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await deleteItemFromStore('categories', id);
      await syncAndSetSnapshot({
        ...snapshot,
        categories: snapshot.categories.filter((c) => c.id !== id),
      });
      pushToast('success', 'تم حذف التصنيف.');
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  const saveGroup = useCallback(
    async (grp: GroupItem) => {
      const exists = snapshot.groups.some((g) => g.id === grp.id);
      const item: GroupItem = {
        ...grp,
        order: grp.order ?? snapshot.groups.length,
      };
      await putItemInStore('groups', item);
      const next = exists
        ? snapshot.groups.map((g) => (g.id === item.id ? item : g))
        : [...snapshot.groups, item];
      await syncAndSetSnapshot({ ...snapshot, groups: next });
      pushToast('success', 'تم حفظ المجموعة.');
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  const reorderGroups = useCallback(
    async (orderedIds: string[]) => {
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      const next = [...snapshot.groups]
        .map((g) => ({ ...g, order: orderMap.get(g.id) ?? g.order ?? 999 }))
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
      await putManyInStore('groups', next);
      await syncAndSetSnapshot({ ...snapshot, groups: next });
    },
    [snapshot, syncAndSetSnapshot]
  );

  const deleteGroup = useCallback(
    async (id: string) => {
      await deleteItemFromStore('groups', id);
      await syncAndSetSnapshot({
        ...snapshot,
        groups: snapshot.groups.filter((g) => g.id !== id),
      });
      pushToast('success', 'تم حذف المجموعة.');
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  // Budgets
  const saveBudget = useCallback(
    async (draft: Omit<Budget, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = draft.id ? snapshot.budgets.find((b) => b.id === draft.id) : undefined;
      const mode = draft.mode || (draft.amount > 0 ? 'cap' : 'track');
      const item: Budget = {
        ...draft,
        id: existing ? existing.id : uid('bud'),
        mode,
        amount: mode === 'track' ? 0 : Math.abs(Math.trunc(draft.amount)),
        categoryIds: draft.categoryIds || existing?.categoryIds || [],
        subcategoryIds: draft.subcategoryIds || existing?.subcategoryIds || [],
        manualTransactionIds:
          draft.manualTransactionIds || existing?.manualTransactionIds || [],
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const beforeSlice = captureUndoSlice(snapshot);
      await putItemInStore('budgets', item);
      const next = existing
        ? snapshot.budgets.map((b) => (b.id === item.id ? item : b))
        : [...snapshot.budgets, item];
      const nextSnap = { ...snapshot, budgets: next };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(
        existing ? `تعديل ميزانية ${item.name}` : `إضافة ميزانية ${item.name}`,
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound('save');
      pushToast('success', existing ? 'تم تعديل الميزانية.' : 'تم إضافة الميزانية بنجاح.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      const target = snapshot.budgets.find((b) => b.id === id);
      const beforeSlice = captureUndoSlice(snapshot);
      await deleteItemFromStore('budgets', id);
      const nextSnap = {
        ...snapshot,
        budgets: snapshot.budgets.filter((b) => b.id !== id),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(
        `حذف ميزانية ${target?.name || ''}`.trim(),
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound('save');
      pushToast('success', 'تم حذف الميزانية.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const linkTransactionsToBudget = useCallback(
    async (
      budgetId: string,
      selectedManualTxIds: string[],
      autoAssignGroupTxIds: string[] = []
    ) => {
      const budget = snapshot.budgets.find((b) => b.id === budgetId);
      if (!budget) return;

      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const assignSet = new Set(autoAssignGroupTxIds);
      const updatedTxs: Transaction[] = [];

      let nextTransactions = snapshot.transactions;
      if (budget.groupId && assignSet.size > 0) {
        nextTransactions = snapshot.transactions.map((tx) => {
          if (!assignSet.has(tx.id)) return tx;
          if (tx.groupId === budget.groupId) return tx;
          const patched: Transaction = {
            ...tx,
            groupId: budget.groupId,
            updatedAt: now,
          };
          updatedTxs.push(patched);
          return patched;
        });
        if (updatedTxs.length > 0) {
          await putManyInStore('transactions', updatedTxs);
        }
      }

      const uniqueManual = Array.from(new Set(selectedManualTxIds));
      const updatedBudget: Budget = {
        ...budget,
        manualTransactionIds: uniqueManual,
        updatedAt: now,
      };
      await putItemInStore('budgets', updatedBudget);

      const nextSnap = {
        ...snapshot,
        transactions: nextTransactions,
        budgets: snapshot.budgets.map((b) => (b.id === budgetId ? updatedBudget : b)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(
        `ربط عمليات بميزانية ${budget.name}`,
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound('save');

      const totalTouched = new Set([...uniqueManual, ...autoAssignGroupTxIds]).size;
      pushToast(
        'success',
        updatedTxs.length > 0
          ? `تم ربط العمليات وتحديث مجموعة ${updatedTxs.length} عملية لميزانية "${budget.name}".`
          : `تم تحديث العمليات المرتبطة بميزانية "${budget.name}" (${totalTouched} عملية).`
      );
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  // Bills & Recurring
  const saveBill = useCallback(
    async (
      draft: Omit<RecurringBill, 'id' | 'createdAt' | 'updatedAt' | 'recordedOccurrences'> & {
        id?: string;
        recordedOccurrences?: string[];
      }
    ) => {
      const now = new Date().toISOString();
      const existing = draft.id ? snapshot.recurringBills.find((b) => b.id === draft.id) : undefined;
      const item: RecurringBill = {
        ...draft,
        id: existing ? existing.id : uid('bill'),
        amount: Math.abs(Math.trunc(draft.amount)),
        recordedOccurrences: existing ? existing.recordedOccurrences : draft.recordedOccurrences || [],
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      await putItemInStore('recurringBills', item);
      const next = existing
        ? snapshot.recurringBills.map((b) => (b.id === item.id ? item : b))
        : [...snapshot.recurringBills, item];

      const { snapshot: processed, autoRecordedCount } = await processLocalAutoBills({
        ...snapshot,
        recurringBills: next,
      });
      await syncAndSetSnapshot(processed);
      pushToast(
        'success',
        autoRecordedCount > 0
          ? `تم حفظ الجدول واتسجلت ${autoRecordedCount} عملية مستحقة تلقائياً في دفترك المحلي.`
          : existing
            ? 'تم تعديل الفاتورة / العملية المتكررة.'
            : 'تم إضافة الفاتورة / العملية المتكررة.'
      );
    },
    [snapshot, syncAndSetSnapshot, processLocalAutoBills, pushToast]
  );

  const deleteBill = useCallback(
    async (id: string) => {
      await deleteItemFromStore('recurringBills', id);
      await syncAndSetSnapshot({
        ...snapshot,
        recurringBills: snapshot.recurringBills.filter((b) => b.id !== id),
      });
      pushToast('success', 'تم حذف الجدول المتكرر.');
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  const recordBillOccurrence = useCallback(
    async (billId: string, accountIdOverride?: string, amountOverride?: Piastres, dateOverride?: string) => {
      const bill = snapshot.recurringBills.find((b) => b.id === billId);
      if (!bill) return { ok: false, error: 'السجل ده مش موجود.' };

      const occKey = `${bill.id}:${bill.nextDueDate}`;
      const alreadyRecorded =
        bill.recordedOccurrences.includes(bill.nextDueDate) ||
        snapshot.transactions.some((t) => t.occurrenceKey === occKey);

      if (alreadyRecorded) {
        playSound('error');
        return {
          ok: false,
          error: `الدورة دي (${bill.nextDueDate}) متسجلة قبل كده. منعنا التكرار عشان حساباتك تفضل مظبوطة.`,
        };
      }

      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const tx: Transaction = {
        id: uid('tx'),
        kind: bill.kind,
        amount: Math.abs(Math.trunc(amountOverride ?? bill.amount)),
        accountId: accountIdOverride || bill.accountId,
        toAccountId: bill.toAccountId,
        categoryId: bill.categoryId,
        groupId: bill.groupId,
        date: dateOverride || getTodayISO(),
        time: getNowTimeHHMM(),
        notes: bill.notes ? `${bill.title} — ${bill.notes}` : bill.title,
        recurringBillId: bill.id,
        occurrenceKey: occKey,
        createdAt: now,
        updatedAt: now,
      };

      const nextDue = computeNextDueDate(bill.nextDueDate, bill.frequency, bill.customIntervalDays);
      const today = getTodayISO();
      const updatedBill: RecurringBill = {
        ...bill,
        recordedOccurrences: [...bill.recordedOccurrences, bill.nextDueDate],
        nextDueDate: nextDue,
        status: nextDue < today ? 'overdue' : nextDue === today ? 'due' : 'upcoming',
        lastRecordedAt: now,
        updatedAt: now,
      };

      await putItemInStore('transactions', tx);
      await putItemInStore('recurringBills', updatedBill);

      const nextTx = [tx, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );
      const nextBills = snapshot.recurringBills.map((b) => (b.id === updatedBill.id ? updatedBill : b));
      const nextSnap = { ...snapshot, transactions: nextTx, recurringBills: nextBills };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`تسجيل فاتورة ${bill.title}`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('add');
      pushToast('success', 'تم تسجيل العملية في دفترك المحلي واتحدّث ميعاد المرة الجاية.');
      return { ok: true };
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const skipBillOccurrence = useCallback(
    async (billId: string) => {
      const bill = snapshot.recurringBills.find((b) => b.id === billId);
      if (!bill) return;
      const beforeSlice = captureUndoSlice(snapshot);
      const nextDue = computeNextDueDate(bill.nextDueDate, bill.frequency, bill.customIntervalDays);
      const today = getTodayISO();
      const updatedBill: RecurringBill = {
        ...bill,
        nextDueDate: nextDue,
        status: nextDue < today ? 'overdue' : nextDue === today ? 'due' : 'upcoming',
        updatedAt: new Date().toISOString(),
      };
      await putItemInStore('recurringBills', updatedBill);
      const nextSnap = {
        ...snapshot,
        recurringBills: snapshot.recurringBills.map((b) => (b.id === updatedBill.id ? updatedBill : b)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`تخطي موعد ${bill.title}`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('save');
      pushToast('info', 'تم تخطي المرة دي والانتقال للميعاد اللي بعده.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  // Debts
  const createDebt = useCallback(
    async (draft: {
      direction: Debt['direction'];
      person: string;
      principalAmount: Piastres;
      accountId: string;
      createdDate: string;
      dueDate?: string;
      notes?: string;
      affectAccountBalance: boolean;
    }) => {
      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const principal = Math.abs(Math.trunc(draft.principalAmount));
      const debtId = uid('debt');
      let initialTx: Transaction | undefined;

      if (draft.affectAccountBalance) {
        initialTx = {
          id: uid('tx'),
          kind: draft.direction === 'owed_to_me' ? 'debt_lend' : 'debt_borrow',
          amount: principal,
          accountId: draft.accountId,
          date: draft.createdDate,
          time: getNowTimeHHMM(),
          person: draft.person,
          notes:
            draft.notes ||
            (draft.direction === 'owed_to_me' ? `سلفة لـ ${draft.person}` : `سلفة من ${draft.person}`),
          debtId,
          createdAt: now,
          updatedAt: now,
        };
        await putItemInStore('transactions', initialTx);
      }

      const newDebt: Debt = {
        id: debtId,
        direction: draft.direction,
        person: draft.person,
        principalAmount: principal,
        remainingAmount: principal,
        accountId: draft.accountId,
        createdDate: draft.createdDate,
        dueDate: draft.dueDate || undefined,
        notes: draft.notes,
        status: 'open',
        payments: [],
        initialTransactionId: initialTx?.id,
        createdAt: now,
        updatedAt: now,
      };
      await putItemInStore('debts', newDebt);

      const nextTx = initialTx ? [initialTx, ...snapshot.transactions] : snapshot.transactions;
      const nextSnap = {
        ...snapshot,
        transactions: nextTx,
        debts: [newDebt, ...snapshot.debts],
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`تسجيل دين (${draft.person})`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('add');
      pushToast('success', 'تم تسجيل السلفة / الدين بنجاح من غير ما يأثر على الدخل أو المصروفات.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const recordDebtPayment = useCallback(
    async (debtId: string, amount: Piastres, accountId: string, date: string, notes?: string) => {
      const debt = snapshot.debts.find((d) => d.id === debtId);
      if (!debt) return { ok: false, error: 'السجل ده مش موجود.' };
      const payAmt = Math.abs(Math.trunc(amount));
      if (payAmt <= 0) return { ok: false, error: 'لازم مبلغ الدفعة يكون أكبر من صفر.' };
      if (payAmt > debt.remainingAmount) {
        playSound('error');
        return { ok: false, error: 'مبلغ الدفعة أكبر من الباقي في الدين.' };
      }

      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const tx: Transaction = {
        id: uid('tx'),
        kind: debt.direction === 'owed_to_me' ? 'debt_collect' : 'debt_repay',
        amount: payAmt,
        accountId,
        date,
        time: getNowTimeHHMM(),
        person: debt.person,
        notes:
          notes ||
          (debt.direction === 'owed_to_me'
            ? `تحصيل فلوس من ${debt.person}`
            : `سداد فلوس لـ ${debt.person}`),
        debtId: debt.id,
        createdAt: now,
        updatedAt: now,
      };

      const paymentRec: DebtPaymentRecord = {
        id: uid('dpay'),
        debtId: debt.id,
        transactionId: tx.id,
        amount: payAmt,
        date,
        accountId,
        notes,
        createdAt: now,
      };

      const nextRemaining = debt.remainingAmount - payAmt;
      const updatedDebt: Debt = {
        ...debt,
        remainingAmount: nextRemaining,
        status: nextRemaining === 0 ? 'settled' : 'partial',
        payments: [paymentRec, ...debt.payments],
        updatedAt: now,
      };

      await putItemInStore('transactions', tx);
      await putItemInStore('debts', updatedDebt);

      const nextSnap = {
        ...snapshot,
        transactions: [tx, ...snapshot.transactions],
        debts: snapshot.debts.map((d) => (d.id === updatedDebt.id ? updatedDebt : d)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`سداد/تحصيل دين (${debt.person})`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('save');
      pushToast('success', nextRemaining === 0 ? 'تمام، الحساب اتصفى بالكامل.' : 'تم تسجيل الدفعة وتحديث الباقي.');
      return { ok: true };
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const deleteDebt = useCallback(
    async (debtId: string) => {
      const target = snapshot.debts.find((d) => d.id === debtId);
      const beforeSlice = captureUndoSlice(snapshot);
      await deleteItemFromStore('debts', debtId);
      const linkedTxIds = snapshot.transactions.filter((t) => t.debtId === debtId).map((t) => t.id);
      for (const txId of linkedTxIds) {
        await deleteItemFromStore('transactions', txId);
      }
      const nextSnap = {
        ...snapshot,
        debts: snapshot.debts.filter((d) => d.id !== debtId),
        transactions: snapshot.transactions.filter((t) => t.debtId !== debtId),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`حذف سجل دين ${target?.person || ''}`.trim(), beforeSlice, captureUndoSlice(nextSnap));
      playSound('save');
      pushToast('success', 'تم حذف السجل والعمليات المرتبطة بيه.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  // Savings Goals
  const saveSavingsGoal = useCallback(
    async (draft: Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = draft.id ? snapshot.savingsGoals.find((g) => g.id === draft.id) : undefined;
      const item: SavingsGoal = {
        ...draft,
        id: existing ? existing.id : uid('sav'),
        targetAmount: Math.abs(Math.trunc(draft.targetAmount)),
        savedAmount: Math.max(0, Math.trunc(draft.savedAmount)),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      await putItemInStore('savingsGoals', item);
      const next = existing
        ? snapshot.savingsGoals.map((g) => (g.id === item.id ? item : g))
        : [...snapshot.savingsGoals, item];
      await syncAndSetSnapshot({ ...snapshot, savingsGoals: next });
      playSound('save');
      pushToast('success', existing ? 'تم تعديل هدف الادخار.' : 'تم إضافة هدف الادخار بنجاح.');
    },
    [snapshot, syncAndSetSnapshot, playSound, pushToast]
  );

  const contributeToSavings = useCallback(
    async (
      goalId: string,
      amount: Piastres,
      fromAccountId: string,
      toAccountId?: string,
      date?: string,
      notes?: string
    ) => {
      const goal = snapshot.savingsGoals.find((g) => g.id === goalId);
      if (!goal) return;
      const beforeSlice = captureUndoSlice(snapshot);
      const amt = Math.abs(Math.trunc(amount));
      const now = new Date().toISOString();
      const tx: Transaction = {
        id: uid('tx'),
        kind: 'savings_contribution',
        amount: amt,
        accountId: fromAccountId,
        toAccountId: toAccountId || undefined,
        savingsGoalId: goal.id,
        date: date || getTodayISO(),
        time: getNowTimeHHMM(),
        notes: notes || `تحويل لهدف الادخار: ${goal.name}`,
        createdAt: now,
        updatedAt: now,
      };
      const updatedGoal: SavingsGoal = {
        ...goal,
        savedAmount: goal.savedAmount + amt,
        updatedAt: now,
      };
      await putItemInStore('transactions', tx);
      await putItemInStore('savingsGoals', updatedGoal);
      const nextSnap = {
        ...snapshot,
        transactions: [tx, ...snapshot.transactions],
        savingsGoals: snapshot.savingsGoals.map((g) => (g.id === updatedGoal.id ? updatedGoal : g)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`إيداع ادخار (${goal.name})`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('add');
      pushToast('success', 'تم تحويل المبلغ للادخار كتحويل داخلي (مش مصروف).');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const withdrawFromSavings = useCallback(
    async (goalId: string, amount: Piastres, toAccountId: string, date?: string, notes?: string) => {
      const goal = snapshot.savingsGoals.find((g) => g.id === goalId);
      if (!goal) return { ok: false, error: 'الهدف ده مش موجود.' };
      const amt = Math.abs(Math.trunc(amount));
      if (amt > goal.savedAmount) {
        playSound('error');
        return { ok: false, error: 'المبلغ المطلوب أكبر من اللي محوشه في الهدف ده.' };
      }
      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const tx: Transaction = {
        id: uid('tx'),
        kind: 'savings_withdrawal',
        amount: amt,
        accountId: toAccountId,
        toAccountId: goal.linkedAccountId && goal.linkedAccountId !== toAccountId ? goal.linkedAccountId : undefined,
        savingsGoalId: goal.id,
        date: date || getTodayISO(),
        time: getNowTimeHHMM(),
        notes: notes || `سحب من هدف الادخار: ${goal.name}`,
        createdAt: now,
        updatedAt: now,
      };
      const updatedGoal: SavingsGoal = {
        ...goal,
        savedAmount: Math.max(0, goal.savedAmount - amt),
        updatedAt: now,
      };
      await putItemInStore('transactions', tx);
      await putItemInStore('savingsGoals', updatedGoal);
      const nextSnap = {
        ...snapshot,
        transactions: [tx, ...snapshot.transactions],
        savingsGoals: snapshot.savingsGoals.map((g) => (g.id === updatedGoal.id ? updatedGoal : g)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`سحب من ادخار (${goal.name})`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('save');
      pushToast('success', 'تم سحب المبلغ من الادخار ورجع لحسابك.');
      return { ok: true };
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const deleteSavingsGoal = useCallback(
    async (goalId: string) => {
      await deleteItemFromStore('savingsGoals', goalId);
      await syncAndSetSnapshot({
        ...snapshot,
        savingsGoals: snapshot.savingsGoals.filter((g) => g.id !== goalId),
      });
      pushToast('success', 'تم حذف هدف الادخار.');
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  // Gamiyat (الجمعيات المالية)
  const saveGamiya = useCallback(
    async (draft: {
      id?: string;
      name: string;
      installmentAmount: Piastres;
      totalMembers: number;
      payoutAmount: Piastres;
      frequency: 'monthly' | 'weekly';
      startDate: string;
      paymentDayOfMonth: number;
      payoutTurn: number;
      expectedPayoutDate: string;
      notes?: string;
    }) => {
      const now = new Date().toISOString();
      const existing = draft.id ? snapshot.gamiyat.find((g) => g.id === draft.id) : undefined;
      const installments = buildGamiyaInstallments({
        startDate: draft.startDate,
        frequency: draft.frequency,
        paymentDayOfMonth: draft.paymentDayOfMonth,
        totalMembers: draft.totalMembers,
        existingInstallments: existing?.installments,
      });
      const allPaid = installments.every((i) => i.paid);
      const payoutReceived = existing?.payoutReceived ?? false;

      const item: Gamiya = {
        id: existing ? existing.id : uid('gam'),
        name: draft.name.trim(),
        installmentAmount: Math.abs(Math.trunc(draft.installmentAmount)),
        totalMembers: Math.max(2, Math.trunc(draft.totalMembers)),
        payoutAmount: Math.abs(Math.trunc(draft.payoutAmount)),
        frequency: draft.frequency,
        startDate: draft.startDate,
        paymentDayOfMonth: Math.max(1, Math.min(31, Math.trunc(draft.paymentDayOfMonth))),
        payoutTurn: Math.max(1, Math.min(draft.totalMembers, Math.trunc(draft.payoutTurn))),
        expectedPayoutDate: draft.expectedPayoutDate,
        status: allPaid && payoutReceived ? 'completed' : 'active',
        payoutReceived,
        payoutReceivedDate: existing?.payoutReceivedDate,
        payoutReceivedTime: existing?.payoutReceivedTime,
        payoutAccountId: existing?.payoutAccountId,
        payoutTransactionId: existing?.payoutTransactionId,
        notes: draft.notes?.trim() || undefined,
        installments,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      await putItemInStore('gamiyat', item);
      const next = existing
        ? snapshot.gamiyat.map((g) => (g.id === item.id ? item : g))
        : [item, ...snapshot.gamiyat];
      await syncAndSetSnapshot({ ...snapshot, gamiyat: next });
      pushToast('success', existing ? 'تم تعديل بيانات الجمعية.' : 'تم إنشاء الجمعية وحفظ جدول أقساطها.');
      return item;
    },
    [snapshot, syncAndSetSnapshot, pushToast]
  );

  const payGamiyaInstallment = useCallback(
    async (
      gamiyaId: string,
      installmentNumber: number,
      accountId: string,
      date: string,
      time?: string,
      notes?: string
    ) => {
      const gam = snapshot.gamiyat.find((g) => g.id === gamiyaId);
      if (!gam) return { ok: false, error: 'الجمعية دي مش موجودة.' };
      const targetInst = gam.installments.find((i) => i.number === installmentNumber);
      if (!targetInst) return { ok: false, error: 'رقم القسط ده مش موجود.' };
      if (targetInst.paid) return { ok: false, error: 'القسط ده مدفوع ومتسجل قبل كده.' };

      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const payTime = time || getNowTimeHHMM();
      const tx: Transaction = {
        id: uid('tx'),
        kind: 'gamiya_installment',
        amount: gam.installmentAmount,
        accountId,
        date,
        time: payTime,
        person: gam.notes,
        notes: notes?.trim() || `قسط رقم ${installmentNumber} من ${gam.totalMembers} — ${gam.name}`,
        gamiyaId: gam.id,
        gamiyaInstallmentNumber: installmentNumber,
        createdAt: now,
        updatedAt: now,
      };

      const nextInstallments = gam.installments.map((inst) =>
        inst.number === installmentNumber
          ? {
              ...inst,
              paid: true,
              paidDate: date,
              paidTime: payTime,
              accountId,
              transactionId: tx.id,
            }
          : inst
      );
      const allPaid = nextInstallments.every((i) => i.paid);
      const updatedGam: Gamiya = {
        ...gam,
        installments: nextInstallments,
        status: allPaid && gam.payoutReceived ? 'completed' : 'active',
        updatedAt: now,
      };

      await putItemInStore('transactions', tx);
      await putItemInStore('gamiyat', updatedGam);

      const nextTx = [tx, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );

      const nextSnap = {
        ...snapshot,
        transactions: nextTx,
        gamiyat: snapshot.gamiyat.map((g) => (g.id === updatedGam.id ? updatedGam : g)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`دفع قسط ${gam.name}`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('add');
      pushToast('success', `تسلم إيدك! اتسجل قسط رقم ${installmentNumber} واتخصم من الحساب المختار.`);
      return { ok: true };
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const receiveGamiyaPayout = useCallback(
    async (
      gamiyaId: string,
      accountId: string,
      date: string,
      time?: string,
      amountOverride?: Piastres,
      notes?: string
    ) => {
      const gam = snapshot.gamiyat.find((g) => g.id === gamiyaId);
      if (!gam) return { ok: false, error: 'الجمعية دي مش موجودة.' };
      if (gam.payoutReceived) {
        return { ok: false, error: 'قبض الجمعية دي متسجل قبل كده بالفعل.' };
      }
      const payoutAmt = Math.abs(Math.trunc(amountOverride ?? gam.payoutAmount));
      if (payoutAmt <= 0) return { ok: false, error: 'مبلغ القبض لازم يكون أكبر من صفر.' };

      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const payTime = time || getNowTimeHHMM();
      const tx: Transaction = {
        id: uid('tx'),
        kind: 'gamiya_payout',
        amount: payoutAmt,
        accountId,
        date,
        time: payTime,
        person: gam.notes,
        notes: notes?.trim() || `قبض جمعية: ${gam.name} (الدور ${gam.payoutTurn})`,
        gamiyaId: gam.id,
        createdAt: now,
        updatedAt: now,
      };

      const allPaid = gam.installments.every((i) => i.paid);
      const updatedGam: Gamiya = {
        ...gam,
        payoutAmount: payoutAmt,
        payoutReceived: true,
        payoutReceivedDate: date,
        payoutReceivedTime: payTime,
        payoutAccountId: accountId,
        payoutTransactionId: tx.id,
        status: allPaid ? 'completed' : 'active',
        updatedAt: now,
      };

      await putItemInStore('transactions', tx);
      await putItemInStore('gamiyat', updatedGam);

      const nextTx = [tx, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );

      const nextSnap = {
        ...snapshot,
        transactions: nextTx,
        gamiyat: snapshot.gamiyat.map((g) => (g.id === updatedGam.id ? updatedGam : g)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`قبض جمعية ${gam.name}`, beforeSlice, captureUndoSlice(nextSnap));
      playSound('add');
      pushToast('success', 'مبروك القبض! اتضاف مبلغ الجمعية لحسابك من غير ما يبوظ إحصائيات الدخل.');
      return { ok: true };
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const deleteGamiya = useCallback(
    async (gamiyaId: string) => {
      const target = snapshot.gamiyat.find((g) => g.id === gamiyaId);
      const beforeSlice = captureUndoSlice(snapshot);
      await deleteItemFromStore('gamiyat', gamiyaId);
      const linkedTxIds = snapshot.transactions.filter((t) => t.gamiyaId === gamiyaId).map((t) => t.id);
      for (const txId of linkedTxIds) {
        await deleteItemFromStore('transactions', txId);
      }
      const nextSnap = {
        ...snapshot,
        gamiyat: snapshot.gamiyat.filter((g) => g.id !== gamiyaId),
        transactions: snapshot.transactions.filter((t) => t.gamiyaId !== gamiyaId),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry(`حذف جمعية ${target?.name || ''}`.trim(), beforeSlice, captureUndoSlice(nextSnap));
      playSound('save');
      pushToast('success', 'تم حذف الجمعية والعمليات المرتبطة بيها.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  // Sadaqah Wallet (محفظة الصدقات)
  const saveSadaqahEntity = useCallback(
    async (draft: Omit<SadaqahEntity, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = draft.id
        ? snapshot.sadaqahEntities.find((e) => e.id === draft.id)
        : undefined;
      const item: SadaqahEntity = {
        ...draft,
        id: existing ? existing.id : uid('sad'),
        defaultAmount: draft.defaultAmount ? Math.abs(Math.trunc(draft.defaultAmount)) : undefined,
        order: existing ? existing.order : draft.order ?? snapshot.sadaqahEntities.length,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      await putItemInStore('sadaqahEntities', item);
      const next = existing
        ? snapshot.sadaqahEntities.map((e) => (e.id === item.id ? item : e))
        : [...snapshot.sadaqahEntities, item];
      await syncAndSetSnapshot({ ...snapshot, sadaqahEntities: next });
      playSound('save');
      const isEn = snapshot.preferences.language === 'en';
      pushToast('success', isEn ? 'Charity entity saved.' : 'تم حفظ الجهة الخيرية بنجاح.');
      return item;
    },
    [snapshot, syncAndSetSnapshot, playSound, pushToast]
  );

  const deleteSadaqahEntity = useCallback(
    async (id: string) => {
      await deleteItemFromStore('sadaqahEntities', id);
      await syncAndSetSnapshot({
        ...snapshot,
        sadaqahEntities: snapshot.sadaqahEntities.filter((e) => e.id !== id),
      });
      playSound('save');
      const isEn = snapshot.preferences.language === 'en';
      pushToast('success', isEn ? 'Charity entity removed.' : 'تم حذف الجهة من القائمة.');
    },
    [snapshot, syncAndSetSnapshot, playSound, pushToast]
  );

  const logSadaqahDonation = useCallback(
    async (draft: {
      entityId?: string;
      entityName: string;
      amount: Piastres;
      accountId: string;
      date?: string;
      notes?: string;
    }) => {
      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const amt = Math.abs(Math.trunc(draft.amount));
      const tx: Transaction = {
        id: uid('tx'),
        kind: 'sadaqah',
        amount: amt,
        accountId: draft.accountId,
        sadaqahEntityId: draft.entityId,
        person: draft.entityName,
        date: draft.date || getTodayISO(),
        time: getNowTimeHHMM(),
        notes: draft.notes?.trim() || draft.entityName,
        createdAt: now,
        updatedAt: now,
      };
      await putItemInStore('transactions', tx);
      const nextTx = [tx, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );
      const nextSnap = { ...snapshot, transactions: nextTx };
      await syncAndSetSnapshot(nextSnap);
      const undoId = pushUndoEntry(
        `صدقة: ${draft.entityName}`,
        beforeSlice,
        captureUndoSlice(nextSnap)
      );
      playSound('add');

      const lang = snapshot.preferences.language === 'en' ? 'en' : 'ar';
      const toneKey = resolveLocaleTone(
        lang,
        snapshot.preferences.arabicTone,
        snapshot.preferences.englishTone
      );
      const quotes = [
        TRANSLATIONS.sadaqahQuote1[toneKey],
        TRANSLATIONS.sadaqahQuote2[toneKey],
        TRANSLATIONS.sadaqahQuote3[toneKey],
      ];
      const quote = quotes[snapshot.transactions.length % quotes.length];
      pushToast('success', quote, {
        durationMs: 4500,
        actionLabel: TRANSLATIONS.instantUndo[toneKey],
        onAction: () => {
          void undoEntryOrTx(undoId, tx.id);
        },
      });
      return tx;
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast, undoEntryOrTx]
  );

  // Reconciliation (supports pending/unexplained + partial + complete with past dates & categories)
  const createReconciliation = useCallback(
    async (draft: {
      accountId: string;
      date: string;
      expectedBalance: Piastres;
      actualBalance: Piastres;
      items: Array<{
        reason: ReconciliationReason;
        amount: Piastres;
        direction: 'in' | 'out';
        date?: string;
        categoryId?: string;
        groupId?: string;
        notes?: string;
      }>;
      notes?: string;
    }) => {
      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const recId = uid('rec');
      const diff = draft.actualBalance - draft.expectedBalance;
      const createdTxs: Transaction[] = [];
      const itemsWithIds: ReconciliationAdjustmentItem[] = [];
      let explainedSignedTotal = 0;

      for (const item of draft.items) {
        const amt = Math.abs(Math.trunc(item.amount));
        if (amt === 0) continue;
        const signed = item.direction === 'in' ? amt : -amt;
        explainedSignedTotal += signed;

        const txId = uid('tx');
        const itemId = uid('rec_item');
        const tx: Transaction = {
          id: txId,
          kind: 'reconciliation_adjustment',
          amount: amt,
          accountId: draft.accountId,
          categoryId: item.categoryId || undefined,
          groupId: item.groupId || undefined,
          date: item.date || draft.date,
          time: getNowTimeHHMM(),
          notes: item.notes || `تسوية رصيد`,
          reconciliationId: recId,
          reconciliationReason: item.reason,
          reconciliationDirection: item.direction,
          createdAt: now,
          updatedAt: now,
        };
        createdTxs.push(tx);
        itemsWithIds.push({
          id: itemId,
          reason: item.reason,
          amount: amt,
          direction: item.direction,
          date: item.date || draft.date,
          categoryId: item.categoryId,
          groupId: item.groupId,
          notes: item.notes,
          transactionId: txId,
        });
      }

      const unexplained = diff - explainedSignedTotal;
      const rec: AccountReconciliation = {
        id: recId,
        accountId: draft.accountId,
        date: draft.date,
        expectedBalance: draft.expectedBalance,
        actualBalance: draft.actualBalance,
        difference: diff,
        explainedTotal: explainedSignedTotal,
        unexplainedDifference: unexplained,
        status: unexplained === 0 ? 'completed' : 'partial',
        items: itemsWithIds,
        notes: draft.notes,
        createdAt: now,
        updatedAt: now,
      };

      if (createdTxs.length > 0) {
        await putManyInStore('transactions', createdTxs);
      }
      await putItemInStore('reconciliations', rec);

      const nextTx = [...createdTxs, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );

      const nextSnap = {
        ...snapshot,
        transactions: nextTx,
        reconciliations: [rec, ...snapshot.reconciliations],
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry('تسوية رصيد حساب', beforeSlice, captureUndoSlice(nextSnap));
      playSound('reconcile');
      pushToast(
        'success',
        rec.status === 'completed'
          ? 'تمت تسوية الحساب بالكامل واتحدث الرصيد مظبوط.'
          : 'تم حفظ التسوية الجزئية والباقي متسجل معلق لحد ما تفسره.'
      );
      return rec;
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const explainPendingReconciliation = useCallback(
    async (
      recId: string,
      newItems: Array<{
        reason: ReconciliationReason;
        amount: Piastres;
        direction: 'in' | 'out';
        date?: string;
        categoryId?: string;
        groupId?: string;
        notes?: string;
      }>
    ) => {
      const rec = snapshot.reconciliations.find((r) => r.id === recId);
      if (!rec || rec.status === 'reversed') return;

      const beforeSlice = captureUndoSlice(snapshot);
      const now = new Date().toISOString();
      const createdTxs: Transaction[] = [];
      const addedItems: ReconciliationAdjustmentItem[] = [];
      let addedSignedTotal = 0;

      for (const item of newItems) {
        const amt = Math.abs(Math.trunc(item.amount));
        if (amt === 0) continue;
        const signed = item.direction === 'in' ? amt : -amt;
        addedSignedTotal += signed;

        const txId = uid('tx');
        const itemId = uid('rec_item');
        const tx: Transaction = {
          id: txId,
          kind: 'reconciliation_adjustment',
          amount: amt,
          accountId: rec.accountId,
          categoryId: item.categoryId || undefined,
          groupId: item.groupId || undefined,
          date: item.date || rec.date,
          time: getNowTimeHHMM(),
          notes: item.notes || 'استكمال تسوية رصيد',
          reconciliationId: rec.id,
          reconciliationReason: item.reason,
          reconciliationDirection: item.direction,
          createdAt: now,
          updatedAt: now,
        };
        createdTxs.push(tx);
        addedItems.push({
          id: itemId,
          reason: item.reason,
          amount: amt,
          direction: item.direction,
          date: item.date || rec.date,
          categoryId: item.categoryId,
          groupId: item.groupId,
          notes: item.notes,
          transactionId: txId,
        });
      }

      if (createdTxs.length === 0) return;

      const nextExplainedTotal = rec.explainedTotal + addedSignedTotal;
      const nextUnexplained = rec.difference - nextExplainedTotal;
      const updatedRec: AccountReconciliation = {
        ...rec,
        explainedTotal: nextExplainedTotal,
        unexplainedDifference: nextUnexplained,
        status: nextUnexplained === 0 ? 'completed' : 'partial',
        items: [...rec.items, ...addedItems],
        updatedAt: now,
      };

      await putManyInStore('transactions', createdTxs);
      await putItemInStore('reconciliations', updatedRec);

      const nextTx = [...createdTxs, ...snapshot.transactions].sort((a, b) =>
        `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
      );

      const nextSnap = {
        ...snapshot,
        transactions: nextTx,
        reconciliations: snapshot.reconciliations.map((r) => (r.id === updatedRec.id ? updatedRec : r)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry('استكمال تفسير تسوية رصيد', beforeSlice, captureUndoSlice(nextSnap));
      playSound('reconcile');

      pushToast(
        'success',
        updatedRec.status === 'completed'
          ? 'تم تفسير الفرق بالكامل واكتملت التسوية.'
          : 'تمت إضافة التفسير وتحديث المبلغ المعلق.'
      );
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  const reverseReconciliation = useCallback(
    async (recId: string) => {
      const rec = snapshot.reconciliations.find((r) => r.id === recId);
      if (!rec) return;
      const beforeSlice = captureUndoSlice(snapshot);
      const linkedTxIds = snapshot.transactions.filter((t) => t.reconciliationId === recId).map((t) => t.id);
      for (const txId of linkedTxIds) {
        await deleteItemFromStore('transactions', txId);
      }
      const updatedRec: AccountReconciliation = {
        ...rec,
        status: 'reversed',
        updatedAt: new Date().toISOString(),
      };
      await putItemInStore('reconciliations', updatedRec);
      const nextSnap = {
        ...snapshot,
        transactions: snapshot.transactions.filter((t) => t.reconciliationId !== recId),
        reconciliations: snapshot.reconciliations.map((r) => (r.id === recId ? updatedRec : r)),
      };
      await syncAndSetSnapshot(nextSnap);
      pushUndoEntry('إلغاء تسوية رصيد', beforeSlice, captureUndoSlice(nextSnap));
      playSound('reconcile');
      pushToast('info', 'تم التراجع عن التسوية بأمان واتلغت قيودها من السجل.');
    },
    [snapshot, syncAndSetSnapshot, pushUndoEntry, playSound, pushToast]
  );

  // Notifications
  const markNotificationRead = useCallback(
    async (id: string, read: boolean) => {
      const next = snapshot.notifications.map((n) => (n.id === id ? { ...n, read } : n));
      const target = next.find((n) => n.id === id);
      if (target) await putItemInStore('notifications', target);
      setSnapshot((prev) => ({ ...prev, notifications: next }));
    },
    [snapshot.notifications]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const next = snapshot.notifications.map((n) => ({ ...n, read: true }));
    await putManyInStore('notifications', next);
    setSnapshot((prev) => ({ ...prev, notifications: next }));
    pushToast('success', 'تمام، اتعلّم على كل الإشعارات كمقروءة.');
  }, [snapshot.notifications, pushToast]);

  const dismissNotification = useCallback(
    async (id: string) => {
      const next = snapshot.notifications.map((n) => (n.id === id ? { ...n, dismissed: true, read: true } : n));
      const target = next.find((n) => n.id === id);
      if (target) await putItemInStore('notifications', target);
      setSnapshot((prev) => ({ ...prev, notifications: next }));
    },
    [snapshot.notifications]
  );

  const deleteNotification = useCallback(
    async (id: string) => {
      await deleteItemFromStore('notifications', id);
      setSnapshot((prev) => ({
        ...prev,
        notifications: prev.notifications.filter((n) => n.id !== id),
      }));
    },
    []
  );

  // Backup & Restore
  const createBackup = useCallback(async () => {
    const cleanSnapshot: FullDatabaseSnapshot = {
      ...snapshot,
      preferences: {
        ...snapshot.preferences,
        backupSnoozedUntil: undefined,
      },
    };
    const payload = await createVerifiedBackupPayload(cleanSnapshot);
    await putItemInStore('preferences', payload.data.preferences);
    await syncAndSetSnapshot({ ...snapshot, preferences: payload.data.preferences });
    return payload;
  }, [snapshot, syncAndSetSnapshot]);

  const exportBackupNow = useCallback(async () => {
    try {
      const payload = await createBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      triggerBlobDownload(blob, `feloosy-backup-${getTodayISO()}.json`);
      playSound('save');
      pushToast('success', 'تم تنزيل النسخة الاحتياطية على جهازك بأمان.');
      return true;
    } catch {
      playSound('error');
      pushToast('error', 'حصلت مشكلة وإحنا بنجهز النسخة الاحتياطية.');
      return false;
    }
  }, [createBackup, playSound, pushToast]);

  const snoozeBackupReminderOneDay = useCallback(async () => {
    const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await updatePreferences({ backupSnoozedUntil: until });
    pushToast('info', 'تم تأجيل تذكير النسخة الاحتياطية لمدة 24 ساعة.');
  }, [updatePreferences, pushToast]);

  const restoreFromBackup = useCallback(
    async (payload: BackupPayload) => {
      await replaceAllDataAtomically(payload.data);
      const reloaded = await loadSnapshot();
      await syncAndSetSnapshot(reloaded);
      setUndoStack([]);
      setRedoStack([]);
      playSound('save');
      pushToast('success', 'تم استرجاع النسخة الاحتياطية والتأكد من سلامة البيانات بنجاح.');
    },
    [syncAndSetSnapshot, playSound, pushToast]
  );

  const value: FinanceContextValue = {
    loading,
    error,
    snapshot,
    accountBalances,
    totalAccountsBalance,
    unreadNotificationsCount,
    demoMode,
    toasts,
    pushToast,
    dismissToast,
    amountsHidden,
    setAmountsHidden,
    toggleAmountsVisibility,
    fmt,
    isAuthConfigured,
    authPrompt,
    requestAuth,
    closeAuthPrompt,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    undoLabel: undoStack[undoStack.length - 1]?.label ?? null,
    redoLabel: redoStack[redoStack.length - 1]?.label ?? null,
    undoLastAction,
    redoLastAction,
    playSound,
    backupStatus,
    exportBackupNow,
    snoozeBackupReminderOneDay,
    updatePreferences,
    toggleDemoMode,
    resetAllData,
    saveAccount,
    deleteAccount,
    saveTransaction,
    deleteTransaction,
    importTransactionsBatch,
    saveQuickAction,
    duplicateQuickAction,
    reorderQuickActions,
    deleteQuickAction,
    executeQuickAction,
    saveCategory,
    reorderCategories,
    deleteCategory,
    saveGroup,
    reorderGroups,
    deleteGroup,
    saveBudget,
    deleteBudget,
    linkTransactionsToBudget,
    saveBill,
    deleteBill,
    recordBillOccurrence,
    skipBillOccurrence,
    createDebt,
    recordDebtPayment,
    deleteDebt,
    saveSavingsGoal,
    contributeToSavings,
    withdrawFromSavings,
    deleteSavingsGoal,
    saveGamiya,
    payGamiyaInstallment,
    receiveGamiyaPayout,
    deleteGamiya,
    saveSadaqahEntity,
    deleteSadaqahEntity,
    logSadaqahDonation,
    createReconciliation,
    explainPendingReconciliation,
    reverseReconciliation,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    deleteNotification,
    createBackup,
    restoreFromBackup,
  };

  return React.createElement(FinanceContext.Provider, { value }, children);
};

export function useFinanceStore() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinanceStore must be used within FinanceProvider');
  return ctx;
}
