import type {
  Account,
  AccountReconciliation,
  AppNotification,
  AppPreferences,
  BackupPayload,
  BottomNavActionId,
  BottomNavConfig,
  Budget,
  Category,
  DashboardSectionId,
  Debt,
  Gamiya,
  GroupItem,
  QuickAction,
  RecurringBill,
  SadaqahEntity,
  SavingsGoal,
  Transaction,
} from '../types/finance';

const REAL_DB_NAME = 'mizan_finance_db';
const DEMO_DB_NAME = 'mizan_finance_demo_db';
const DEMO_FLAG_KEY = 'mizan_demo_mode_active';
const DB_VERSION = 3;

export const STORE_NAMES = [
  'accounts',
  'transactions',
  'categories',
  'groups',
  'budgets',
  'recurringBills',
  'debts',
  'savingsGoals',
  'gamiyat',
  'sadaqahEntities',
  'quickActions',
  'reconciliations',
  'notifications',
  'preferences',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;
let activeDbName =
  typeof localStorage !== 'undefined' && localStorage.getItem(DEMO_FLAG_KEY) === '1'
    ? DEMO_DB_NAME
    : REAL_DB_NAME;

export function isDemoModeActive(): boolean {
  return activeDbName === DEMO_DB_NAME;
}

export async function setDatabaseDemoMode(enabled: boolean): Promise<void> {
  const nextName = enabled ? DEMO_DB_NAME : REAL_DB_NAME;
  if (typeof localStorage !== 'undefined') {
    if (enabled) localStorage.setItem(DEMO_FLAG_KEY, '1');
    else localStorage.removeItem(DEMO_FLAG_KEY);
  }
  if (activeDbName !== nextName) {
    if (dbPromise) {
      try {
        const db = await dbPromise;
        db.close();
      } catch {
        // ignore close error
      }
    }
    dbPromise = null;
    activeDbName = nextName;
  }
}

export function openFinanceDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(activeDbName, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('accounts')) {
        db.createObjectStore('accounts', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('transactions')) {
        const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
        txStore.createIndex('by_date', 'date', { unique: false });
        txStore.createIndex('by_account', 'accountId', { unique: false });
      }
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('groups')) {
        db.createObjectStore('groups', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('budgets')) {
        db.createObjectStore('budgets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('recurringBills')) {
        db.createObjectStore('recurringBills', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('debts')) {
        db.createObjectStore('debts', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('savingsGoals')) {
        db.createObjectStore('savingsGoals', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('gamiyat')) {
        db.createObjectStore('gamiyat', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sadaqahEntities')) {
        db.createObjectStore('sadaqahEntities', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('quickActions')) {
        db.createObjectStore('quickActions', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('reconciliations')) {
        db.createObjectStore('reconciliations', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('notifications')) {
        db.createObjectStore('notifications', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('preferences')) {
        db.createObjectStore('preferences', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('ما قدرناش نفتح قاعدة البيانات المحلية على جهازك'));
    };
  });

  return dbPromise;
}

export async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openFinanceDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result || []) as T[]);
    req.onerror = () => reject(req.error);
  });
}

export async function putItemInStore<T>(storeName: StoreName, item: T): Promise<void> {
  const db = await openFinanceDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function putManyInStore<T>(storeName: StoreName, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openFinanceDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteItemFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openFinanceDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface FullDatabaseSnapshot {
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  groups: GroupItem[];
  budgets: Budget[];
  recurringBills: RecurringBill[];
  debts: Debt[];
  savingsGoals: SavingsGoal[];
  gamiyat: Gamiya[];
  sadaqahEntities: SadaqahEntity[];
  quickActions: QuickAction[];
  reconciliations: AccountReconciliation[];
  notifications: AppNotification[];
  preferences: AppPreferences;
}

export function normalizeBudget(b: Budget): Budget {
  const mode = b.mode || (b.amount > 0 ? 'cap' : 'track');
  const categoryIds = Array.isArray(b.categoryIds)
    ? b.categoryIds
    : b.scopeType === 'category' && b.categoryId
      ? [b.categoryId]
      : [];
  const subcategoryIds = Array.isArray(b.subcategoryIds)
    ? b.subcategoryIds
    : b.scopeType === 'subcategory' && b.subcategoryId
      ? [b.subcategoryId]
      : [];
  const manualTransactionIds = Array.isArray(b.manualTransactionIds)
    ? Array.from(new Set(b.manualTransactionIds))
    : [];

  return {
    ...b,
    mode,
    amount: Math.max(0, Math.trunc(b.amount || 0)),
    categoryIds,
    subcategoryIds,
    manualTransactionIds,
  };
}

export const DEFAULT_DASHBOARD_ORDER: DashboardSectionId[] = [
  'summary_kpis',
  'sadaqah_card',
  'accounts_strip',
  'quick_actions',
  'charts',
  'budgets_bills_savings',
  'gamiyat',
  'recent_transactions',
];

export const VALID_BOTTOM_NAV_ACTIONS: BottomNavActionId[] = [
  'transactions',
  'quick_search',
  'quick_actions',
  'budgets',
  'accounts',
  'analytics',
  'sadaqah',
  'gamiyat',
  'debts',
  'bills',
];

export const DEFAULT_BOTTOM_NAV_CONFIG: BottomNavConfig = {
  mode: '5',
  right1: 'transactions',
  right2: 'accounts',
  left1: 'quick_search',
  left2: 'analytics',
};

export const DEFAULT_PREFERENCES: AppPreferences = {
  id: 'user_preferences',
  themeMode: 'system',
  accentTheme: 'green',
  demoMode: false,
  language: 'ar',
  arabicTone: 'eg',
  englishTone: 'casual',
  onboardingCompleted: false,
  showHelpButtonInHeaders: true,
  quickActionsLayout: 'horizontal',
  quickActionsPlacement: 'dashboard',
  addButtonBehavior: 'direct_add',
  bottomNavConfig: { ...DEFAULT_BOTTOM_NAV_CONFIG },
  sadaqahEnabled: false,
  dashboardOrder: [...DEFAULT_DASHBOARD_ORDER],
  hiddenDashboardSections: [],
  privacyHideAmounts: false,
  lockEnabled: false,
  biometricEnabled: false,
  protectedActions: {
    revealAmounts: true,
    editBalances: true,
  },
  lockedSections: [],
  lockedAccountIds: [],
  soundEnabled: true,
  backupReminderDays: 7,
};

export function normalizePreferences(raw?: Partial<AppPreferences>): AppPreferences {
  const merged: AppPreferences = {
    ...DEFAULT_PREFERENCES,
    ...(raw || {}),
    id: 'user_preferences',
  };

  merged.language = merged.language === 'en' ? 'en' : 'ar';
  merged.arabicTone = merged.arabicTone === 'msa' ? 'msa' : 'eg';
  merged.englishTone = merged.englishTone === 'formal' ? 'formal' : 'casual';
  merged.onboardingCompleted =
    typeof raw?.onboardingCompleted === 'boolean'
      ? raw.onboardingCompleted
      : Boolean(raw?.namePromptDismissed);
  merged.showHelpButtonInHeaders = merged.showHelpButtonInHeaders !== false;
  merged.quickActionsLayout = merged.quickActionsLayout || 'horizontal';
  merged.quickActionsPlacement = merged.quickActionsPlacement || 'dashboard';
  merged.addButtonBehavior = merged.addButtonBehavior === 'quick_menu' ? 'quick_menu' : 'direct_add';
  const rawNav = raw?.bottomNavConfig;
  const fallbackRight1: BottomNavActionId =
    merged.quickActionsPlacement === 'bottom_nav'
      ? 'quick_actions'
      : DEFAULT_BOTTOM_NAV_CONFIG.right1;
  const pickAction = (val: unknown, fallback: BottomNavActionId): BottomNavActionId =>
    typeof val === 'string' && VALID_BOTTOM_NAV_ACTIONS.includes(val as BottomNavActionId)
      ? (val as BottomNavActionId)
      : fallback;
  merged.bottomNavConfig = {
    mode: rawNav?.mode === '7' ? '7' : '5',
    right1: pickAction(rawNav?.right1, fallbackRight1),
    right2: pickAction(rawNav?.right2, DEFAULT_BOTTOM_NAV_CONFIG.right2),
    left1: pickAction(rawNav?.left1, DEFAULT_BOTTOM_NAV_CONFIG.left1),
    left2: pickAction(rawNav?.left2, DEFAULT_BOTTOM_NAV_CONFIG.left2),
  };
  merged.sadaqahEnabled = Boolean(merged.sadaqahEnabled);

  const validOrder = (Array.isArray(merged.dashboardOrder) ? merged.dashboardOrder : []).filter(
    (id): id is DashboardSectionId => DEFAULT_DASHBOARD_ORDER.includes(id)
  );
  for (const defId of DEFAULT_DASHBOARD_ORDER) {
    if (!validOrder.includes(defId)) validOrder.push(defId);
  }
  merged.dashboardOrder = validOrder;

  merged.hiddenDashboardSections = Array.isArray(merged.hiddenDashboardSections)
    ? merged.hiddenDashboardSections.filter((id): id is DashboardSectionId =>
        DEFAULT_DASHBOARD_ORDER.includes(id)
      )
    : [];

  merged.lockedSections = Array.isArray(merged.lockedSections) ? merged.lockedSections : [];
  merged.lockedAccountIds = Array.isArray(merged.lockedAccountIds) ? merged.lockedAccountIds : [];
  merged.protectedActions = {
    revealAmounts: merged.protectedActions?.revealAmounts ?? true,
    editBalances: merged.protectedActions?.editBalances ?? true,
  };
  merged.soundEnabled = merged.soundEnabled !== false;
  merged.backupReminderDays =
    typeof merged.backupReminderDays === 'number' && merged.backupReminderDays >= 1
      ? Math.min(365, Math.trunc(merged.backupReminderDays))
      : 7;

  return merged;
}

export const DEFAULT_SADAQAH_ENTITIES: SadaqahEntity[] = [
  {
    id: 'sad_bait_zakat',
    name: 'بيت الزكاة والصدقات المصري',
    nameEn: 'Egyptian Zakat & Charity House',
    icon: 'moon-star',
    color: '#b45309',
    defaultAmount: 10000,
    isPreset: true,
    order: 0,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'sad_resala',
    name: 'جمعية رسالة للأعمال الخيرية',
    nameEn: 'Resala Charity Organization',
    icon: 'hand-heart',
    color: '#2563eb',
    defaultAmount: 5000,
    isPreset: true,
    order: 1,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'sad_magdi_yacoub',
    name: 'مؤسسة مجدي يعقوب للقلب',
    nameEn: 'Magdi Yacoub Heart Foundation',
    icon: 'heart-pulse',
    color: '#dc2626',
    defaultAmount: 10000,
    isPreset: true,
    order: 2,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'sad_57357',
    name: 'مستشفى 57357 لسرطان الأطفال',
    nameEn: "57357 Children's Cancer Hospital",
    icon: 'hospital',
    color: '#059669',
    defaultAmount: 10000,
    isPreset: true,
    order: 3,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 'sad_food_bank',
    name: 'بنك الطعام المصري',
    nameEn: 'Egyptian Food Bank',
    icon: 'utensils-crossed',
    color: '#d97706',
    defaultAmount: 5000,
    isPreset: true,
    order: 4,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_GROUPS: GroupItem[] = [
  { id: 'grp_home', name: 'البيت', icon: 'home', color: '#0f766e', order: 0, isDefault: true },
  { id: 'grp_work', name: 'الشغل', icon: 'briefcase', color: '#2563eb', order: 1, isDefault: true },
  { id: 'grp_personal', name: 'شخصي', icon: 'user', color: '#7c3aed', order: 2, isDefault: true },
  { id: 'grp_transport', name: 'مواصلات', icon: 'car', color: '#d97706', order: 3, isDefault: true },
  { id: 'grp_food', name: 'أكل وشرب', icon: 'utensils', color: '#dc2626', order: 4, isDefault: true },
  { id: 'grp_health', name: 'صحة', icon: 'heart', color: '#e11d48', order: 5, isDefault: true },
  { id: 'grp_education', name: 'تعليم', icon: 'book', color: '#0284c7', order: 6, isDefault: true },
  { id: 'grp_other', name: 'حاجات تانية', icon: 'layers', color: '#64748b', order: 7, isDefault: true },
];

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat_food',
    name: 'أكل وشرب',
    type: 'expense',
    icon: 'utensils',
    color: '#e11d48',
    order: 0,
    isDefault: true,
    subcategories: [
      { id: 'sub_groceries', name: 'سوبرماركت وطلبات البيت' },
      { id: 'sub_restaurants', name: 'مطاعم وكافيهات' },
      { id: 'sub_delivery', name: 'دليفري' },
    ],
  },
  {
    id: 'cat_housing',
    name: 'سكن وفواتير',
    type: 'expense',
    icon: 'home',
    color: '#0f766e',
    order: 1,
    isDefault: true,
    subcategories: [
      { id: 'sub_rent', name: 'إيجار' },
      { id: 'sub_electricity', name: 'كهرباء ومياه وغاز' },
      { id: 'sub_internet', name: 'إنترنت وموبايل' },
      { id: 'sub_cleaning', name: 'منظفات' },
    ],
  },
  {
    id: 'cat_transport',
    name: 'مواصلات وبنزين',
    type: 'expense',
    icon: 'car',
    color: '#d97706',
    order: 2,
    isDefault: true,
    subcategories: [
      { id: 'sub_fuel', name: 'بنزين' },
      { id: 'sub_rideshare', name: 'مواصلات وتوصيل' },
      { id: 'sub_maintenance', name: 'صيانة' },
    ],
  },
  {
    id: 'cat_health',
    name: 'صحة وعلاج',
    type: 'expense',
    icon: 'heart',
    color: '#db2777',
    order: 3,
    isDefault: true,
    subcategories: [
      { id: 'sub_doctor', name: 'دكتور وتحاليل' },
      { id: 'sub_pharmacy', name: 'أدوية وصيدلية' },
    ],
  },
  {
    id: 'cat_education',
    name: 'تعليم وكورسات',
    type: 'expense',
    icon: 'book',
    color: '#0284c7',
    order: 4,
    isDefault: true,
    subcategories: [
      { id: 'sub_courses', name: 'كورسات وكتب' },
      { id: 'sub_tuition', name: 'مصاريف دراسة' },
    ],
  },
  {
    id: 'cat_shopping',
    name: 'لبس ومشتريات',
    type: 'expense',
    icon: 'shopping-bag',
    color: '#7c3aed',
    order: 5,
    isDefault: true,
    subcategories: [
      { id: 'sub_clothes', name: 'هدوم' },
      { id: 'sub_electronics', name: 'أجهزة وإلكترونيات' },
    ],
  },
  {
    id: 'cat_other_exp',
    name: 'مصاريف تانية',
    type: 'expense',
    icon: 'layers',
    color: '#64748b',
    order: 6,
    isDefault: true,
    subcategories: [{ id: 'sub_misc_exp', name: 'متنوع' }],
  },
  {
    id: 'cat_salary',
    name: 'مرتب ودخل شغل',
    type: 'income',
    icon: 'briefcase',
    color: '#059669',
    order: 7,
    isDefault: true,
    subcategories: [
      { id: 'sub_monthly_salary', name: 'مرتب شهري' },
      { id: 'sub_bonus', name: 'حوافز ومكافآت' },
    ],
  },
  {
    id: 'cat_freelance',
    name: 'شغل حر ومشاريع',
    type: 'income',
    icon: 'laptop',
    color: '#0d9488',
    order: 8,
    isDefault: true,
    subcategories: [{ id: 'sub_consulting', name: 'مشاريع واستشارات' }],
  },
  {
    id: 'cat_other_inc',
    name: 'دخل تاني',
    type: 'income',
    icon: 'coins',
    color: '#16a34a',
    order: 9,
    isDefault: true,
    subcategories: [{ id: 'sub_gift_inc', name: 'هدايا وعوائد' }],
  },
];

export async function loadSnapshot(): Promise<FullDatabaseSnapshot> {
  const [
    accounts,
    transactions,
    categories,
    groups,
    budgets,
    recurringBills,
    debts,
    savingsGoals,
    gamiyat,
    sadaqahEntities,
    quickActions,
    reconciliations,
    notifications,
    prefsList,
  ] = await Promise.all([
    getAllFromStore<Account>('accounts'),
    getAllFromStore<Transaction>('transactions'),
    getAllFromStore<Category>('categories'),
    getAllFromStore<GroupItem>('groups'),
    getAllFromStore<Budget>('budgets'),
    getAllFromStore<RecurringBill>('recurringBills'),
    getAllFromStore<Debt>('debts'),
    getAllFromStore<SavingsGoal>('savingsGoals'),
    getAllFromStore<Gamiya>('gamiyat'),
    getAllFromStore<SadaqahEntity>('sadaqahEntities'),
    getAllFromStore<QuickAction>('quickActions'),
    getAllFromStore<AccountReconciliation>('reconciliations'),
    getAllFromStore<AppNotification>('notifications'),
    getAllFromStore<AppPreferences>('preferences'),
  ]);

  let finalCategories = categories;
  let finalGroups = groups;
  let finalSadaqah = sadaqahEntities;
  const finalPrefs = normalizePreferences(prefsList[0]);

  if (finalCategories.length === 0) {
    finalCategories = DEFAULT_CATEGORIES;
    await putManyInStore('categories', finalCategories);
  }
  if (finalGroups.length === 0) {
    finalGroups = DEFAULT_GROUPS;
    await putManyInStore('groups', finalGroups);
  }
  if (finalSadaqah.length === 0) {
    finalSadaqah = DEFAULT_SADAQAH_ENTITIES;
    await putManyInStore('sadaqahEntities', finalSadaqah);
  }
  if (!prefsList[0]) {
    await putItemInStore('preferences', finalPrefs);
  }

  // Smooth non-destructive migration for existing budgets
  let budgetsChanged = false;
  const finalBudgets = budgets.map((b) => {
    const normalized = normalizeBudget(b);
    if (
      b.mode !== normalized.mode ||
      !Array.isArray(b.categoryIds) ||
      !Array.isArray(b.subcategoryIds) ||
      !Array.isArray(b.manualTransactionIds)
    ) {
      budgetsChanged = true;
    }
    return normalized;
  });
  if (budgetsChanged && finalBudgets.length > 0) {
    await putManyInStore('budgets', finalBudgets);
  }

  finalCategories = [...finalCategories].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  finalGroups = [...finalGroups].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  finalSadaqah = [...finalSadaqah].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const sortedQuickActions = [...quickActions].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  return {
    accounts,
    transactions,
    categories: finalCategories,
    groups: finalGroups,
    budgets: finalBudgets,
    recurringBills,
    debts,
    savingsGoals,
    gamiyat,
    sadaqahEntities: finalSadaqah,
    quickActions: sortedQuickActions,
    reconciliations,
    notifications,
    preferences: finalPrefs,
  };
}

export async function replaceAllDataAtomically(data: BackupPayload['data']): Promise<void> {
  const db = await openFinanceDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...STORE_NAMES], 'readwrite');

    const mapData: Record<StoreName, unknown[]> = {
      accounts: data.accounts,
      transactions: data.transactions,
      categories: data.categories.length ? data.categories : DEFAULT_CATEGORIES,
      groups: data.groups.length ? data.groups : DEFAULT_GROUPS,
      budgets: (data.budgets || []).map(normalizeBudget),
      recurringBills: data.recurringBills,
      debts: data.debts,
      savingsGoals: data.savingsGoals,
      gamiyat: data.gamiyat || [],
      sadaqahEntities:
        data.sadaqahEntities && data.sadaqahEntities.length > 0
          ? data.sadaqahEntities
          : DEFAULT_SADAQAH_ENTITIES,
      quickActions: data.quickActions,
      reconciliations: data.reconciliations,
      notifications: data.notifications,
      preferences: [normalizePreferences(data.preferences)],
    };

    for (const storeName of STORE_NAMES) {
      const store = tx.objectStore(storeName);
      store.clear();
      for (const item of mapData[storeName]) {
        store.put(item);
      }
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('حصل مشكلة أثناء استرجاع البيانات في قاعدة البيانات'));
  });
}

export interface UndoableStoresSlice {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  recurringBills: RecurringBill[];
  debts: Debt[];
  savingsGoals: SavingsGoal[];
  gamiyat: Gamiya[];
  sadaqahEntities: SadaqahEntity[];
  quickActions: QuickAction[];
  reconciliations: AccountReconciliation[];
}

export async function replaceUndoableStoresAtomically(slice: UndoableStoresSlice): Promise<void> {
  const db = await openFinanceDB();
  const stores: Array<keyof UndoableStoresSlice> = [
    'accounts',
    'transactions',
    'budgets',
    'recurringBills',
    'debts',
    'savingsGoals',
    'gamiyat',
    'sadaqahEntities',
    'quickActions',
    'reconciliations',
  ];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    for (const storeName of stores) {
      const store = tx.objectStore(storeName);
      store.clear();
      for (const item of slice[storeName]) {
        store.put(item);
      }
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('تعذر تطبيق التراجع في قاعدة البيانات'));
  });
}

export async function clearAllUserDataExceptDefaults(): Promise<void> {
  await replaceAllDataAtomically({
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
    preferences: { ...DEFAULT_PREFERENCES },
  });
}

/** Deterministic SHA-256 checksum for backup integrity verification */
export async function computeChecksum(obj: unknown): Promise<string> {
  const json = JSON.stringify(obj);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(json);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    const c = json.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function createVerifiedBackupPayload(snapshot: FullDatabaseSnapshot): Promise<BackupPayload> {
  const data: BackupPayload['data'] = {
    accounts: snapshot.accounts,
    transactions: snapshot.transactions,
    categories: snapshot.categories,
    groups: snapshot.groups,
    budgets: snapshot.budgets,
    recurringBills: snapshot.recurringBills,
    debts: snapshot.debts,
    savingsGoals: snapshot.savingsGoals,
    gamiyat: snapshot.gamiyat,
    sadaqahEntities: snapshot.sadaqahEntities,
    quickActions: snapshot.quickActions,
    reconciliations: snapshot.reconciliations,
    notifications: snapshot.notifications,
    preferences: {
      ...snapshot.preferences,
      lastBackupAt: new Date().toISOString(),
    },
  };

  const checksum = await computeChecksum(data);
  const counts: Record<string, number> = {
    accounts: data.accounts.length,
    transactions: data.transactions.length,
    categories: data.categories.length,
    groups: data.groups.length,
    budgets: data.budgets.length,
    recurringBills: data.recurringBills.length,
    debts: data.debts.length,
    savingsGoals: data.savingsGoals.length,
    gamiyat: data.gamiyat?.length || 0,
    sadaqahEntities: data.sadaqahEntities?.length || 0,
    quickActions: data.quickActions.length,
    reconciliations: data.reconciliations.length,
    notifications: data.notifications.length,
  };

  return {
    manifest: {
      appId: 'feloosy-pfm',
      schemaVersion: DB_VERSION,
      createdAt: data.preferences.lastBackupAt!,
      checksum,
      counts,
    },
    data,
  };
}

export async function verifyBackupPayload(
  raw: unknown
): Promise<{ valid: true; payload: BackupPayload } | { valid: false; error: string }> {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'ملف النسخة الاحتياطية ده بايظ أو مش سليم.' };
  }
  const candidate = raw as Partial<BackupPayload>;
  if (!candidate.manifest || !candidate.data) {
    return { valid: false, error: 'بيانات الملف ناقصة (manifest أو data مش موجودين).' };
  }
  if (candidate.manifest.appId !== 'feloosy-pfm' && candidate.manifest.appId !== 'mizan-pfm') {
    return { valid: false, error: 'الملف ده مش بتاع تطبيق فلوسي.' };
  }
  if (typeof candidate.manifest.checksum !== 'string') {
    return { valid: false, error: 'توقيع التحقق من سلامة الملف (Checksum) مش موجود.' };
  }

  const requiredArrays: (keyof BackupPayload['data'])[] = [
    'accounts',
    'transactions',
    'categories',
    'groups',
    'budgets',
    'recurringBills',
    'debts',
    'savingsGoals',
    'quickActions',
    'reconciliations',
    'notifications',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(candidate.data[key])) {
      return { valid: false, error: `القسم (${key}) ناقص أو مش مظبوط جوه الملف.` };
    }
  }
  if (candidate.data.gamiyat !== undefined && !Array.isArray(candidate.data.gamiyat)) {
    return { valid: false, error: 'قسم (gamiyat) مش مظبوط جوه الملف.' };
  }
  if (
    candidate.data.sadaqahEntities !== undefined &&
    !Array.isArray(candidate.data.sadaqahEntities)
  ) {
    return { valid: false, error: 'قسم (sadaqahEntities) مش مظبوط جوه الملف.' };
  }

  const expectedChecksum = await computeChecksum(candidate.data);
  if (expectedChecksum !== candidate.manifest.checksum) {
    return {
      valid: false,
      error: 'فشل فحص سلامة البيانات: الملف اتعدل أو بايظ (Checksum mismatch).',
    };
  }

  return { valid: true, payload: candidate as BackupPayload };
}
