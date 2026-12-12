/** Integer amount in Egyptian Piastres (1 EGP = 100 piastres). */
export type Piastres = number;

export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentTheme = 'green' | 'purple' | 'beige';

export type AppLanguage = 'ar' | 'en';
export type ArabicTone = 'eg' | 'msa';
export type EnglishTone = 'casual' | 'formal';
export type LocaleToneKey = 'ar-eg' | 'ar-msa' | 'en-casual' | 'en-formal';

export type QuickActionsLayout =
  | 'horizontal'
  | 'grid_2x2'
  | 'grid_3x2'
  | 'grid_3x3'
  | 'grid_4x4'
  | 'grid_all';

export type QuickActionsPlacement = 'dashboard' | 'bottom_nav' | 'more';
export type AddButtonBehavior = 'direct_add' | 'quick_menu';

export type BottomNavLayoutMode = '5' | '7';

export type BottomNavActionId =
  | 'transactions'
  | 'quick_search'
  | 'quick_actions'
  | 'budgets'
  | 'accounts'
  | 'analytics'
  | 'sadaqah'
  | 'gamiyat'
  | 'debts'
  | 'bills';

export interface BottomNavConfig {
  mode: BottomNavLayoutMode;
  right1: BottomNavActionId;
  right2: BottomNavActionId;
  left1: BottomNavActionId;
  left2: BottomNavActionId;
}

export type MainTab = 'dashboard' | 'accounts' | 'add' | 'analytics' | 'more';

export type SubView =
  | 'main'
  | 'notifications'
  | 'transactions'
  | 'budgets'
  | 'bills'
  | 'debts'
  | 'savings'
  | 'gamiyat'
  | 'sadaqah'
  | 'reconciliation'
  | 'quick_actions'
  | 'categories'
  | 'import_export'
  | 'backup'
  | 'settings';

export type AccountType = 'cash' | 'bank' | 'ewallet' | 'credit_card' | 'custom';

export type AccountVisualGroup = 'cash' | 'bank_post' | 'cards' | 'wallets';
export type AccountPurpose = 'daily' | 'savings' | 'investment';
export type AccountIssuerCategory =
  | 'cash'
  | 'bank'
  | 'egypt_post'
  | 'telecom_wallet'
  | 'ewallet';
export type CardNetworkType =
  | 'visa'
  | 'mastercard'
  | 'meeza'
  | 'prepaid'
  | 'debit'
  | 'credit'
  | 'none';
export type CardPatternStyle = 'metallic' | 'gradient' | 'matte' | 'waves';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  customTypeName?: string;
  openingBalance: Piastres;
  color: string;
  icon: string;
  notes?: string;
  isArchived?: boolean;
  // Visual Cards & Wallets customization fields (optional for backwards compatibility)
  visualGroup?: AccountVisualGroup;
  purpose?: AccountPurpose;
  issuerCategory?: AccountIssuerCategory;
  issuerName?: string;
  phoneNumber?: string;
  cardNetwork?: CardNetworkType;
  last4Digits?: string;
  cardGradientId?: string;
  cardCustomColor?: string;
  cardPattern?: CardPatternStyle;
  createdAt: string;
  updatedAt: string;
}

export type TransactionKind =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'savings_contribution'
  | 'savings_withdrawal'
  | 'debt_lend'
  | 'debt_collect'
  | 'debt_borrow'
  | 'debt_repay'
  | 'gamiya_installment'
  | 'gamiya_payout'
  | 'sadaqah'
  | 'reconciliation_adjustment';

export type ReconciliationReason =
  | 'missing_expense'
  | 'missing_income'
  | 'refund'
  | 'withdrawal'
  | 'deposit'
  | 'other_explained'
  | 'unexplained';

export interface Transaction {
  id: string;
  kind: TransactionKind;
  amount: Piastres; // Always positive integer >= 0
  accountId: string;
  toAccountId?: string; // For transfer or savings_contribution with target account
  categoryId?: string;
  subcategoryId?: string;
  groupId?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  notes?: string;
  person?: string; // Beneficiary or payer name
  // Linked entity references for strict accounting integrity
  quickActionId?: string;
  quickActionSnapshot?: {
    name: string;
    icon: string;
    color: string;
    executionMode: 'immediate' | 'confirm';
    kind?: 'expense' | 'income' | 'transfer';
    defaultAmount?: Piastres;
    accountId?: string;
    toAccountId?: string;
    categoryId?: string;
    groupId?: string;
  };
  recurringBillId?: string;
  occurrenceKey?: string; // Duplicate prevention key e.g. billId:YYYY-MM-DD
  debtId?: string;
  savingsGoalId?: string;
  gamiyaId?: string;
  gamiyaInstallmentNumber?: number;
  sadaqahEntityId?: string;
  reconciliationId?: string;
  reconciliationReason?: ReconciliationReason;
  reconciliationDirection?: 'in' | 'out';
  importBatchId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SadaqahEntity {
  id: string;
  name: string;
  nameEn?: string;
  icon: string;
  color: string;
  defaultAmount?: Piastres;
  isPreset?: boolean;
  notes?: string;
  order?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategorySub {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'both';
  icon: string;
  color: string;
  subcategories: CategorySub[];
  order?: number;
  isDefault?: boolean;
}

export interface GroupItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  order?: number;
  isDefault?: boolean;
}

export type BudgetPeriodType = 'weekly' | 'monthly' | 'custom';
export type BudgetScopeType = 'category' | 'subcategory' | 'group' | 'multi';
export type BudgetMode = 'track' | 'cap';

export interface Budget {
  id: string;
  name: string;
  mode?: BudgetMode; // 'track' (متابعة واكتشاف المتوسط) | 'cap' (سقف صرف محدد)
  amount: Piastres;
  periodType: BudgetPeriodType;
  scopeType: BudgetScopeType;
  categoryId?: string;
  subcategoryId?: string;
  categoryIds?: string[];
  subcategoryIds?: string[];
  groupId?: string;
  manualTransactionIds?: string[];
  startDate?: string; // YYYY-MM-DD for custom
  endDate?: string; // YYYY-MM-DD for custom
  createdAt: string;
  updatedAt: string;
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
export type BillStatus = 'upcoming' | 'due' | 'overdue' | 'paid' | 'skipped';

export interface RecurringBill {
  id: string;
  title: string;
  kind: 'expense' | 'income' | 'transfer';
  amount: Piastres;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  groupId?: string;
  frequency: RecurrenceFrequency;
  customIntervalDays?: number;
  startDate: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  isBill: boolean;
  status: BillStatus;
  requireConfirmation: boolean; // Kept for backwards compatibility
  autoMode?: 'manual_confirm' | 'local_auto'; // Reminder only vs Local Auto-Record
  notes?: string;
  recordedOccurrences: string[]; // List of YYYY-MM-DD period keys already recorded
  lastRecordedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type DebtDirection = 'owed_to_me' | 'owed_by_me';

export interface DebtPaymentRecord {
  id: string;
  debtId: string;
  transactionId: string;
  amount: Piastres;
  date: string;
  accountId: string;
  notes?: string;
  createdAt: string;
}

export interface Debt {
  id: string;
  direction: DebtDirection;
  person: string;
  principalAmount: Piastres;
  remainingAmount: Piastres;
  accountId: string;
  dueDate?: string; // YYYY-MM-DD
  createdDate: string; // YYYY-MM-DD
  notes?: string;
  status: 'open' | 'partial' | 'settled';
  payments: DebtPaymentRecord[];
  initialTransactionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: Piastres;
  savedAmount: Piastres;
  targetDate?: string; // YYYY-MM-DD
  linkedAccountId?: string;
  color: string;
  icon: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuickAction {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: 'expense' | 'income' | 'transfer';
  defaultAmount: Piastres;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  groupId?: string;
  groupLabel?: string;
  order?: number;
  notes?: string;
  executionMode: 'immediate' | 'confirm';
  createdAt: string;
  updatedAt: string;
}

export type QuickActionRetroMode = 'future_only' | 'all_past' | 'date_range';

export interface ReconciliationAdjustmentItem {
  id: string;
  reason: ReconciliationReason;
  amount: Piastres;
  direction: 'in' | 'out';
  date?: string; // Optional specific past date for forgotten expenses/incomes
  categoryId?: string;
  groupId?: string;
  notes?: string;
  transactionId?: string;
}

export interface AccountReconciliation {
  id: string;
  accountId: string;
  date: string;
  expectedBalance: Piastres;
  actualBalance: Piastres;
  difference: Piastres; // actual - expected
  explainedTotal: Piastres; // sum of signed adjustments
  unexplainedDifference: Piastres; // remaining difference
  status: 'completed' | 'partial' | 'reversed';
  items: ReconciliationAdjustmentItem[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GamiyaInstallment {
  number: number; // 1-based installment index
  dueDate: string; // YYYY-MM-DD
  paid: boolean;
  paidDate?: string; // YYYY-MM-DD
  paidTime?: string; // HH:mm
  accountId?: string;
  transactionId?: string;
}

export interface Gamiya {
  id: string;
  name: string;
  installmentAmount: Piastres;
  totalMembers: number;
  payoutAmount: Piastres; // Total payout (auto = installmentAmount * totalMembers, or custom for half-shares)
  frequency: 'monthly' | 'weekly';
  startDate: string; // YYYY-MM-DD
  paymentDayOfMonth: number; // 1..31
  payoutTurn: number; // 1..totalMembers
  expectedPayoutDate: string; // YYYY-MM-DD
  status: 'active' | 'completed';
  payoutReceived: boolean;
  payoutReceivedDate?: string;
  payoutReceivedTime?: string;
  payoutAccountId?: string;
  payoutTransactionId?: string;
  notes?: string; // e.g., admin name
  installments: GamiyaInstallment[];
  createdAt: string;
  updatedAt: string;
}

export type NotificationCategory =
  | 'upcoming_bill'
  | 'overdue_bill'
  | 'debt_collection'
  | 'debt_repayment'
  | 'budget_warning'
  | 'budget_exceeded'
  | 'recurring_upcoming'
  | 'savings_milestone'
  | 'gamiya_installment_due'
  | 'gamiya_payout_due'
  | 'sadaqah_reminder'
  | 'reconciliation_pending'
  | 'backup_reminder'
  | 'import_warning';

export type NotificationPriority = 'high' | 'medium' | 'low';

export interface AppNotification {
  id: string;
  eventKey: string; // Deduplication key
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  description: string;
  date: string; // ISO string
  read: boolean;
  dismissed: boolean;
  resolved?: boolean;
  targetTab?: MainTab;
  targetSubView?: SubView;
  targetRecordId?: string;
}

export type DashboardSectionId =
  | 'summary_kpis'
  | 'sadaqah_card'
  | 'accounts_strip'
  | 'quick_actions'
  | 'charts'
  | 'budgets_bills_savings'
  | 'gamiyat'
  | 'recent_transactions';

export type LockableSectionId =
  | 'analytics'
  | 'settings'
  | 'accounts'
  | 'backup'
  | 'budgets'
  | 'debts';

export interface AppPreferences {
  id: 'user_preferences';
  userName?: string;
  namePromptDismissed?: boolean;
  themeMode: ThemeMode;
  accentTheme: AccentTheme;
  lastBackupAt?: string;
  demoMode: boolean;
  onboardingDismissed?: boolean;
  // Multi-tone localization & Onboarding
  language?: AppLanguage;
  arabicTone?: ArabicTone;
  englishTone?: EnglishTone;
  onboardingCompleted?: boolean;
  // UI & Navigation customization
  showHelpButtonInHeaders?: boolean;
  quickActionsLayout?: QuickActionsLayout;
  quickActionsPlacement?: QuickActionsPlacement;
  addButtonBehavior?: AddButtonBehavior;
  bottomNavConfig?: BottomNavConfig;
  sadaqahEnabled?: boolean;
  // Dashboard customization
  dashboardOrder?: DashboardSectionId[];
  hiddenDashboardSections?: DashboardSectionId[];
  // Privacy & Security
  privacyHideAmounts?: boolean;
  lockEnabled?: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  biometricEnabled?: boolean;
  biometricCredentialId?: string;
  protectedActions?: {
    revealAmounts?: boolean;
    editBalances?: boolean;
  };
  lockedSections?: LockableSectionId[];
  lockedAccountIds?: string[];
  // Interactive Audio & Critical Backup Reminder
  soundEnabled?: boolean;
  backupReminderDays?: number;
  backupSnoozedUntil?: string;
}

export interface BackupPayload {
  manifest: {
    appId: 'feloosy-pfm' | 'mizan-pfm';
    schemaVersion: number;
    createdAt: string;
    checksum: string;
    counts: Record<string, number>;
  };
  data: {
    accounts: Account[];
    transactions: Transaction[];
    categories: Category[];
    groups: GroupItem[];
    budgets: Budget[];
    recurringBills: RecurringBill[];
    debts: Debt[];
    savingsGoals: SavingsGoal[];
    gamiyat?: Gamiya[];
    sadaqahEntities?: SadaqahEntity[];
    quickActions: QuickAction[];
    reconciliations: AccountReconciliation[];
    notifications: AppNotification[];
    preferences: AppPreferences;
  };
}
