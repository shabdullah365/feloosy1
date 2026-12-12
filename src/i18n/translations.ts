import type { AppLanguage, ArabicTone, EnglishTone, LocaleToneKey } from '../types/finance';

export interface QuadCopy {
  'ar-eg': string;
  'ar-msa': string;
  'en-casual': string;
  'en-formal': string;
}

export function resolveLocaleTone(
  language?: AppLanguage,
  arabicTone?: ArabicTone,
  englishTone?: EnglishTone
): LocaleToneKey {
  if (language === 'en') {
    return englishTone === 'formal' ? 'en-formal' : 'en-casual';
  }
  return arabicTone === 'msa' ? 'ar-msa' : 'ar-eg';
}

export const TRANSLATIONS = {
  appName: {
    'ar-eg': 'فلوسي',
    'ar-msa': 'فلوسي',
    'en-casual': 'Feloosy',
    'en-formal': 'Feloosy',
  },
  appTagline: {
    'ar-eg': 'مساعدك المالي الشخصي على جهازك',
    'ar-msa': 'إدارة شؤونك المالية الشخصية بأمان على جهازك',
    'en-casual': 'Your offline-first personal money companion',
    'en-formal': 'Offline-first personal financial management',
  },
  currency: {
    'ar-eg': 'ج.م',
    'ar-msa': 'ج.م',
    'en-casual': 'EGP',
    'en-formal': 'EGP',
  },
  loadingData: {
    'ar-eg': 'بنجهز بياناتك...',
    'ar-msa': 'جارٍ تحميل البيانات...',
    'en-casual': 'Getting your money ready...',
    'en-formal': 'Loading financial ledger...',
  },

  // Navigation & Header
  navDashboard: {
    'ar-eg': 'الرئيسية',
    'ar-msa': 'الرئيسية',
    'en-casual': 'Home',
    'en-formal': 'Dashboard',
  },
  navAccounts: {
    'ar-eg': 'الحسابات',
    'ar-msa': 'الحسابات',
    'en-casual': 'Accounts',
    'en-formal': 'Accounts',
  },
  navAdd: {
    'ar-eg': 'سجّل',
    'ar-msa': 'إضافة',
    'en-casual': 'Add',
    'en-formal': 'Record',
  },
  navQuickActions: {
    'ar-eg': 'السريعة',
    'ar-msa': 'السريعة',
    'en-casual': 'Quick',
    'en-formal': 'Quick',
  },
  navAnalytics: {
    'ar-eg': 'التحليلات',
    'ar-msa': 'التحليلات',
    'en-casual': 'Stats',
    'en-formal': 'Analytics',
  },
  navMore: {
    'ar-eg': 'المزيد',
    'ar-msa': 'المزيد',
    'en-casual': 'More',
    'en-formal': 'More',
  },
  back: {
    'ar-eg': 'رجوع',
    'ar-msa': 'رجوع',
    'en-casual': 'Back',
    'en-formal': 'Back',
  },
  undo: {
    'ar-eg': 'تراجع',
    'ar-msa': 'تراجع',
    'en-casual': 'Undo',
    'en-formal': 'Undo',
  },
  instantUndo: {
    'ar-eg': 'تراجع فوري',
    'ar-msa': 'تراجع فوري',
    'en-casual': 'Undo now',
    'en-formal': 'Instant Undo',
  },
  redo: {
    'ar-eg': 'إعادة',
    'ar-msa': 'إعادة',
    'en-casual': 'Redo',
    'en-formal': 'Redo',
  },
  offlineBadge: {
    'ar-eg': 'من غير نت',
    'ar-msa': 'دون اتصال',
    'en-casual': 'Offline',
    'en-formal': 'Offline Mode',
  },
  demoExit: {
    'ar-eg': 'تجريبي · خروج',
    'ar-msa': 'تجريبي · إنهاء',
    'en-casual': 'Demo · Exit',
    'en-formal': 'Demo · Exit',
  },
  helpButton: {
    'ar-eg': 'شرح الصفحة',
    'ar-msa': 'دليل الصفحة',
    'en-casual': 'Page Guide',
    'en-formal': 'Page Help',
  },
  notifications: {
    'ar-eg': 'الإشعارات',
    'ar-msa': 'مركز الإشعارات',
    'en-casual': 'Alerts',
    'en-formal': 'Notifications',
  },
  installApp: {
    'ar-eg': 'ثبّت التطبيق',
    'ar-msa': 'تثبيت التطبيق',
    'en-casual': 'Install App',
    'en-formal': 'Install Application',
  },
  hideAmounts: {
    'ar-eg': 'إخفاء الأرقام للخصوصية',
    'ar-msa': 'إخفاء الأرصدة للخصوصية',
    'en-casual': 'Hide money amounts',
    'en-formal': 'Mask financial amounts',
  },
  showAmounts: {
    'ar-eg': 'إظهار الأرقام والمبالغ',
    'ar-msa': 'إظهار الأرصدة والمبالغ',
    'en-casual': 'Show money amounts',
    'en-formal': 'Reveal financial amounts',
  },

  // SubView Titles
  titleTransactions: {
    'ar-eg': 'سجل المعاملات',
    'ar-msa': 'سجل المعاملات المالية',
    'en-casual': 'Transactions',
    'en-formal': 'Transaction Ledger',
  },
  titleBudgets: {
    'ar-eg': 'الميزانيات',
    'ar-msa': 'الميزانيات والتخصيص',
    'en-casual': 'Budgets',
    'en-formal': 'Budget Management',
  },
  titleBills: {
    'ar-eg': 'الفواتير والالتزامات',
    'ar-msa': 'الفواتير والالتزامات المتكررة',
    'en-casual': 'Bills & Recurring',
    'en-formal': 'Recurring Bills & Commitments',
  },
  titleDebts: {
    'ar-eg': 'الديون والسلف',
    'ar-msa': 'الديون والمستحقات',
    'en-casual': 'Debts & Loans',
    'en-formal': 'Debts & Receivables',
  },
  titleSavings: {
    'ar-eg': 'الأهداف والادخار',
    'ar-msa': 'أهداف الادخار',
    'en-casual': 'Savings Goals',
    'en-formal': 'Savings Objectives',
  },
  titleGamiyat: {
    'ar-eg': 'الجمعيات المالية',
    'ar-msa': 'إدارة الجمعيات المالية',
    'en-casual': 'Savings Circles',
    'en-formal': 'Rotating Savings Groups',
  },
  titleSadaqah: {
    'ar-eg': 'محفظة الصدقات',
    'ar-msa': 'محفظة الصدقات والتبرعات',
    'en-casual': 'Sadaqah Wallet',
    'en-formal': 'Charity & Sadaqah Portfolio',
  },
  titleReconciliation: {
    'ar-eg': 'مطابقة الرصيد',
    'ar-msa': 'تسوية ومطابقة الرصيد',
    'en-casual': 'Balance Check',
    'en-formal': 'Account Reconciliation',
  },
  titleQuickActions: {
    'ar-eg': 'الأزرار السريعة',
    'ar-msa': 'الأزرار السريعة الذكية',
    'en-casual': 'Quick Actions',
    'en-formal': 'Smart Quick Actions',
  },
  titleCategories: {
    'ar-eg': 'البنود والسياقات',
    'ar-msa': 'التصنيفات والمجموعات',
    'en-casual': 'Categories & Contexts',
    'en-formal': 'Categories & Context Groups',
  },
  titleImportExport: {
    'ar-eg': 'تصدير واستيراد',
    'ar-msa': 'تصدير واستيراد البيانات',
    'en-casual': 'Import & Export',
    'en-formal': 'Data Import & Export',
  },
  titleBackup: {
    'ar-eg': 'النسخ الاحتياطي',
    'ar-msa': 'النسخ الاحتياطي والاستعادة',
    'en-casual': 'Backup & Restore',
    'en-formal': 'Backup & Recovery',
  },
  titleSettings: {
    'ar-eg': 'الإعدادات والتخصيص',
    'ar-msa': 'الإعدادات والتخصيص',
    'en-casual': 'Settings',
    'en-formal': 'System Preferences',
  },

  // Common Buttons & Labels
  save: {
    'ar-eg': 'حفظ',
    'ar-msa': 'حفظ',
    'en-casual': 'Save',
    'en-formal': 'Save',
  },
  cancel: {
    'ar-eg': 'إلغاء',
    'ar-msa': 'إلغاء',
    'en-casual': 'Cancel',
    'en-formal': 'Cancel',
  },
  close: {
    'ar-eg': 'إغلاق',
    'ar-msa': 'إغلاق',
    'en-casual': 'Close',
    'en-formal': 'Close',
  },
  edit: {
    'ar-eg': 'تعديل',
    'ar-msa': 'تعديل',
    'en-casual': 'Edit',
    'en-formal': 'Edit',
  },
  delete: {
    'ar-eg': 'حذف',
    'ar-msa': 'حذف',
    'en-casual': 'Delete',
    'en-formal': 'Delete',
  },
  all: {
    'ar-eg': 'الكل',
    'ar-msa': 'الكل',
    'en-casual': 'All',
    'en-formal': 'All',
  },
  search: {
    'ar-eg': 'بحث...',
    'ar-msa': 'ابحث هنا...',
    'en-casual': 'Search...',
    'en-formal': 'Search...',
  },
  amount: {
    'ar-eg': 'المبلغ',
    'ar-msa': 'المبلغ',
    'en-casual': 'Amount',
    'en-formal': 'Amount',
  },
  account: {
    'ar-eg': 'الحساب',
    'ar-msa': 'الحساب',
    'en-casual': 'Account',
    'en-formal': 'Account',
  },
  date: {
    'ar-eg': 'التاريخ',
    'ar-msa': 'التاريخ',
    'en-casual': 'Date',
    'en-formal': 'Date',
  },
  notes: {
    'ar-eg': 'ملاحظات',
    'ar-msa': 'ملاحظات',
    'en-casual': 'Notes',
    'en-formal': 'Notes',
  },
  iconLabel: {
    'ar-eg': 'الأيقونة',
    'ar-msa': 'الأيقونة',
    'en-casual': 'Icon',
    'en-formal': 'Icon',
  },
  colorLabel: {
    'ar-eg': 'اللون',
    'ar-msa': 'اللون',
    'en-casual': 'Color',
    'en-formal': 'Color',
  },
  pickIconTitle: {
    'ar-eg': 'اختار أيقونة ولون',
    'ar-msa': 'اختر أيقونةً ولوناً',
    'en-casual': 'Pick an icon & color',
    'en-formal': 'Select Icon & Color',
  },
  searchIconsPlaceholder: {
    'ar-eg': 'دوّر على أيقونة (أكل، بنك، عربية، صدقة...)',
    'ar-msa': 'ابحث عن أيقونة (طعام، مصرف، سيارة، صدقة...)',
    'en-casual': 'Search icons (coffee, bank, car, charity...)',
    'en-formal': 'Search icon library...',
  },

  // Onboarding
  onboardingChooseLang: {
    'ar-eg': 'اختار اللغة وأسلوب الكلام',
    'ar-msa': 'اختر اللغة والأسلوب اللغوي المفضل',
    'en-casual': 'Pick your language & vibe',
    'en-formal': 'Select Language & Communication Tone',
  },
  onboardingNamePrompt: {
    'ar-eg': 'نحب نناديك بإيه؟ (اختياري)',
    'ar-msa': 'ما الاسم الذي تفضل أن نخاطبك به؟ (اختياري)',
    'en-casual': 'What should we call you? (optional)',
    'en-formal': 'Preferred Display Name (Optional)',
  },
  onboardingNamePlaceholder: {
    'ar-eg': 'مثلاً: أحمد، سارة، يا بطل...',
    'ar-msa': 'مثال: أحمد، سارة...',
    'en-casual': 'e.g. Alex, Sara, Sam...',
    'en-formal': 'e.g. Dr. Ahmed, Sara...',
  },
  onboardingSkip: {
    'ar-eg': 'تخطي',
    'ar-msa': 'تخطي',
    'en-casual': 'Skip',
    'en-formal': 'Skip Tour',
  },
  onboardingNext: {
    'ar-eg': 'التالي',
    'ar-msa': 'التالي',
    'en-casual': 'Next',
    'en-formal': 'Next',
  },
  onboardingPrev: {
    'ar-eg': 'اللي فات',
    'ar-msa': 'السابق',
    'en-casual': 'Back',
    'en-formal': 'Previous',
  },
  onboardingStart: {
    'ar-eg': 'ابدأ الاستخدام',
    'ar-msa': 'ابدأ الاستخدام الآن',
    'en-casual': 'Start Using Feloosy',
    'en-formal': 'Begin Using Application',
  },
  onboardingTourReplay: {
    'ar-eg': 'اشرح لي التطبيق باختصار',
    'ar-msa': 'جولة تعريفية سريعة بالتطبيق',
    'en-casual': 'App Quick Tour',
    'en-formal': 'Interactive Application Overview',
  },
  onboardingTourReplaySub: {
    'ar-eg': 'اعرف أهم مميزات فلوسي في ٥ كروت سريعة',
    'ar-msa': 'استعرض مزايا التطبيق الأساسية في 5 بطاقات موجزة',
    'en-casual': 'See what makes Feloosy awesome in 5 quick cards',
    'en-formal': 'Review core application capabilities in 5 brief cards',
  },

  // Help Modal (Dual Choice)
  helpChooserTitle: {
    'ar-eg': 'تحب تفهم الصفحة إزاي؟',
    'ar-msa': 'كيف تفضل استعراض شرح هذه الصفحة؟',
    'en-casual': 'How would you like to explore this page?',
    'en-formal': 'Select Your Preferred Guidance Format',
  },
  helpVisualTourTitle: {
    'ar-eg': 'جولة مصورة تفاعلية',
    'ar-msa': 'جولة مصورة تفاعلية',
    'en-casual': 'Visual Interactive Tour',
    'en-formal': 'Interactive Visual Walkthrough',
  },
  helpVisualTourDesc: {
    'ar-eg': 'خطوات مصورة بتوضحلك كل جزء عملياً من غير نت',
    'ar-msa': 'خطوات مرئية توضيحية لكل قسم دون الحاجة لاتصال',
    'en-casual': 'Step-by-step illustrated walkthrough, 100% offline',
    'en-formal': 'Step-by-step visual guide operating completely offline',
  },
  helpTextGuideTitle: {
    'ar-eg': 'شرح كتابي مبسط',
    'ar-msa': 'شرح كتابي موجز',
    'en-casual': 'Simple Text Guide',
    'en-formal': 'Concise Written Reference',
  },
  helpTextGuideDesc: {
    'ar-eg': 'أمثلة حقيقية وشرح سريع لوظيفة الصفحة',
    'ar-msa': 'أمثلة عملية وشرح نصي واضح لمهام هذه الصفحة',
    'en-casual': 'Real-life examples and quick written tips',
    'en-formal': 'Practical scenarios and structured written documentation',
  },

  // Quick Menu for + Button
  quickMenuTitle: {
    'ar-eg': 'تحب تسجل إيه دلوقتي؟',
    'ar-msa': 'ماذا تود أن تسجل الآن؟',
    'en-casual': 'What do you want to log?',
    'en-formal': 'Select Entry Method',
  },
  quickMenuFullTx: {
    'ar-eg': 'معاملة كاملة (صرف / دخل / تحويل)',
    'ar-msa': 'معاملة تفصيلية (مصروف / دخل / تحويل)',
    'en-casual': 'Full Transaction (Expense / Income / Transfer)',
    'en-formal': 'Standard Detailed Transaction',
  },
  quickMenuQuickAction: {
    'ar-eg': 'اختيار زر سريع جاهز',
    'ar-msa': 'تنفيذ زر سريع محفوظ',
    'en-casual': 'Pick a Smart Quick Action',
    'en-formal': 'Execute Saved Quick Action',
  },
  quickMenuSadaqah: {
    'ar-eg': 'تسجيل صدقة سريعة',
    'ar-msa': 'تسجيل صدقة جارية أو تبرع',
    'en-casual': 'Log a Quick Sadaqah',
    'en-formal': 'Record Charitable Contribution',
  },

  // Smart Quick Actions
  qaSectionTitle: {
    'ar-eg': 'الأزرار السريعة الذكية',
    'ar-msa': 'الأزرار السريعة الذكية',
    'en-casual': 'Smart Quick Actions',
    'en-formal': 'Smart Quick Actions',
  },
  qaLongPressHint: {
    'ar-eg': 'ضغطة للتسجيل · ضغطة مطوّلة لتعديل السعر',
    'ar-msa': 'اضغط للتنفيذ · اضغط مطولاً لتعديل القيمة',
    'en-casual': 'Tap to log · Long-press to edit price',
    'en-formal': 'Tap to execute · Long-press to modify',
  },
  qaEditModalTitle: {
    'ar-eg': 'تعديل الزر السريع وقيمة السعر',
    'ar-msa': 'تعديل الزر السريع ونطاق تحديث القيمة',
    'en-casual': 'Edit Quick Action & Price History',
    'en-formal': 'Modify Quick Action & Price Versioning',
  },
  qaRetroTitle: {
    'ar-eg': 'تطبيق السعر الجديد على:',
    'ar-msa': 'نطاق تطبيق السعر المحدّث:',
    'en-casual': 'Apply new price to:',
    'en-formal': 'Price Revision Scope:',
  },
  qaRetroFuture: {
    'ar-eg': 'المعاملات الجاية بس (الافتراضي — بيحافظ على التاريخ القديم)',
    'ar-msa': 'العمليات المستقبلية فقط (يحفظ السجل التاريخي)',
    'en-casual': 'Future entries only (keeps past history intact)',
    'en-formal': 'Future transactions only (preserves historical records)',
  },
  qaRetroDateRange: {
    'ar-eg': 'من تاريخ معين لحد النهارده (مثلاً لو السعر زاد أول الشهر)',
    'ar-msa': 'من تاريخ محدد حتى اليوم (لتحديث فترة محددة)',
    'en-casual': 'From a specific date until today (e.g. recent price hike)',
    'en-formal': 'Date range from selected start date to present',
  },
  qaRetroAllPast: {
    'ar-eg': 'كل المعاملات السابقة اللي اتسجلت بالزر ده',
    'ar-msa': 'كافة العمليات السابقة المسجلة بهذا الزر',
    'en-casual': 'All past transactions from this button',
    'en-formal': 'All historical transactions linked to this action',
  },
  qaRetroFromDate: {
    'ar-eg': 'بداية من تاريخ:',
    'ar-msa': 'ابتداءً من تاريخ:',
    'en-casual': 'Starting from:',
    'en-formal': 'Effective start date:',
  },
  qaTodayUsage: {
    'ar-eg': 'استخدام اليوم',
    'ar-msa': 'مرات اليوم',
    'en-casual': 'today',
    'en-formal': 'today',
  },

  // Sadaqah Wallet
  sadaqahHeroTitle: {
    'ar-eg': 'استثمار عند الله — تجارة لن تبور',
    'ar-msa': 'استثمار عند الله — تجارةٌ لن تبور',
    'en-casual': 'Investment with God — A Trade That Never Fails',
    'en-formal': 'Charitable Portfolio — Enduring Spiritual Investment',
  },
  sadaqahSubBadge: {
    'ar-eg': 'لا تُحسب ضمن الخسائر ولا تؤثر على سقف الميزانية',
    'ar-msa': 'مستبعدة من مصاريف الاستهلاك وحدود الميزانية',
    'en-casual': 'Excluded from expense losses & budget limits',
    'en-formal': 'Accounted separately from operating expenses & budgets',
  },
  sadaqahOptInTitle: {
    'ar-eg': 'تفعيل محفظة الصدقات والتبرعات؟',
    'ar-msa': 'هل ترغب في تفعيل محفظة الصدقات؟',
    'en-casual': 'Turn on the Sadaqah & Charity Wallet?',
    'en-formal': 'Enable the Sadaqah & Charity Portfolio?',
  },
  sadaqahOptInDesc: {
    'ar-eg': 'ميزة اختيارية بتتابع صدقاتك في كارت ذهبي مستقل، بتخصم من رصيد الحساب بصدق، بس عمرها ما تتحسب مصروف أو خسارة عليك.',
    'ar-msa': 'ميزة اختيارية تتابع تبرعاتك في بطاقة مستقلة؛ تُخصم من رصيد الحساب بدقة ولا تُحتسب ضمن نفقات الاستهلاك أو عجز الميزانية.',
    'en-casual': 'An optional golden tracker for your charity giving. It accurately deducts from your account balance without counting as an expense loss.',
    'en-formal': 'An optional module that deducts charitable contributions from account balances while isolating them from expense metrics and budgets.',
  },
  sadaqahActivateBtn: {
    'ar-eg': 'فعّل محفظة الصدقات الآن',
    'ar-msa': 'تفعيل محفظة الصدقات',
    'en-casual': 'Activate Sadaqah Wallet',
    'en-formal': 'Enable Sadaqah Module',
  },
  sadaqahDisableBtn: {
    'ar-eg': 'إخفاء محفظة الصدقات',
    'ar-msa': 'إيقاف عرض محفظة الصدقات',
    'en-casual': 'Turn off Sadaqah Wallet',
    'en-formal': 'Disable Sadaqah Module',
  },
  sadaqahTotalGiven: {
    'ar-eg': 'إجمالي الصدقات',
    'ar-msa': 'إجمالي الصدقات المسجلة',
    'en-casual': 'Total Given',
    'en-formal': 'Cumulative Contributions',
  },
  sadaqahIncomeShare: {
    'ar-eg': 'من إجمالي الدخل',
    'ar-msa': 'نسبةً من إجمالي الدخل',
    'en-casual': 'of total income',
    'en-formal': 'of total income',
  },
  sadaqahDonateNow: {
    'ar-eg': 'تصدّق الآن',
    'ar-msa': 'تسجيل صدقة',
    'en-casual': 'Give Now',
    'en-formal': 'Log Contribution',
  },
  sadaqahAddEntity: {
    'ar-eg': 'إضافة جهة خير أو مستحق',
    'ar-msa': 'إضافة جهة خيرية أو مستحق',
    'en-casual': 'Add Charity / Recipient',
    'en-formal': 'Add Charitable Entity',
  },
  sadaqahMonthlyReminderTitle: {
    'ar-eg': 'تذكير لطيف بالخير',
    'ar-msa': 'تذكير ودي بصدقة الشهر',
    'en-casual': 'Gentle Goodness Reminder',
    'en-formal': 'Periodic Charity Reminder',
  },
  sadaqahQuote1: {
    'ar-eg': 'ما نقص مالٌ من صدقة — بارك الله لك في رزقك وزادك من فضله.',
    'ar-msa': 'ما نقص مالٌ من صدقة — بارك الله لك في مالك وأخلفك خيراً.',
    'en-casual': 'Charity never decreases wealth — may your blessings multiply.',
    'en-formal': 'Contribution recorded. May your generosity bring lasting barakah and abundance.',
  },
  sadaqahQuote2: {
    'ar-eg': 'ربنا يتقبل منك ويباركلك في صحتك وأهلك ورزقك.',
    'ar-msa': 'تقبل الله منكم وبارك لكم في أهلكم ومالكم.',
    'en-casual': 'Recorded with joy — small consistent acts make a huge difference.',
    'en-formal': 'Charitable entry logged. Consistent giving strengthens community well-being.',
  },
  sadaqahQuote3: {
    'ar-eg': 'تجارة رابحة عند الله — ربنا يضاعفلك أجرها أضعاف مضاعفة.',
    'ar-msa': 'صدقة مقبولة بإذن الله، وضاعف الله لكم الأجر والمثوبة.',
    'en-casual': 'Invested for lasting good! Keep that generous spirit going.',
    'en-formal': 'Contribution logged in your charity ledger.',
  },

  // Settings Customization Labels
  settingsLanguageSection: {
    'ar-eg': 'اللغة وأسلوب الكلام',
    'ar-msa': 'إعدادات اللغة والأسلوب اللغوي',
    'en-casual': 'Language & Tone',
    'en-formal': 'Localization & Tone Preferences',
  },
  settingsUiSection: {
    'ar-eg': 'تخصيص الواجهة والأزرار',
    'ar-msa': 'تخصيص واجهة المستخدم والتنقل',
    'en-casual': 'Interface & Navigation',
    'en-formal': 'Interface & Layout Configuration',
  },
  settingsShowHelpToggle: {
    'ar-eg': 'إظهار زرار «شرح الصفحة» في الهيدر',
    'ar-msa': 'إظهار زر «دليل الصفحة» في الشريط العلوي',
    'en-casual': 'Show "Page Guide" button in header',
    'en-formal': 'Display Contextual Help Button in Header',
  },
  settingsQaLayout: {
    'ar-eg': 'شكل شبكة الأزرار السريعة',
    'ar-msa': 'تخطيط شبكة الأزرار السريعة',
    'en-casual': 'Quick Actions grid layout',
    'en-formal': 'Quick Actions Grid Layout',
  },
  settingsQaPlacement: {
    'ar-eg': 'مكان عرض الأزرار السريعة',
    'ar-msa': 'موقع عرض الأزرار السريعة',
    'en-casual': 'Where to show Quick Actions',
    'en-formal': 'Quick Actions Placement',
  },
  settingsPlusBehavior: {
    'ar-eg': 'وظيفة زرار (+) في الشريط السفلي',
    'ar-msa': 'سلوك زر (+) في شريط التنقل السفلي',
    'en-casual': 'Bottom (+) button action',
    'en-formal': 'Primary Action (+) Button Behavior',
  },
  settingsPlusDirect: {
    'ar-eg': 'فتح شاشة إضافة معاملة مباشرة',
    'ar-msa': 'الانتقال مباشرةً لتسجيل معاملة جديدة',
    'en-casual': 'Open Add Transaction directly',
    'en-formal': 'Open New Transaction Form Directly',
  },
  settingsPlusMenu: {
    'ar-eg': 'فتح قائمة سريعة (معاملة كاملة أو زر سريع)',
    'ar-msa': 'عرض قائمة اختيارات سريعة قبل التسجيل',
    'en-casual': 'Show Quick Choice Menu first',
    'en-formal': 'Display Quick Entry Action Menu',
  },
  settingsSadaqahToggle: {
    'ar-eg': 'تفعيل محفظة الصدقات (استثمار عند الله)',
    'ar-msa': 'تفعيل وحدة محفظة الصدقات والتبرعات',
    'en-casual': 'Enable Sadaqah & Charity Wallet',
    'en-formal': 'Enable Sadaqah & Charitable Portfolio',
  },

  // Bottom Navigation Customization
  settingsBottomNavTitle: {
    'ar-eg': 'تخصيص أزرار الشريط السفلي',
    'ar-msa': 'تخصيص أزرار شريط التنقل السفلي',
    'en-casual': 'Customize Bottom Navigation Bar',
    'en-formal': 'Bottom Navigation Bar Configuration',
  },
  settingsBottomNavDesc: {
    'ar-eg': '«الرئيسية» و«(+)» و«المزيد» ثابتين دايماً، وإنت بتختار الأزرار اللي حوالين (+) عشان توصل لأهم صفحاتك بلمسة.',
    'ar-msa': 'تبقى أزرار «الرئيسية» و«(+)» و«المزيد» ثابتةً، ويمكنك اختيار الصفحات أو الوظائف المحيطة بزر الإضافة.',
    'en-casual': 'Home, (+), and More always stay pinned. Pick your favorite shortcuts around (+) for one-tap access.',
    'en-formal': 'Dashboard, Primary Action (+), and More remain fixed; assign preferred views to the surrounding slots.',
  },
  settingsBottomNavModeLabel: {
    'ar-eg': 'عدد الأزرار الإضافية حول زر (+)',
    'ar-msa': 'عدد الخانات القابلة للتخصيص حول زر (+)',
    'en-casual': 'Extra buttons around (+)',
    'en-formal': 'Customizable Slot Layout',
  },
  settingsBottomNavMode5: {
    'ar-eg': '1 يمين + 1 شمال (5 أزرار)',
    'ar-msa': 'زر يمين + زر يسار (5 أزرار)',
    'en-casual': '1 Left + 1 Right (5 buttons)',
    'en-formal': 'Standard · 1 Each Side (5 Buttons)',
  },
  settingsBottomNavMode7: {
    'ar-eg': '2 يمين + 2 شمال (7 أزرار)',
    'ar-msa': 'زران يمين + زران يسار (7 أزرار)',
    'en-casual': '2 Left + 2 Right (7 buttons)',
    'en-formal': 'Extended · 2 Each Side (7 Buttons)',
  },
  settingsBottomNavFixedHint: {
    'ar-eg': 'الثوابت: الرئيسية · (+) في النص · المزيد',
    'ar-msa': 'العناصر الثابتة: الرئيسية · (+) في المنتصف · المزيد',
    'en-casual': 'Always fixed: Home · (+) Center · More',
    'en-formal': 'Fixed Elements: Dashboard · (+) Center · More',
  },
  settingsBottomNavPreview: {
    'ar-eg': 'معاينة مباشرة للشريط السفلي',
    'ar-msa': 'معاينة فورية لشريط التنقل السفلي',
    'en-casual': 'Live Bottom Bar Preview',
    'en-formal': 'Live Navigation Bar Preview',
  },
  settingsBottomNavReset: {
    'ar-eg': 'الافتراضي',
    'ar-msa': 'استعادة الافتراضي',
    'en-casual': 'Reset Default',
    'en-formal': 'Restore Defaults',
  },
  settingsBottomNavResetToast: {
    'ar-eg': 'رجّعنا أزرار الشريط السفلي للوضع الافتراضي.',
    'ar-msa': 'تمت استعادة الإعدادات الافتراضية لشريط التنقل السفلي.',
    'en-casual': 'Bottom navigation bar reset to default.',
    'en-formal': 'Bottom navigation bar restored to default configuration.',
  },
  navSlotRight1: {
    'ar-eg': 'يمين 1 (جنب الرئيسية)',
    'ar-msa': 'الخانة اليمنى 1 (بجوار الرئيسية)',
    'en-casual': 'Left Slot 1 (next to Home)',
    'en-formal': 'Start Slot 1 (Adjacent to Dashboard)',
  },
  navSlotRight2: {
    'ar-eg': 'يمين 2 (قبل زر +)',
    'ar-msa': 'الخانة اليمنى 2 (قبل زر +)',
    'en-casual': 'Left Slot 2 (before +)',
    'en-formal': 'Start Slot 2 (Preceding +)',
  },
  navSlotLeft1: {
    'ar-eg': 'شمال 1 (بعد زر +)',
    'ar-msa': 'الخانة اليسرى 1 (بعد زر +)',
    'en-casual': 'Right Slot 1 (after +)',
    'en-formal': 'End Slot 1 (Following +)',
  },
  navSlotLeft2: {
    'ar-eg': 'شمال 2 (جنب المزيد)',
    'ar-msa': 'الخانة اليسرى 2 (بجوار المزيد)',
    'en-casual': 'Right Slot 2 (next to More)',
    'en-formal': 'End Slot 2 (Adjacent to More)',
  },

  // Bottom Navigation Action Labels (Short for tab bar & Full for Settings dropdown)
  navActionTransactionsShort: {
    'ar-eg': 'العمليات',
    'ar-msa': 'السجل',
    'en-casual': 'History',
    'en-formal': 'Ledger',
  },
  navActionTransactionsFull: {
    'ar-eg': 'سجل العمليات',
    'ar-msa': 'سجل المعاملات المالية',
    'en-casual': 'Transactions Log',
    'en-formal': 'Transaction Ledger',
  },
  navActionQuickSearchShort: {
    'ar-eg': 'بحث',
    'ar-msa': 'بحث',
    'en-casual': 'Search',
    'en-formal': 'Search',
  },
  navActionQuickSearchFull: {
    'ar-eg': 'بحث سريع (نافذة فورية)',
    'ar-msa': 'بحث سريع (نافذة بحث فورية)',
    'en-casual': 'Quick Search (Modal)',
    'en-formal': 'Quick Search Modal',
  },
  navActionQuickActionsShort: {
    'ar-eg': 'السريعة',
    'ar-msa': 'السريعة',
    'en-casual': 'Quick',
    'en-formal': 'Quick',
  },
  navActionQuickActionsFull: {
    'ar-eg': 'الأزرار السريعة',
    'ar-msa': 'الأزرار السريعة الذكية',
    'en-casual': 'Quick Actions',
    'en-formal': 'Smart Quick Actions',
  },
  navActionBudgetsShort: {
    'ar-eg': 'الميزانية',
    'ar-msa': 'الميزانية',
    'en-casual': 'Budgets',
    'en-formal': 'Budgets',
  },
  navActionBudgetsFull: {
    'ar-eg': 'الميزانيات',
    'ar-msa': 'الميزانيات والتخصيص',
    'en-casual': 'Budgets',
    'en-formal': 'Budget Management',
  },
  navActionAccountsShort: {
    'ar-eg': 'الحسابات',
    'ar-msa': 'الحسابات',
    'en-casual': 'Accounts',
    'en-formal': 'Accounts',
  },
  navActionAccountsFull: {
    'ar-eg': 'الحسابات والكروت',
    'ar-msa': 'الحسابات والبطاقات',
    'en-casual': 'Accounts & Cards',
    'en-formal': 'Accounts & Cards Portfolio',
  },
  navActionAnalyticsShort: {
    'ar-eg': 'التحليلات',
    'ar-msa': 'التحليلات',
    'en-casual': 'Stats',
    'en-formal': 'Analytics',
  },
  navActionAnalyticsFull: {
    'ar-eg': 'التحليلات والتقارير',
    'ar-msa': 'التحليلات والتقارير المالية',
    'en-casual': 'Analytics & Stats',
    'en-formal': 'Financial Analytics',
  },
  navActionSadaqahShort: {
    'ar-eg': 'الصدقات',
    'ar-msa': 'الصدقات',
    'en-casual': 'Sadaqah',
    'en-formal': 'Sadaqah',
  },
  navActionSadaqahFull: {
    'ar-eg': 'الصدقات والاستثمار الأخروي',
    'ar-msa': 'محفظة الصدقات والاستثمار الأخروي',
    'en-casual': 'Sadaqah & Charity Wallet',
    'en-formal': 'Sadaqah & Charitable Portfolio',
  },
  navActionGamiyatShort: {
    'ar-eg': 'الجمعيات',
    'ar-msa': 'الجمعيات',
    'en-casual': 'Circles',
    'en-formal': 'Gamiyat',
  },
  navActionGamiyatFull: {
    'ar-eg': 'الالتزامات: الجمعيات المالية',
    'ar-msa': 'الالتزامات: الجمعيات المالية',
    'en-casual': 'Commitments: Savings Circles',
    'en-formal': 'Commitments: Rotating Savings Groups',
  },
  navActionDebtsShort: {
    'ar-eg': 'الديون',
    'ar-msa': 'الديون',
    'en-casual': 'Debts',
    'en-formal': 'Debts',
  },
  navActionDebtsFull: {
    'ar-eg': 'الالتزامات: الديون والسلف',
    'ar-msa': 'الالتزامات: الديون والمستحقات',
    'en-casual': 'Commitments: Debts & Loans',
    'en-formal': 'Commitments: Debts & Receivables',
  },
  navActionBillsShort: {
    'ar-eg': 'الفواتير',
    'ar-msa': 'الفواتير',
    'en-casual': 'Bills',
    'en-formal': 'Bills',
  },
  navActionBillsFull: {
    'ar-eg': 'الالتزامات: الفواتير المتكررة',
    'ar-msa': 'الالتزامات: الفواتير الدورية',
    'en-casual': 'Commitments: Bills & Recurring',
    'en-formal': 'Commitments: Recurring Obligations',
  },
} as const satisfies Record<string, QuadCopy>;

export type TranslationKey = keyof typeof TRANSLATIONS;
