import React from 'react';
import {
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  DatabaseBackup,
  FileUp,
  HandCoins,
  HandHeart,
  Palette,
  PiggyBank,
  Scale,
  Search,
  Sparkles,
  Tags,
  Target,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type { MainTab, QuickAction, SubView } from '../../types/finance';
import { SmartQuickActionsWidget } from '../common/SmartQuickActionsWidget';

interface MoreViewProps {
  onNavigateSubView: (view: SubView) => void;
  onNavigateTab?: (tab: MainTab) => void;
  onOpenOnboardingTour?: () => void;
  onOpenQuickActionConfirm?: (qa: QuickAction) => void;
}

export const MoreView: React.FC<MoreViewProps> = ({
  onNavigateSubView,
  onNavigateTab,
  onOpenOnboardingTour,
  onOpenQuickActionConfirm,
}) => {
  const { snapshot } = useFinanceStore();
  const { isRTL, t, bi } = useI18n();
  const ArrowChevron = isRTL ? ChevronLeft : ChevronRight;

  const menuSections: Array<{
    title: string;
    items: Array<{
      view?: SubView;
      tab?: MainTab;
      title: string;
      subtitle: string;
      icon: React.FC<{ className?: string }>;
      iconBgClass: string;
      badge?: string;
    }>;
  }> = [
    {
      title: bi(
        'الشاشات الرئيسية للحسابات والتحليل',
        'الشاشات الرئيسية للحسابات والتحليل',
        'Core Accounts & Analytics',
        'Core Financial Views'
      ),
      items: [
        {
          tab: 'accounts',
          title: bi(
            'الحسابات والكروت والمحافظ',
            'الحسابات والبطاقات والمحافظ',
            'Accounts, Cards & Wallets',
            'Accounts & Cards Portfolio'
          ),
          subtitle: bi(
            'اعرض كل حساباتك، أرصدتك، الكروت الافتراضية، وحركة كل حساب',
            'استعرض جميع حساباتك وأرصدتك وبطاقاتك وسجل حركاتها',
            'View balances, visual cards, transfers & per-account history',
            'Manage cash, banks, cards, balances & account history'
          ),
          icon: Wallet,
          iconBgClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        },
        {
          tab: 'analytics',
          title: bi(
            'التحليلات والتقارير المالية',
            'التحليلات والتقارير المالية',
            'Analytics & Reports',
            'Financial Analytics & Reporting'
          ),
          subtitle: bi(
            'رسوم بيانية تفاعلية وتحليل السياقات والمجموعات (البيت / الشغل / شخصي)',
            'رسوم بيانية تفاعلية وتحليل المجموعات والسياقات المالية',
            'Charts, Home/Work context profit & offline exports',
            'Interactive charts, context P&L & offline reporting'
          ),
          icon: BarChart3,
          iconBgClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
        },
      ],
    },
    {
      title: bi(
        'التخطيط والالتزامات والصدقات',
        'التخطيط والالتزامات والصدقات',
        'Planning, Obligations & Sadaqah',
        'Planning, Obligations & Charity'
      ),
      items: [
        {
          view: 'sadaqah',
          title: t('titleSadaqah'),
          subtitle: t('sadaqahHeroTitle'),
          icon: HandHeart,
          iconBgClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
          badge: snapshot.preferences.sadaqahEnabled
            ? bi('مفعّلة', 'مفعّلة', 'Active', 'Enabled')
            : bi('اختيارية', 'اختيارية', 'Opt-in', 'Optional'),
        },
        {
          view: 'transactions',
          title: t('titleTransactions'),
          subtitle: bi(
            'دوّر وفلتر في كل عملياتك وديونك وفواتيرك وحساباتك',
            'ابحث وصفِّ كافة عملياتك وحساباتك المالية',
            'Search and filter every transaction across your ledger',
            'Search and filter the complete transaction ledger'
          ),
          icon: Search,
          iconBgClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
        },
        {
          view: 'budgets',
          title: t('titleBudgets'),
          subtitle: bi(
            'حدد سقف صرف أسبوعي أو شهري للتصنيف أو الفرع أو المجموعة',
            'تابع مصاريفك بنظام الاكتشاف أو بسقف صرف محدد',
            'Track averages or set weekly/monthly spending caps',
            'Manage discovery and threshold-capped budgets'
          ),
          icon: Target,
          iconBgClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
        },
        {
          view: 'bills',
          title: t('titleBills'),
          subtitle: bi(
            'تابع مواعيد فواتيرك واشتراكاتك بالتأكيد اليدوي أو التسجيل التلقائي المحلي',
            'تتبّع الفواتير والالتزامات المتكررة تلقائياً أو يدوياً',
            'Track bills & recurring subscriptions on schedule',
            'Manage recurring obligations & local auto-posting'
          ),
          icon: CalendarClock,
          iconBgClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
        },
        {
          view: 'debts',
          title: t('titleDebts'),
          subtitle: bi(
            'سجّل السلف والديون وتابع التحصيل والسداد أول بأول',
            'سجّل الديون والمستحقات وتابع الدفعات الجزئية والكلية',
            'Track money owed to you and by you with partial payments',
            'Track receivables, payables & installment settlements'
          ),
          icon: HandCoins,
          iconBgClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
        },
        {
          view: 'savings',
          title: t('titleSavings'),
          subtitle: bi(
            'اعمل أهداف تحويش واحسب المطلوب أسبوعياً وشهرياً عشان توصل لهدفك',
            'خطّط لأهداف الادخار واحسب المعدل المطلوب للوصول إليها',
            'Set savings targets with weekly/monthly pace guidance',
            'Configure savings goals with automated pace calculation'
          ),
          icon: PiggyBank,
          iconBgClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
        },
        {
          view: 'gamiyat',
          title: t('titleGamiyat'),
          subtitle: bi(
            'تابع أقساط الجمعيات وميعاد القبض وسجل الفلوس هتدخل أنهي حساب',
            'إدارة أقساط الجمعيات ومواعيد الاستلام والحسابات المرتبطة',
            'Track savings circle installments and payout turns',
            'Manage rotating savings installments and payout receipts'
          ),
          icon: Users,
          iconBgClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
        },
        {
          view: 'reconciliation',
          title: t('titleReconciliation'),
          subtitle: bi(
            'قارن رصيد التطبيق بالرصيد الحقيقي في جيبك أو البنك وفسّر الفرق',
            'مطابقة رصيد التطبيق مع الرصيد الفعلي وتسوية الفروق',
            'Compare app balance with actual wallet or bank cash',
            'Reconcile book balances against physical or bank totals'
          ),
          icon: Scale,
          iconBgClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
        },
      ],
    },
    {
      title: bi(
        'التخصيص والأمان والبيانات',
        'التخصيص والأمان والبيانات',
        'Customization, Security & Data',
        'Preferences, Security & Data Management'
      ),
      items: [
        {
          view: 'settings',
          title: t('titleSettings'),
          subtitle: bi(
            'اللغة والأسلوب، شكل الأزرار السريعة، الرئيسية، القفل والأصوات',
            'اللغة والأسلوب، تخصيص الواجهة، الأمان والخصوصية',
            'Language & tone, UI layout, Quick Actions, lock & sounds',
            'Localization, interface settings, security & audio'
          ),
          icon: Palette,
          iconBgClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
        },
        {
          view: 'quick_actions',
          title: t('titleQuickActions'),
          subtitle: bi(
            'رتّب ونسّق أزرار التسجيل السريع وحماية البيانات القديمة',
            'إدارة الأزرار السريعة الذكية وحماية السجلات التاريخية',
            'Organize smart 1-tap shortcuts & price versioning',
            'Configure quick actions and historical price versioning'
          ),
          icon: Zap,
          iconBgClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
        },
        {
          view: 'categories',
          title: t('titleCategories'),
          subtitle: bi(
            'ضِيف وعدّل ورتّب التصنيفات والبنود الفرعية والمجموعات بأكثر من 160 أيقونة',
            'تعديل وترتيب التصنيفات والمجموعات مع مكتبة أيقونات شاملة',
            'Customize categories, subcategories & groups with 160+ icons',
            'Manage categories, context groups & 160+ icon library'
          ),
          icon: Tags,
          iconBgClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        },
        {
          view: 'import_export',
          title: t('titleImportExport'),
          subtitle: bi(
            'استورد CSV/XLSX وصدّر تقارير PDF و PNG و Excel بفلاتر مخصصة',
            'استيراد وتصدير التقارير بصيغ PDF و PNG و Excel و CSV',
            'Import CSV/XLSX and export filtered PDF, PNG & Excel',
            'Offline data import and multi-format report export'
          ),
          icon: FileUp,
          iconBgClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
        },
        {
          view: 'backup',
          title: t('titleBackup'),
          subtitle: bi(
            'احفظ نسخة محلية من كل بياناتك واسترجعها بأمان في أي وقت',
            'حفظ واستعادة نسخة احتياطية كاملة موثقة من بياناتك',
            'Create & restore SHA-256 verified offline JSON backups',
            'Generate and verify complete local database backups'
          ),
          icon: DatabaseBackup,
          iconBgClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
        },
      ],
    },
  ];

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Permanent App Quick Tour Button */}
      {onOpenOnboardingTour && (
        <button
          type="button"
          onClick={onOpenOnboardingTour}
          className="w-full rounded-2xl bg-accent-soft border border-accent/25 p-4 flex items-center justify-between gap-3 text-start hover:opacity-95 transition-opacity"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-accent text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-primary">{t('onboardingTourReplay')}</p>
              <p className="text-xs text-secondary truncate mt-0.5">
                {t('onboardingTourReplaySub')}
              </p>
            </div>
          </div>
          <ArrowChevron className="w-4 h-4 text-accent shrink-0" />
        </button>
      )}

      {/* Optional Quick Actions placement inside MoreView */}
      {snapshot.preferences.quickActionsPlacement === 'more' && (
        <SmartQuickActionsWidget
          onOpenManager={() => onNavigateSubView('quick_actions')}
          onOpenConfirmAction={onOpenQuickActionConfirm}
          onOpenSadaqah={() => onNavigateSubView('sadaqah')}
        />
      )}

      {menuSections.map((section) => (
        <section key={section.title} className="space-y-2.5">
          <h2 className="text-xs font-bold text-muted px-1">{section.title}</h2>
          <div className="rounded-2xl bg-surface border border-hairline divide-y divide-hairline overflow-hidden card-elevated">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.view || item.tab}
                  type="button"
                  onClick={() => {
                    if (item.tab && onNavigateTab) {
                      onNavigateTab(item.tab);
                    } else if (item.view) {
                      onNavigateSubView(item.view);
                    }
                  }}
                  className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-subtle/70 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.iconBgClass}`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-primary truncate">{item.title}</p>
                        {item.badge && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted truncate mt-0.5">{item.subtitle}</p>
                    </div>
                  </div>
                  <ArrowChevron className="w-4 h-4 text-muted shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
