import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  Check,
  Download,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  GripVertical,
  HandHeart,
  HelpCircle,
  Home,
  KeyRound,
  LayoutGrid,
  Lock,
  Menu,
  Monitor,
  Moon,
  PanelBottom,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sun,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_BOTTOM_NAV_CONFIG, DEFAULT_DASHBOARD_ORDER } from '../../db/indexedDb';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useI18n } from '../../i18n/useI18n';
import type {
  AccentTheme,
  AddButtonBehavior,
  AppLanguage,
  ArabicTone,
  BottomNavActionId,
  BottomNavConfig,
  BottomNavLayoutMode,
  DashboardSectionId,
  EnglishTone,
  LockableSectionId,
  QuickActionsLayout,
  QuickActionsPlacement,
  ThemeMode,
} from '../../types/finance';
import { BOTTOM_NAV_ACTION_MAP, BOTTOM_NAV_ACTIONS } from '../../utils/bottomNav';
import {
  generateSalt,
  hashPasswordWithSalt,
  isPlatformBiometricSupported,
  registerLocalBiometric,
} from '../../utils/security';
import { ConfirmDialog } from '../common/ConfirmDialog';

const DASHBOARD_SECTION_LABELS_AR: Record<DashboardSectionId, string> = {
  summary_kpis: 'كروت الملخص الرئيسية (الرصيد، الدخل، الصرف، الصافي)',
  sadaqah_card: 'كارت محفظة الصدقات (استثمار عند الله)',
  accounts_strip: 'شريط الحسابات والكروت السريع',
  quick_actions: 'أزرار التسجيل السريع',
  charts: 'الرسوم البيانية (الدخل والمصروف والتصنيفات)',
  budgets_bills_savings: 'الميزانيات والفواتير وأهداف التحويش',
  gamiyat: 'الجمعيات المالية الشغالة',
  recent_transactions: 'آخر العمليات المالية',
};

const DASHBOARD_SECTION_LABELS_EN: Record<DashboardSectionId, string> = {
  summary_kpis: 'Main Summary KPIs (Balance, Income, Expenses, Net)',
  sadaqah_card: 'Sadaqah Card (Investment with God)',
  accounts_strip: 'Accounts & Cards Quick Strip',
  quick_actions: 'Smart Quick Actions',
  charts: 'Charts (Income, Expense & Categories)',
  budgets_bills_savings: 'Budgets, Bills & Savings Goals',
  gamiyat: 'Active Savings Circles (Gamiyat)',
  recent_transactions: 'Recent Transactions',
};

const LOCKABLE_SECTIONS: Array<{ id: LockableSectionId; labelAr: string; labelEn: string }> = [
  { id: 'accounts', labelAr: 'الحسابات والكروت', labelEn: 'Accounts & Cards' },
  { id: 'analytics', labelAr: 'التحليلات والتقارير', labelEn: 'Analytics & Reports' },
  { id: 'budgets', labelAr: 'الميزانيات', labelEn: 'Budgets' },
  { id: 'debts', labelAr: 'الديون والسلف', labelEn: 'Debts & Loans' },
  { id: 'backup', labelAr: 'النسخ الاحتياطي', labelEn: 'Backup & Restore' },
  { id: 'settings', labelAr: 'الإعدادات والأمان', labelEn: 'Settings & Security' },
];

export const SettingsView: React.FC = () => {
  const {
    snapshot,
    updatePreferences,
    demoMode,
    toggleDemoMode,
    resetAllData,
    pushToast,
    isAuthConfigured,
    requestAuth,
    amountsHidden,
    toggleAmountsVisibility,
    playSound,
    backupStatus,
    exportBackupNow,
  } = useFinanceStore();
  const { language, t, bi } = useI18n();
  const isEn = language === 'en';
  const sectionLabels = isEn ? DASHBOARD_SECTION_LABELS_EN : DASHBOARD_SECTION_LABELS_AR;

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [userNameDraft, setUserNameDraft] = useState(snapshot.preferences.userName || '');

  // Dashboard customization drag state
  const [draggedSection, setDraggedSection] = useState<DashboardSectionId | null>(null);

  // Password & Biometric state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);

  // Backup reminder custom days
  const [customDaysInput, setCustomDaysInput] = useState(
    String(snapshot.preferences.backupReminderDays || 7)
  );

  useEffect(() => {
    setUserNameDraft(snapshot.preferences.userName || '');
  }, [snapshot.preferences.userName]);

  useEffect(() => {
    setCustomDaysInput(String(snapshot.preferences.backupReminderDays || 7));
  }, [snapshot.preferences.backupReminderDays]);

  useEffect(() => {
    let active = true;
    void isPlatformBiometricSupported().then((ok) => {
      if (active) setBiometricSupported(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const themeMode = snapshot.preferences.themeMode;
  const accentTheme = snapshot.preferences.accentTheme;

  const dashboardOrder: DashboardSectionId[] =
    snapshot.preferences.dashboardOrder?.length
      ? snapshot.preferences.dashboardOrder
      : DEFAULT_DASHBOARD_ORDER;
  const hiddenSections = new Set(snapshot.preferences.hiddenDashboardSections || []);

  const themes: Array<{ id: ThemeMode; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'light', label: 'فاتح', icon: Sun },
    { id: 'dark', label: 'داكن', icon: Moon },
    { id: 'system', label: 'زي الجهاز', icon: Monitor },
  ];

  const accents: Array<{ id: AccentTheme; label: string; swatch: string }> = [
    { id: 'green', label: 'الأخضر الهادي', swatch: '#0f766e' },
    { id: 'purple', label: 'البنفسجي', swatch: '#6d28d9' },
    { id: 'beige', label: 'البيج الدافي', swatch: '#9a6b3b' },
  ];

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePreferences({
      userName: userNameDraft.trim() || undefined,
      namePromptDismissed: true,
    });
    playSound('save');
    pushToast(
      'success',
      userNameDraft.trim()
        ? `اتحفظ اسمك (${userNameDraft.trim()}) بنجاح!`
        : 'اتمسح الاسم الشخصي.'
    );
  };

  // Dashboard reorder / toggle helpers
  const moveSection = async (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= dashboardOrder.length) return;
    const copy = [...dashboardOrder];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, item);
    await updatePreferences({ dashboardOrder: copy });
    playSound('save');
  };

  const handleDropSection = async (targetId: DashboardSectionId) => {
    if (!draggedSection || draggedSection === targetId) return;
    const copy = [...dashboardOrder];
    const fromIdx = copy.indexOf(draggedSection);
    const toIdx = copy.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDraggedSection(null);
    await updatePreferences({ dashboardOrder: copy });
    playSound('save');
  };

  const toggleSectionVisibility = async (sectionId: DashboardSectionId) => {
    const nextHidden = new Set(hiddenSections);
    if (nextHidden.has(sectionId)) {
      nextHidden.delete(sectionId);
    } else {
      if (dashboardOrder.length - nextHidden.size <= 1) {
        pushToast('error', 'لازم يفضل قسم واحد على الأقل ظاهر في الرئيسية.');
        return;
      }
      nextHidden.add(sectionId);
    }
    await updatePreferences({ hiddenDashboardSections: Array.from(nextHidden) });
    playSound('save');
  };

  // Password setup / update / remove
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) {
      pushToast('error', 'اكتب كلمة المرور الأول (أي أرقام أو حروف أو رموز).');
      return;
    }
    if (newPassword !== confirmPassword) {
      playSound('error');
      pushToast('error', 'كلمتي المرور مش متطابقين.');
      return;
    }

    const applyPassword = async () => {
      setSecurityBusy(true);
      const salt = generateSalt();
      const hash = await hashPasswordWithSalt(newPassword, salt);
      await updatePreferences({
        lockEnabled: true,
        passwordHash: hash,
        passwordSalt: salt,
      });
      setSecurityBusy(false);
      setNewPassword('');
      setConfirmPassword('');
      playSound('save');
      pushToast('success', 'تم تفعيل كلمة المرور وتشفيرها محلياً بنجاح.');
    };

    if (isAuthConfigured) {
      requestAuth('تأكيد الهوية الحالية قبل تغيير كلمة المرور', () => {
        void applyPassword();
      });
    } else {
      await applyPassword();
    }
  };

  const handleDisableLock = () => {
    requestAuth('تأكيد الهوية لإلغاء قفل التطبيق وكلمة المرور', async () => {
      await updatePreferences({
        lockEnabled: false,
        passwordHash: undefined,
        passwordSalt: undefined,
        biometricEnabled: false,
        biometricCredentialId: undefined,
      });
      playSound('save');
      pushToast('info', 'تم إلغاء كلمة المرور والقفل عن التطبيق.');
    });
  };

  const handleToggleBiometric = async () => {
    if (!isAuthConfigured) {
      pushToast('error', 'اعمل كلمة مرور أساسية الأول عشان تقدر تربط معاها البصمة.');
      return;
    }
    if (snapshot.preferences.biometricEnabled) {
      requestAuth('تأكيد الهوية لإيقاف الدخول بالبصمة', async () => {
        await updatePreferences({
          biometricEnabled: false,
          biometricCredentialId: undefined,
        });
        pushToast('info', 'تم إيقاف البصمة.');
      });
      return;
    }
    setSecurityBusy(true);
    const credResult = await registerLocalBiometric(
      snapshot.preferences.userName?.trim() || 'مستخدم فلوسي'
    );
    setSecurityBusy(false);
    if (!credResult.ok) {
      playSound('error');
      pushToast(
        'error',
        credResult.error ||
          'الجهاز أو نافذة العرض الحالية مش بتدعم تسجيل البصمة (WebAuthn). كلمة المرور شغالة تمام.'
      );
      return;
    }
    await updatePreferences({
      biometricEnabled: true,
      biometricCredentialId: credResult.credentialId,
    });
    playSound('save');
    pushToast('success', 'تم ربط بصمة الجهاز / Face ID بنجاح!');
  };

  const toggleLockedSection = async (id: LockableSectionId) => {
    const current = new Set(snapshot.preferences.lockedSections || []);
    if (current.has(id)) {
      current.delete(id);
    } else {
      current.add(id);
    }
    await updatePreferences({ lockedSections: Array.from(current) });
    playSound('save');
  };

  const toggleLockedAccount = async (accountId: string) => {
    const current = new Set(snapshot.preferences.lockedAccountIds || []);
    if (current.has(accountId)) {
      current.delete(accountId);
    } else {
      current.add(accountId);
    }
    await updatePreferences({ lockedAccountIds: Array.from(current) });
    playSound('save');
  };

  const reminderDays = snapshot.preferences.backupReminderDays || 7;
  const soundEnabled = snapshot.preferences.soundEnabled !== false;
  const currentLang: AppLanguage = snapshot.preferences.language === 'en' ? 'en' : 'ar';
  const currentArTone: ArabicTone = snapshot.preferences.arabicTone === 'msa' ? 'msa' : 'eg';
  const currentEnTone: EnglishTone =
    snapshot.preferences.englishTone === 'formal' ? 'formal' : 'casual';
  const qaLayout: QuickActionsLayout = snapshot.preferences.quickActionsLayout || 'horizontal';
  const qaPlacement: QuickActionsPlacement =
    snapshot.preferences.quickActionsPlacement || 'dashboard';
  const addBehavior: AddButtonBehavior = snapshot.preferences.addButtonBehavior || 'direct_add';
  const bottomNavConfig: BottomNavConfig =
    snapshot.preferences.bottomNavConfig || DEFAULT_BOTTOM_NAV_CONFIG;
  const isSevenBottomNav = bottomNavConfig.mode === '7';

  const updateBottomNav = async (patch: Partial<BottomNavConfig>) => {
    await updatePreferences({
      bottomNavConfig: {
        ...bottomNavConfig,
        ...patch,
      },
    });
    playSound('save');
  };

  const qaLayoutOptions: Array<{ id: QuickActionsLayout; label: string }> = [
    { id: 'horizontal', label: bi('شريط أفقي', 'شريط أفقي', 'Horizontal Bar', 'Horizontal Strip') },
    { id: 'grid_2x2', label: '2 × 2' },
    { id: 'grid_3x2', label: '3 × 2' },
    { id: 'grid_3x3', label: '3 × 3' },
    { id: 'grid_4x4', label: '4 × 4' },
    { id: 'grid_all', label: bi('كل الأزرار (شبكة)', 'كافة الأزرار', 'Show All Grid', 'All Grid') },
  ];

  const qaPlacementOptions: Array<{ id: QuickActionsPlacement; label: string }> = [
    { id: 'dashboard', label: t('navDashboard') },
    { id: 'bottom_nav', label: bi('الشريط السفلي', 'شريط التنقل', 'Bottom Nav', 'Navigation Bar') },
    { id: 'more', label: t('navMore') },
  ];

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Multi-Tone Language & Tone Selection */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4 card-elevated">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-accent" />
          <div>
            <h2 className="text-base font-bold text-primary">{t('settingsLanguageSection')}</h2>
            <p className="text-xs text-muted">
              {bi(
                'غيّر لغة التطبيق وأسلوب الكلام والاتجاه (RTL / LTR) في لحظة من غير نت.',
                'اختر لغة العرض والأسلوب اللغوي المناسب لك.',
                'Switch language, speaking style, and RTL/LTR direction immediately.',
                'Select display language and communication style preferences.'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              void updatePreferences({ language: 'ar', arabicTone: 'eg' });
              playSound('save');
            }}
            className={`p-3 rounded-xl border text-start transition-colors ${
              currentLang === 'ar' && currentArTone === 'eg'
                ? 'border-accent bg-accent-soft text-accent-soft font-bold'
                : 'border-hairline bg-subtle text-primary'
            }`}
          >
            <p className="text-sm font-bold">العربية · عامي مصري</p>
            <p className="text-[11px] opacity-80">ودودة وبسيطة (الافتراضي)</p>
          </button>

          <button
            type="button"
            onClick={() => {
              void updatePreferences({ language: 'ar', arabicTone: 'msa' });
              playSound('save');
            }}
            className={`p-3 rounded-xl border text-start transition-colors ${
              currentLang === 'ar' && currentArTone === 'msa'
                ? 'border-accent bg-accent-soft text-accent-soft font-bold'
                : 'border-hairline bg-subtle text-primary'
            }`}
          >
            <p className="text-sm font-bold">العربية · فصحى ميسّرة</p>
            <p className="text-[11px] opacity-80">لغة عربية فصحى واضحة</p>
          </button>

          <button
            type="button"
            onClick={() => {
              void updatePreferences({ language: 'en', englishTone: 'casual' });
              playSound('save');
            }}
            className={`p-3 rounded-xl border text-start transition-colors ${
              currentLang === 'en' && currentEnTone === 'casual'
                ? 'border-accent bg-accent-soft text-accent-soft font-bold'
                : 'border-hairline bg-subtle text-primary'
            }`}
          >
            <p className="text-sm font-bold">English · Friendly</p>
            <p className="text-[11px] opacity-80">Conversational & warm</p>
          </button>

          <button
            type="button"
            onClick={() => {
              void updatePreferences({ language: 'en', englishTone: 'formal' });
              playSound('save');
            }}
            className={`p-3 rounded-xl border text-start transition-colors ${
              currentLang === 'en' && currentEnTone === 'formal'
                ? 'border-accent bg-accent-soft text-accent-soft font-bold'
                : 'border-hairline bg-subtle text-primary'
            }`}
          >
            <p className="text-sm font-bold">English · Formal</p>
            <p className="text-[11px] opacity-80">Clean & professional</p>
          </button>
        </div>
      </section>

      {/* Comprehensive UI & Navigation Customization + Sadaqah Opt-In */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-5 card-elevated">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-accent" />
          <h2 className="text-base font-bold text-primary">{t('settingsUiSection')}</h2>
        </div>

        {/* Show Help Button Toggle */}
        <label className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-canvas p-3.5 cursor-pointer">
          <div className="flex items-center gap-2.5 min-w-0">
            <HelpCircle className="w-4 h-4 text-accent shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-primary">
              {t('settingsShowHelpToggle')}
            </span>
          </div>
          <input
            type="checkbox"
            checked={snapshot.preferences.showHelpButtonInHeaders !== false}
            onChange={(e) => {
              void updatePreferences({ showHelpButtonInHeaders: e.target.checked });
              playSound('save');
            }}
            className="w-5 h-5 accent-[var(--accent)] shrink-0"
          />
        </label>

        {/* Sadaqah Opt-In Toggle */}
        <label className="flex items-center justify-between gap-3 rounded-xl tint-sadaqah p-3.5 cursor-pointer">
          <div className="flex items-center gap-2.5 min-w-0">
            <HandHeart className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-xs sm:text-sm font-bold text-primary">
                {t('settingsSadaqahToggle')}
              </p>
              <p className="text-[11px] text-secondary">{t('sadaqahSubBadge')}</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(snapshot.preferences.sadaqahEnabled)}
            onChange={(e) => {
              void updatePreferences({ sadaqahEnabled: e.target.checked });
              playSound('save');
            }}
            className="w-5 h-5 accent-amber-600 shrink-0"
          />
        </label>

        {/* Quick Actions Grid Layout */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-secondary">{t('settingsQaLayout')}</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {qaLayoutOptions.map((opt) => {
              const active = qaLayout === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    void updatePreferences({ quickActionsLayout: opt.id });
                    playSound('save');
                  }}
                  className={`min-h-[40px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-accent text-white border-accent'
                      : 'bg-subtle border-hairline text-secondary hover:text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Actions Placement */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-secondary">{t('settingsQaPlacement')}</p>
          <div className="grid grid-cols-3 gap-2">
            {qaPlacementOptions.map((opt) => {
              const active = qaPlacement === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (opt.id === 'bottom_nav') {
                      const activeSlots = isSevenBottomNav
                        ? [
                            bottomNavConfig.right1,
                            bottomNavConfig.right2,
                            bottomNavConfig.left1,
                            bottomNavConfig.left2,
                          ]
                        : [bottomNavConfig.right1, bottomNavConfig.left1];
                      const nextNavConfig = activeSlots.includes('quick_actions')
                        ? bottomNavConfig
                        : { ...bottomNavConfig, right1: 'quick_actions' as BottomNavActionId };
                      void updatePreferences({
                        quickActionsPlacement: opt.id,
                        bottomNavConfig: nextNavConfig,
                      });
                    } else {
                      void updatePreferences({ quickActionsPlacement: opt.id });
                    }
                    playSound('save');
                  }}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-accent text-white border-accent'
                      : 'bg-subtle border-hairline text-secondary hover:text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom (+) Button Behavior */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-secondary">{t('settingsPlusBehavior')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                void updatePreferences({ addButtonBehavior: 'direct_add' });
                playSound('save');
              }}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold text-start transition-colors ${
                addBehavior === 'direct_add'
                  ? 'border-accent bg-accent-soft text-accent-soft'
                  : 'border-hairline bg-subtle text-secondary hover:text-primary'
              }`}
            >
              {t('settingsPlusDirect')}
            </button>
            <button
              type="button"
              onClick={() => {
                void updatePreferences({ addButtonBehavior: 'quick_menu' });
                playSound('save');
              }}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold text-start transition-colors ${
                addBehavior === 'quick_menu'
                  ? 'border-accent bg-accent-soft text-accent-soft'
                  : 'border-hairline bg-subtle text-secondary hover:text-primary'
              }`}
            >
              {t('settingsPlusMenu')}
            </button>
          </div>
        </div>

        {/* Bottom Navigation Bar Customization */}
        <div className="border-t border-hairline pt-4 space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="flex items-start gap-2 min-w-0">
              <PanelBottom className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-primary">{t('settingsBottomNavTitle')}</h3>
                <p className="text-xs text-muted mt-0.5 leading-relaxed">
                  {t('settingsBottomNavDesc')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void updatePreferences({
                  bottomNavConfig: { ...DEFAULT_BOTTOM_NAV_CONFIG },
                });
                playSound('save');
                pushToast('info', t('settingsBottomNavResetToast'));
              }}
              className="min-h-[34px] px-3 rounded-xl border border-hairline text-xs font-semibold text-secondary hover:bg-subtle flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('settingsBottomNavReset')}</span>
            </button>
          </div>

          {/* Slot Count Mode Toggle: 1+1 (5 buttons) vs 2+2 (7 buttons) */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-secondary">{t('settingsBottomNavModeLabel')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(['5', '7'] as BottomNavLayoutMode[]).map((mode) => {
                const active = bottomNavConfig.mode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void updateBottomNav({ mode })}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold text-start transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'border-accent bg-accent-soft text-accent-soft'
                        : 'border-hairline bg-subtle text-secondary hover:text-primary'
                    }`}
                  >
                    <span>
                      {mode === '5' ? t('settingsBottomNavMode5') : t('settingsBottomNavMode7')}
                    </span>
                    {active && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Bottom Bar Preview */}
          <div className="rounded-2xl border border-hairline bg-canvas p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-secondary">
                {t('settingsBottomNavPreview')}
              </span>
              <span className="text-[11px] text-muted">{t('settingsBottomNavFixedHint')}</span>
            </div>

            <div className="rounded-xl bg-surface border border-hairline px-1 py-2 shadow-sm">
              <div
                className={`grid items-center ${
                  isSevenBottomNav ? 'grid-cols-7 gap-0.5' : 'grid-cols-5 gap-1'
                }`}
              >
                {/* Fixed Home */}
                <div className="flex flex-col items-center justify-center gap-0.5 text-accent min-w-0 py-1">
                  <Home className={isSevenBottomNav ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                  <span className="text-[9.5px] font-bold truncate max-w-full">
                    {t('navDashboard')}
                  </span>
                </div>

                {/* Custom Start Slots */}
                {(isSevenBottomNav
                  ? [bottomNavConfig.right1, bottomNavConfig.right2]
                  : [bottomNavConfig.right1]
                ).map((actionId, idx) => {
                  const meta = BOTTOM_NAV_ACTION_MAP[actionId];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={`preview-start-${idx}`}
                      className="flex flex-col items-center justify-center gap-0.5 text-primary min-w-0 py-1 rounded-lg border border-dashed border-accent/45 bg-accent-soft/40 px-0.5"
                    >
                      <Icon className={isSevenBottomNav ? 'w-4 h-4 text-accent' : 'w-4 h-4 sm:w-5 sm:h-5 text-accent'} />
                      <span className="text-[9.5px] font-semibold truncate max-w-full">
                        {t(meta.shortLabelKey)}
                      </span>
                    </div>
                  );
                })}

                {/* Fixed Center (+) */}
                <div className="flex flex-col items-center justify-center gap-0.5 min-w-0">
                  <span
                    className={`${
                      isSevenBottomNav ? 'w-8 h-8' : 'w-9 h-9'
                    } rounded-xl bg-accent text-white flex items-center justify-center shadow`}
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  </span>
                  <span className="text-[9px] font-bold text-accent truncate max-w-full">
                    {t('navAdd')}
                  </span>
                </div>

                {/* Custom End Slots */}
                {(isSevenBottomNav
                  ? [bottomNavConfig.left1, bottomNavConfig.left2]
                  : [bottomNavConfig.left1]
                ).map((actionId, idx) => {
                  const meta = BOTTOM_NAV_ACTION_MAP[actionId];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={`preview-end-${idx}`}
                      className="flex flex-col items-center justify-center gap-0.5 text-primary min-w-0 py-1 rounded-lg border border-dashed border-accent/45 bg-accent-soft/40 px-0.5"
                    >
                      <Icon className={isSevenBottomNav ? 'w-4 h-4 text-accent' : 'w-4 h-4 sm:w-5 sm:h-5 text-accent'} />
                      <span className="text-[9.5px] font-semibold truncate max-w-full">
                        {t(meta.shortLabelKey)}
                      </span>
                    </div>
                  );
                })}

                {/* Fixed More */}
                <div className="flex flex-col items-center justify-center gap-0.5 text-muted min-w-0 py-1">
                  <Menu className={isSevenBottomNav ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                  <span className="text-[9.5px] font-medium truncate max-w-full">
                    {t('navMore')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Per-Slot Dropdown Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              (isSevenBottomNav
                ? [
                    { key: 'right1' as const, label: t('navSlotRight1') },
                    { key: 'right2' as const, label: t('navSlotRight2') },
                    { key: 'left1' as const, label: t('navSlotLeft1') },
                    { key: 'left2' as const, label: t('navSlotLeft2') },
                  ]
                : [
                    { key: 'right1' as const, label: t('navSlotRight1') },
                    { key: 'left1' as const, label: t('navSlotLeft1') },
                  ]) as Array<{ key: 'right1' | 'right2' | 'left1' | 'left2'; label: string }>
            ).map((slot) => {
              const currentAction = bottomNavConfig[slot.key];
              const CurrentIcon = BOTTOM_NAV_ACTION_MAP[currentAction].icon;
              return (
                <div key={slot.key} className="space-y-1.5">
                  <label
                    htmlFor={`bottom-nav-${slot.key}`}
                    className="flex items-center gap-1.5 text-xs font-semibold text-secondary"
                  >
                    <CurrentIcon className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>{slot.label}</span>
                  </label>
                  <select
                    id={`bottom-nav-${slot.key}`}
                    value={currentAction}
                    onChange={(e) =>
                      void updateBottomNav({
                        [slot.key]: e.target.value as BottomNavActionId,
                      })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-xs sm:text-sm font-medium text-primary focus:outline-none focus:border-accent"
                  >
                    {BOTTOM_NAV_ACTIONS.map((action) => (
                      <option key={action.id} value={action.id}>
                        {t(action.fullLabelKey)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* User Name Personalization */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated">
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-accent" />
          <h2 className="text-base font-bold text-primary">
            {bi(
              'اسمك الشخصي في التطبيق',
              'الاسم الشخصي في التطبيق',
              'Your Display Name',
              'Personal Display Name'
            )}
          </h2>
        </div>
        <p className="text-xs text-muted">
          {bi(
            'بنرحب بيك بيه في الصفحة الرئيسية. الاسم متخزن على جهازك بس.',
            'يظهر للترحيب بك في الشاشة الرئيسية ومحفوظ محلياً فقط.',
            'Used to greet you on the Home dashboard — stored strictly locally.',
            'Displayed on the main dashboard; persisted locally only.'
          )}
        </p>
        <form onSubmit={(e) => void handleSaveName(e)} className="flex gap-2">
          <input
            type="text"
            value={userNameDraft}
            onChange={(e) => setUserNameDraft(e.target.value)}
            placeholder={t('onboardingNamePlaceholder')}
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-sm font-semibold whitespace-nowrap"
          >
            {t('save')}
          </button>
        </form>
      </section>

      {/* Dashboard Layout Customization */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4 card-elevated">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h2 className="text-base font-bold text-primary">تخصيص الواجهة والصفحة الرئيسية</h2>
              <p className="text-xs text-muted">
                اسحب الأقسام أو استخدم الأسهم لإعادة ترتيبها، واضغط على العين لإظهار أو إخفاء أي قسم.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void updatePreferences({
                dashboardOrder: [...DEFAULT_DASHBOARD_ORDER],
                hiddenDashboardSections: [],
              });
              playSound('save');
              pushToast('info', 'رجّعنا ترتيب الصفحة الرئيسية الافتراضي.');
            }}
            className="min-h-[36px] px-3 rounded-xl border border-hairline text-xs font-semibold text-secondary hover:bg-subtle flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>الافتراضي</span>
          </button>
        </div>

        <div className="space-y-2">
          {dashboardOrder.map((secId, index) => {
            const isHidden = hiddenSections.has(secId);
            return (
              <div
                key={secId}
                draggable
                onDragStart={() => setDraggedSection(secId)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDropSection(secId)}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors ${
                  isHidden
                    ? 'bg-subtle/40 border-hairline opacity-65'
                    : 'bg-canvas border-hairline hover:bg-subtle/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <GripVertical className="w-4 h-4 text-muted shrink-0 cursor-grab" />
                  <span className="text-xs sm:text-sm font-semibold text-primary truncate">
                    {sectionLabels[secId]}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => void moveSection(index, -1)}
                    aria-label="تحريك لأعلى"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-secondary hover:bg-surface disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === dashboardOrder.length - 1}
                    onClick={() => void moveSection(index, 1)}
                    aria-label="تحريك لأسفل"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-secondary hover:bg-surface disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleSectionVisibility(secId)}
                    aria-label={isHidden ? 'إظهار القسم' : 'إخفاء القسم'}
                    className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                      isHidden
                        ? 'bg-subtle text-muted'
                        : 'bg-accent-soft text-accent-soft'
                    }`}
                  >
                    {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security & Privacy Controls */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-5 card-elevated">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <div>
            <h2 className="text-base font-bold text-primary">الأمان والخصوصية</h2>
            <p className="text-xs text-muted">
              حافظ على سرية أرقامك بكلمة مرور مرنة (أرقام أو حروف أو رموز بأي طول) وبصمة الجهاز.
            </p>
          </div>
        </div>

        {/* Privacy Masking Toggle */}
        <div className="rounded-xl tint-indigo border p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-primary">إخفاء الأرقام تلقائياً عند الفتح (•••••)</p>
              <p className="text-xs text-secondary mt-0.5">
                لما تفعّلها، أي مبلغ هيتحول لـ ••••• ومش هيظهر إلا لما تضغط على علامة العين في الشريط العلوي.
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(snapshot.preferences.privacyHideAmounts)}
              onChange={(e) => void updatePreferences({ privacyHideAmounts: e.target.checked })}
              className="w-5 h-5 accent-[var(--accent)] shrink-0"
            />
          </div>
          <button
            type="button"
            onClick={toggleAmountsVisibility}
            className="min-h-[38px] px-3.5 rounded-xl bg-surface border border-hairline text-xs font-semibold text-primary flex items-center gap-1.5"
          >
            {amountsHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{amountsHidden ? 'إظهار الأرقام دلوقتي' : 'إخفاء الأرقام دلوقتي'}</span>
          </button>
        </div>

        {/* Flexible Custom Password Setup */}
        <div className="space-y-3 border-t border-hairline pt-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-accent" />
              <h3 className="text-sm font-bold text-primary">
                {isAuthConfigured ? 'تغيير أو إلغاء كلمة المرور' : 'إنشاء كلمة مرور لحماية التطبيق'}
              </h3>
            </div>
            {isAuthConfigured && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-lg">
                القفل مفعّل ومشفّر محلياً
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            تقدر تكتب أي كلمة مرور تعجبك: أرقام بس (بأي عدد)، حروف عربي أو إنجليزي، رموز، أو خليط بينهم.
          </p>

          <form onSubmit={(e) => void handleSavePassword(e)} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={isAuthConfigured ? 'كلمة المرور الجديدة' : 'اكتب كلمة المرور'}
                  className="w-full min-h-[44px] rounded-xl border border-hairline bg-subtle pl-10 pr-3 text-sm text-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((p) => !p)}
                  aria-label="إظهار كلمة المرور"
                  className="absolute left-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-muted"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <input
                type={showNewPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="تأكيد كلمة المرور"
                className="w-full min-h-[44px] rounded-xl border border-hairline bg-subtle px-3 text-sm text-primary"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={securityBusy}
                className="min-h-[42px] px-4 rounded-xl bg-accent text-white text-xs font-semibold disabled:opacity-60"
              >
                {isAuthConfigured ? 'تحديث كلمة المرور' : 'حفظ وتفعيل كلمة المرور'}
              </button>
              {isAuthConfigured && (
                <button
                  type="button"
                  onClick={handleDisableLock}
                  className="min-h-[42px] px-4 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  إلغاء القفل تماماً
                </button>
              )}
            </div>
          </form>

          {/* WebAuthn Biometrics */}
          <div className="rounded-xl border border-hairline bg-canvas p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Fingerprint className="w-5 h-5 text-accent shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-primary">الدخول بالبصمة / Face ID (WebAuthn)</p>
                <p className="text-[11px] text-muted">
                  {biometricSupported
                    ? 'متاح على جهازك — اربطه مع كلمة المرور للفتح السريع.'
                    : 'لو المتصفح بيدعم مستشعر البصمة تقدر تجربه؛ وفي أي وقت كلمة المرور شغالة كبديل أساسي.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={securityBusy}
              onClick={() => void handleToggleBiometric()}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold shrink-0 ${
                snapshot.preferences.biometricEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'border border-hairline bg-surface text-primary hover:bg-subtle'
              }`}
            >
              {snapshot.preferences.biometricEnabled ? 'مفعّلة · إيقاف' : 'تفعيل البصمة'}
            </button>
          </div>
        </div>

        {/* Protected Actions & Locked Sections / Accounts */}
        {isAuthConfigured && (
          <div className="space-y-4 border-t border-hairline pt-4">
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-secondary">عمليات حساسة تتطلب تأكيد الهوية:</h3>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-hairline p-3 cursor-pointer">
                <span className="text-xs font-semibold text-primary">
                  طلب التحقق عند إظهار الأرقام المخفية (•••••)
                </span>
                <input
                  type="checkbox"
                  checked={snapshot.preferences.protectedActions?.revealAmounts !== false}
                  onChange={(e) =>
                    void updatePreferences({
                      protectedActions: {
                        ...snapshot.preferences.protectedActions,
                        revealAmounts: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-[var(--accent)]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-hairline p-3 cursor-pointer">
                <span className="text-xs font-semibold text-primary">
                  طلب التحقق عند تعديل رصيد الحساب يدوياً أو تسوية الرصيد
                </span>
                <input
                  type="checkbox"
                  checked={snapshot.preferences.protectedActions?.editBalances !== false}
                  onChange={(e) =>
                    void updatePreferences({
                      protectedActions: {
                        ...snapshot.preferences.protectedActions,
                        editBalances: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-[var(--accent)]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-secondary">قفل أقسام معينة بكلمة المرور/البصمة:</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LOCKABLE_SECTIONS.map((sec) => {
                  const locked = (snapshot.preferences.lockedSections || []).includes(sec.id);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => void toggleLockedSection(sec.id)}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors ${
                        locked
                          ? 'bg-accent-soft border-accent text-accent-soft'
                          : 'bg-canvas border-hairline text-secondary hover:bg-subtle'
                      }`}
                    >
                      <span className="truncate">{isEn ? sec.labelEn : sec.labelAr}</span>
                      {locked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {snapshot.accounts.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-secondary">قفل حسابات بعينها:</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {snapshot.accounts
                    .filter((a) => !a.isArchived)
                    .map((acc) => {
                      const locked = (snapshot.preferences.lockedAccountIds || []).includes(acc.id);
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => void toggleLockedAccount(acc.id)}
                          className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                            locked
                              ? 'bg-amber-500/15 border-amber-500/50 text-amber-800 dark:text-amber-200'
                              : 'bg-canvas border-hairline text-secondary hover:bg-subtle'
                          }`}
                        >
                          <span className="truncate">{acc.name}</span>
                          {locked ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <span className="text-[11px] text-muted">مفتوح</span>}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Interactive Sound & Critical Backup Guard */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-5 card-elevated">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {soundEnabled ? (
              <Volume2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <VolumeX className="w-5 h-5 text-muted" />
            )}
            <div>
              <h2 className="text-base font-bold text-primary">الأصوات التفاعلية</h2>
              <p className="text-xs text-muted">
                نغمات لطيفة عند إضافة عملية، حفظ، تسوية، أو تراجع (بتتولد محلياً من غير ملفات).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playSound('add')}
              className="min-h-[36px] px-3 rounded-xl border border-hairline text-xs font-semibold text-secondary hover:bg-subtle"
            >
              تجربة
            </button>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => {
                const next = e.target.checked;
                void updatePreferences({ soundEnabled: next });
              }}
              className="w-5 h-5 accent-[var(--accent)]"
            />
          </div>
        </div>

        <div className="border-t border-hairline pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            <div>
              <h3 className="text-sm font-bold text-primary">تنبيه النسخة الاحتياطية الإجباري</h3>
              <p className="text-xs text-muted">
                لو عدت المدة دي من غير ما تاخد نسخة احتياطية JSON، هيظهرلك شريط تحذير أحمر وتنبيه لحماية بياناتك.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[3, 7, 14].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => void updatePreferences({ backupReminderDays: d })}
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                  reminderDays === d
                    ? 'bg-accent text-white border-accent'
                    : 'bg-subtle border-hairline text-secondary hover:text-primary'
                }`}
              >
                كل {d} أيام
              </button>
            ))}

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={90}
                value={customDaysInput}
                onChange={(e) => setCustomDaysInput(e.target.value)}
                className="w-20 min-h-[40px] px-2.5 rounded-xl border border-hairline bg-subtle text-xs text-primary text-center tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  const parsed = Math.max(1, Math.min(90, Number(customDaysInput) || 7));
                  void updatePreferences({ backupReminderDays: parsed });
                  pushToast('success', `تم ضبط التذكير كل ${parsed} يوم.`);
                }}
                className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-semibold text-primary hover:bg-subtle"
              >
                تحديد مخصص
              </button>
            </div>
          </div>

          <div
            className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
              backupStatus.isOverdue ? 'tint-rose' : 'tint-emerald'
            }`}
          >
            <div className="text-xs">
              <p className="font-bold text-primary">
                {backupStatus.hasBackedUpBefore
                  ? `مر ${backupStatus.daysSinceBackup} يوم على آخر نسخة احتياطية`
                  : `مر ${backupStatus.daysSinceBackup} يوم ومفيش نسخة احتياطية لسه`}
              </p>
              <p className="text-secondary mt-0.5">
                الحد الحالي للتنبيه: كل {backupStatus.reminderDays} أيام
              </p>
            </div>
            <button
              type="button"
              onClick={() => void exportBackupNow()}
              className="min-h-[40px] px-3.5 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>اعمل نسخة الآن</span>
            </button>
          </div>
        </div>
      </section>

      {/* Theme Mode */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4 card-elevated">
        <h2 className="text-base font-bold text-primary">الشكل والألوان</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {themes.map((t) => {
            const Icon = t.icon;
            const active = themeMode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => void updatePreferences({ themeMode: t.id })}
                className={`min-h-[52px] rounded-xl border p-3 flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-accent text-white border-accent'
                    : 'bg-subtle text-secondary border-hairline hover:text-primary'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="pt-2 space-y-2.5">
          <h3 className="text-xs font-bold text-muted">لون التطبيق المفضل</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {accents.map((a) => {
              const active = accentTheme === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => void updatePreferences({ accentTheme: a.id })}
                  className={`min-h-[48px] px-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold transition-colors ${
                    active
                      ? 'border-accent bg-accent-soft text-accent-soft'
                      : 'border-hairline bg-subtle text-secondary hover:text-primary'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className="w-5 h-5 rounded-full shrink-0"
                      style={{ backgroundColor: a.swatch }}
                    />
                    <span>{a.label}</span>
                  </span>
                  {active && <Check className="w-4 h-4" />}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PWA Install & Offline Info */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated">
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-5 h-5 text-accent" />
          <h2 className="text-base font-bold text-primary">تثبيت التطبيق والشغل من غير نت</h2>
        </div>
        <p className="text-xs text-secondary leading-relaxed">
          «فلوسي» تطبيق ويب تقدمي (PWA) بيشتغل على موبايلك وجهازك من غير نت بعد أول مرة. كل بياناتك متخزنة محلياً في IndexedDB ومبتتبعتش لأي حتة.
        </p>

        {isInstalled ? (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            التطبيق متثبت وشغال دلوقتي كتطبيق مستقل!
          </p>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>ثبّت «فلوسي» على الجهاز ده</span>
          </button>
        ) : isIOS ? (
          <p className="text-xs text-muted bg-subtle p-3 rounded-xl">
            عشان تثبّت التطبيق على الآيفون أو الآيباد: افتح قايمة المشاركة في Safari واختار «إضافة إلى الشاشة الرئيسية».
          </p>
        ) : (
          <p className="text-xs text-muted bg-subtle p-3 rounded-xl">
            تقدر تثبّت التطبيق من شريط العنوان في Chrome أو Edge وتختار «تثبيت فلوسي» عشان يشتغل معاك من غير نت.
          </p>
        )}
      </section>

      {/* Demo Mode (Isolated) */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3 card-elevated">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-primary">الوضع التجريبي المعزول</h2>
            <p className="text-xs text-muted leading-relaxed">
              تقدر تجرّب كل مميزات التطبيق ببيانات مصرية جاهزة في قاعدة بيانات لوحدها تماماً من غير ما تقرب لبياناتك الحقيقية أو تلخبطها.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void toggleDemoMode(!demoMode)}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
              demoMode
                ? 'bg-amber-600 text-white'
                : 'border border-hairline text-primary hover:bg-subtle'
            }`}
          >
            {demoMode ? 'اقفل الوضع التجريبي' : 'شغّل الوضع التجريبي'}
          </button>
        </div>
      </section>

      {/* Privacy & Data Reset */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4 card-elevated">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <h2 className="text-base font-bold text-primary">الخصوصية ومسح البيانات</h2>
        </div>
        <p className="text-xs text-secondary leading-relaxed">
          مفيش تسجيل دخول ولا سيرفرات ولا رفع لبياناتك. العملة هي الجنيه المصري (ج.م) بس، وكل الحسابات بتتعمل بالقروش (أرقام صحيحة) عشان ميبقاش فيه أي فرق كسور.
        </p>

        <button
          type="button"
          onClick={() => {
            if (isAuthConfigured) {
              requestAuth('تأكيد الهوية قبل مسح كل البيانات', () => setConfirmResetOpen(true));
            } else {
              setConfirmResetOpen(true);
            }
          }}
          className="min-h-[44px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2"
        >
          <Trash2 className="w-4 h-4" />
          <span>{demoMode ? 'صفّر البيانات التجريبية' : 'امسح كل بياناتي المحلية'}</span>
        </button>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="تأكيد مسح كل البيانات"
        message="متأكد إنك عايز تمسح كل الحسابات والعمليات والميزانيات من الجهاز ده؟ لو معكش نسخة احتياطية مش هتقدر ترجعهم."
        danger
        confirmLabel="أيوه، امسح كله"
        onConfirm={async () => {
          await resetAllData();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
