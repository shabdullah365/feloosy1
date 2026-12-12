import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { HelpPageKey } from '../../data/pageHelpGuides';
import { useI18n } from '../../i18n/useI18n';

interface VisualTourStep {
  title: string;
  caption: string;
  visualType:
    | 'kpi_balance'
    | 'quick_actions_undo'
    | 'context_split'
    | 'budget_track_cap'
    | 'sadaqah_gold'
    | 'cards_privacy'
    | 'gamiyat_cycle'
    | 'tools_grid';
}

interface LazyVisualTourProps {
  pageKey: HelpPageKey;
  onSwitchToText: () => void;
  onClose: () => void;
}

const TourSvgIllustration: React.FC<{
  type: VisualTourStep['visualType'];
  isEn: boolean;
}> = ({ type, isEn }) => {
  switch (type) {
    case 'quick_actions_undo':
      return (
        <svg viewBox="0 0 360 170" className="w-full h-44 rounded-2xl bg-subtle/80 border border-hairline">
          <rect x="20" y="16" width="320" height="34" rx="10" fill="#064e3b" />
          <text x="195" y="37" textAnchor="middle" fill="#ecfdf5" fontSize="11" fontWeight="700">
            {isEn ? 'Coffee 65 EGP · Today: 1×' : 'تم تسجيل قهوة 65 ج.م · اليوم: 1'}
          </text>
          <rect x="30" y="22" width="76" height="22" rx="7" fill="#10b981" />
          <text x="68" y="37" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700">
            {isEn ? 'Undo Now' : 'تراجع فوري'}
          </text>
          {/* 3 Quick Action Tiles */}
          <rect x="24" y="66" width="96" height="82" rx="14" className="fill-surface stroke-hairline" stroke="#cbd5e1" strokeWidth="1" />
          <circle cx="72" cy="94" r="14" fill="#9a6b3b" />
          <text x="72" y="124" textAnchor="middle" className="fill-current text-primary" fontSize="11" fontWeight="700">
            {isEn ? 'Coffee' : 'قهوة الصبح'}
          </text>
          <text x="72" y="139" textAnchor="middle" fill="#059669" fontSize="10" fontWeight="700">
            65 {isEn ? 'EGP' : 'ج.م'}
          </text>

          <rect x="132" y="66" width="96" height="82" rx="14" className="fill-surface" stroke="#cbd5e1" strokeWidth="1" />
          <circle cx="180" cy="94" r="14" fill="#d97706" />
          <text x="180" y="124" textAnchor="middle" className="fill-current text-primary" fontSize="11" fontWeight="700">
            {isEn ? 'Ride' : 'مواصلات'}
          </text>
          <text x="180" y="139" textAnchor="middle" fill="#059669" fontSize="10" fontWeight="700">
            20 {isEn ? 'EGP' : 'ج.م'}
          </text>

          <rect x="240" y="66" width="96" height="82" rx="14" className="fill-surface" stroke="#0f766e" strokeWidth="1.5" strokeDasharray="4 2" />
          <text x="288" y="102" textAnchor="middle" fill="#0f766e" fontSize="11" fontWeight="700">
            {isEn ? 'Hold 0.5s' : 'ضغطة مطولة'}
          </text>
          <text x="288" y="120" textAnchor="middle" className="fill-current text-secondary" fontSize="9.5">
            {isEn ? 'Edit price scope' : 'لتعديل السعر والتاريخ'}
          </text>
        </svg>
      );

    case 'context_split':
      return (
        <svg viewBox="0 0 360 170" className="w-full h-44 rounded-2xl bg-subtle/80 border border-hairline">
          <rect x="115" y="14" width="130" height="32" rx="10" fill="#0f766e" />
          <text x="180" y="34" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700">
            {isEn ? 'Category: Transport' : 'التصنيف: مواصلات'}
          </text>
          <path d="M145 48 L95 78 M215 48 L265 78" stroke="#64748b" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="24" y="80" width="142" height="72" rx="14" className="fill-surface" stroke="#2563eb" strokeWidth="1.5" />
          <text x="95" y="106" textAnchor="middle" fill="#2563eb" fontSize="12" fontWeight="700">
            {isEn ? 'Group: Work' : 'المجموعة: الشغل'}
          </text>
          <text x="95" y="128" textAnchor="middle" className="fill-current text-secondary" fontSize="10">
            {isEn ? 'Deducts from Work Profit' : 'يتحسب ضمن تكلفة الشغل'}
          </text>
          <rect x="194" y="80" width="142" height="72" rx="14" className="fill-surface" stroke="#059669" strokeWidth="1.5" />
          <text x="265" y="106" textAnchor="middle" fill="#059669" fontSize="12" fontWeight="700">
            {isEn ? 'Group: Home' : 'المجموعة: البيت'}
          </text>
          <text x="265" y="128" textAnchor="middle" className="fill-current text-secondary" fontSize="10">
            {isEn ? 'Counts toward Home Budget' : 'يتحسب في ميزانية البيت'}
          </text>
        </svg>
      );

    case 'sadaqah_gold':
      return (
        <svg viewBox="0 0 360 170" className="w-full h-44 rounded-2xl bg-subtle/80 border border-hairline">
          <defs>
            <linearGradient id="sadGoldTour" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="100%" stopColor="#d1fae5" />
            </linearGradient>
          </defs>
          <rect x="22" y="18" width="316" height="78" rx="16" fill="url(#sadGoldTour)" stroke="#d97706" strokeWidth="1.2" />
          <text x="180" y="42" textAnchor="middle" fill="#92400e" fontSize="12" fontWeight="800">
            {isEn ? 'Investment with God — Never Fails' : 'استثمار عند الله — تجارة لن تبور'}
          </text>
          <text x="180" y="64" textAnchor="middle" fill="#065f46" fontSize="15" fontWeight="800">
            1,250 {isEn ? 'EGP' : 'ج.م'} · 5.4% {isEn ? 'of income' : 'من الدخل'}
          </text>
          <text x="180" y="83" textAnchor="middle" fill="#78350f" fontSize="9.5">
            {isEn ? 'Deducts wallet balance · Zero expense loss' : 'يخصم من الرصيد · لا يُحسب خسارة أو مصروف'}
          </text>
          <rect x="26" y="110" width="148" height="42" rx="12" className="fill-surface" stroke="#cbd5e1" />
          <text x="100" y="135" textAnchor="middle" className="fill-current text-primary" fontSize="10.5" fontWeight="700">
            {isEn ? 'Resala Charity · 1-Tap' : 'جمعية رسالة · لمسة واحدة'}
          </text>
          <rect x="186" y="110" width="148" height="42" rx="12" className="fill-surface" stroke="#cbd5e1" />
          <text x="260" y="135" textAnchor="middle" className="fill-current text-primary" fontSize="10.5" fontWeight="700">
            {isEn ? 'Bait Al-Zakat · Custom' : 'بيت الزكاة · جهات مخصصة'}
          </text>
        </svg>
      );

    case 'budget_track_cap':
      return (
        <svg viewBox="0 0 360 170" className="w-full h-44 rounded-2xl bg-subtle/80 border border-hairline">
          <rect x="24" y="18" width="312" height="58" rx="14" className="fill-surface" stroke="#2563eb" strokeWidth="1.2" />
          <text x="40" y="41" fill="#2563eb" fontSize="11" fontWeight="700">
            {isEn ? '1. Track Mode (Discovery)' : '١. وضع المتابعة واكتشاف المتوسط'}
          </text>
          <text x="40" y="59" className="fill-current text-secondary" fontSize="10">
            {isEn ? 'Measures daily pace before setting limits' : 'يحسبلك صرف البيت الحقيقي قبل تحديد سقف'}
          </text>

          <rect x="24" y="90" width="312" height="62" rx="14" className="fill-surface" stroke="#059669" strokeWidth="1.2" />
          <text x="40" y="112" fill="#059669" fontSize="11" fontWeight="700">
            {isEn ? '2. Fixed Cap Mode (Alerts 80% / 100%)' : '٢. وضع السقف المحدد (تنبيه 80% و100%)'}
          </text>
          <rect x="40" y="124" width="280" height="12" rx="6" fill="#e2e8f0" />
          <rect x="40" y="124" width="215" height="12" rx="6" fill="#10b981" />
        </svg>
      );

    case 'cards_privacy':
      return (
        <svg viewBox="0 0 360 170" className="w-full h-44 rounded-2xl bg-subtle/80 border border-hairline">
          <rect x="24" y="20" width="190" height="118" rx="16" fill="#1e3a8a" />
          <text x="40" y="46" fill="#93c5fd" fontSize="10">VISA · **** 8687</text>
          <text x="40" y="84" fill="#ffffff" fontSize="18" fontWeight="800">••••• {isEn ? 'EGP' : 'ج.م'}</text>
          <text x="40" y="114" fill="#bfdbfe" fontSize="10">
            {isEn ? '100% Local Encrypted' : 'محفوظ محلياً + وضع الخصوصية'}
          </text>
          <rect x="228" y="34" width="110" height="90" rx="14" className="fill-surface" stroke="#cbd5e1" />
          <circle cx="283" cy="64" r="14" fill="#6366f1" opacity="0.18" />
          <text x="283" y="68" textAnchor="middle" fill="#4f46e5" fontSize="12" fontWeight="700">🔒</text>
          <text x="283" y="96" textAnchor="middle" className="fill-current text-primary" fontSize="10.5" fontWeight="700">
            {isEn ? 'Card & Eye Lock' : 'إخفاء وقفل الكارت'}
          </text>
        </svg>
      );

    case 'gamiyat_cycle':
      return (
        <svg viewBox="0 0 360 170" className="w-full h-44 rounded-2xl bg-subtle/80 border border-hairline">
          {[1, 2, 3, 4, 5].map((n, idx) => {
            const x = 28 + idx * 62;
            const paid = n <= 2;
            const payout = n === 4;
            return (
              <g key={n}>
                <rect
                  x={x}
                  y="30"
                  width="52"
                  height="64"
                  rx="12"
                  fill={paid ? '#059669' : payout ? '#d97706' : '#ffffff'}
                  stroke={paid || payout ? 'none' : '#cbd5e1'}
                />
                <text
                  x={x + 26}
                  y="56"
                  textAnchor="middle"
                  fill={paid || payout ? '#ffffff' : '#334155'}
                  fontSize="12"
                  fontWeight="800"
                >
                  #{n}
                </text>
                <text
                  x={x + 26}
                  y="76"
                  textAnchor="middle"
                  fill={paid || payout ? '#fef3c7' : '#64748b'}
                  fontSize="9"
                >
                  {paid ? (isEn ? 'Paid' : 'مدفوع') : payout ? (isEn ? 'Payout' : 'قبضك') : (isEn ? 'Next' : 'قادم')}
                </text>
              </g>
            );
          })}
          <text x="180" y="132" textAnchor="middle" className="fill-current text-secondary" fontSize="11" fontWeight="600">
            {isEn ? 'Track every installment & payout without distorting income' : 'متابعة كل قسط ودور القبض بدون التأثير على تقارير الدخل'}
          </text>
        </svg>
      );

    case 'kpi_balance':
    case 'tools_grid':
    default:
      return (
        <svg viewBox="0 0 360 170" className="w-full h-44 rounded-2xl bg-subtle/80 border border-hairline">
          <rect x="24" y="18" width="312" height="58" rx="16" fill="#0f766e" />
          <text x="180" y="42" textAnchor="middle" fill="#ccfbf1" fontSize="10.5">
            {isEn ? 'Total Net Balance Across Wallets' : 'صافي فلوسك في كل الحسابات'}
          </text>
          <text x="180" y="64" textAnchor="middle" fill="#ffffff" fontSize="17" fontWeight="800">
            48,200 {isEn ? 'EGP' : 'ج.م'}
          </text>
          <rect x="24" y="92" width="96" height="58" rx="12" className="fill-surface" stroke="#cbd5e1" />
          <text x="72" y="116" textAnchor="middle" fill="#059669" fontSize="11" fontWeight="700">
            {isEn ? 'Income' : 'الدخل'}
          </text>
          <text x="72" y="135" textAnchor="middle" className="fill-current text-primary" fontSize="11" fontWeight="700">
            22,000
          </text>

          <rect x="132" y="92" width="96" height="58" rx="12" className="fill-surface" stroke="#cbd5e1" />
          <text x="180" y="116" textAnchor="middle" fill="#e11d48" fontSize="11" fontWeight="700">
            {isEn ? 'Expenses' : 'المصاريف'}
          </text>
          <text x="180" y="135" textAnchor="middle" className="fill-current text-primary" fontSize="11" fontWeight="700">
            9,580
          </text>

          <rect x="240" y="92" width="96" height="58" rx="12" className="fill-surface" stroke="#cbd5e1" />
          <text x="288" y="116" textAnchor="middle" fill="#0284c7" fontSize="11" fontWeight="700">
            {isEn ? 'Net' : 'الصافي'}
          </text>
          <text x="288" y="135" textAnchor="middle" className="fill-current text-primary" fontSize="11" fontWeight="700">
            +12,420
          </text>
        </svg>
      );
  }
};

export const LazyVisualTour: React.FC<LazyVisualTourProps> = ({
  pageKey,
  onSwitchToText,
  onClose,
}) => {
  const { language, isRTL, bi, t } = useI18n();
  const isEn = language === 'en';
  const [stepIdx, setStepIdx] = useState(0);

  const steps: VisualTourStep[] = useMemo(() => {
    switch (pageKey) {
      case 'quick_actions':
        return [
          {
            visualType: 'quick_actions_undo',
            title: bi(
              'تسجيل بلمسة واحدة + تراجع في 4 ثواني',
              'التنفيذ الفوري مع التراجع السريع',
              'One-Tap Logging + 4s Instant Undo',
              'Single-Tap Execution & Immediate Reversal'
            ),
            caption: bi(
              'اختار التبويب (الكل / التصنيف / المجموعة) واضغط على الزر لتسجيل المعاملة فوراً. لو غلطت اضغط «تراجع فوري» من الرسالة الخضراء.',
              'اختر التبويب المناسب ثم اضغط لتسجيل العملية فوراً مع خيار التراجع الفوري لمدة 4 ثوانٍ.',
              'Filter by category or group, tap any button to log immediately, and hit Undo Now within 4 seconds if needed.',
              'Filter actions by scope, execute in one tap, and reverse within 4 seconds via the inline notification.'
            ),
          },
          {
            visualType: 'context_split',
            title: bi(
              'حماية التاريخ عند تعديل السعر بضغطة مطولة',
              'حفظ السجل التاريخي عند تعديل الأسعار',
              'Long-Press to Update Price Safely',
              'Historical Price Versioning Controls'
            ),
            caption: bi(
              'لو سعر القهوة أو المواصلات غلي، اضغط ضغطة مطولة على الزر وعدّل المبلغ واختار «المعاملات الجاية بس» أو «من تاريخ معين لحد النهارده».',
              'اضغط مطولاً على الزر لتعديل قيمته وتحديد نطاق التطبيق دون المساس بسجلات الأشهر السابقة.',
              'Long-press any Quick Action to edit its price and choose Future Only, Date Range to Today, or All Past.',
              'Long-press an action to select between future-only, date-range, or retrospective price updates.'
            ),
          },
        ];

      case 'sadaqah':
        return [
          {
            visualType: 'sadaqah_gold',
            title: bi(
              'محفظة الصدقات: استثمار عند الله',
              'محفظة الصدقات — تجارةٌ لن تبور',
              'Sadaqah Wallet — Golden Spiritual Tracker',
              'Charitable Portfolio — Isolated Accounting'
            ),
            caption: bi(
              'كل صدقة بتتخصم من حسابك بصدق عشان رصيدك يفضل مظبوط، بس عمرها ما تتحسب خسارة أو تبوظ ميزانية الشهر.',
              'تُخصم الصدقات بدقة من الحساب المختار دون أن تُحتسب ضمن مصاريف الاستهلاك أو حدود الميزانيات.',
              'Donations deduct from your chosen account accurately while staying completely isolated from expense losses and budgets.',
              'Contributions reconcile account balances while remaining excluded from operating expense ratios.'
            ),
          },
          {
            visualType: 'cards_privacy',
            title: bi(
              'جهات مصرية موثوقة + تذكير لطيف',
              'جهات خيرية معتمدة وتذكير دوري',
              'Pre-seeded Charities & Gentle Reminders',
              'Trusted Entities & Periodic Reminders'
            ),
            caption: bi(
              'سجّل بلمسة واحدة لبيت الزكاة أو رسالة أو مجدي يعقوب أو 57357 أو بنك الطعام، والتطبيق يفكرك لو عدى 30 يوم على جهة متعود عليها.',
              'تبرع بلمسة واحدة للجهات الجاهزة أو أضف جهاتك الخاصة مع تنبيه ودي إذا مر 30 يوماً دون تبرع.',
              'Donate in one tap to trusted charities or add custom recipients, with gentle >30 day analytics reminders.',
              'Log contributions in one click to preset or custom entities with automated 30-day continuity checks.'
            ),
          },
        ];

      case 'accounts':
        return [
          {
            visualType: 'cards_privacy',
            title: bi(
              'كروت ومحافظ مرئية + حماية بالبصمة',
              'إدارة البطاقات والمحافظ وحماية الأرصدة',
              'Visual Cards, Wallets & Lock Protection',
              'Visual Account Portfolio & Access Control'
            ),
            caption: bi(
              'نظم الكاش والبنك والفيزا والمحافظ في مكان واحد، واقفل أي حساب ادخار أو اخفي الأرقام من علامة العين فوق.',
              'نظّم حساباتك وبطاقاتك، واستخدم زر الخصوصية لإخفاء المبالغ أو قفل البطاقات الحساسة بكلمة المرور.',
              'Organize Cash, Banks, Cards, and Mobile Wallets visually, with per-card locks and instant privacy masking.',
              'Categorize accounts visually with optional per-account credential locks and instant masking.'
            ),
          },
        ];

      case 'add':
        return [
          {
            visualType: 'context_split',
            title: bi(
              'التصنيف (إيه الصرف؟) vs المجموعة (تبع مين؟)',
              'التمييز بين التصنيف والمجموعة',
              'Category (What) vs. Context Group (Why)',
              'Separating Category Type from Context Scope'
            ),
            caption: bi(
              'نفس المواصلات أو الأكل ممكن تسجلهم تبع «الشغل» فيتخصموا من أرباحه، أو تبع «البيت» فيتحسبوا في ميزانية البيت.',
              'حدّد نوع البند في التصنيف، والجهة في المجموعة (البيت/الشغل/شخصي) لفرز التقارير والميزانيات بدقة.',
              'Keep "Transport" as Category and pick "Work" or "Home" as Group so budgets and net profits stay crystal clear.',
              'Assign both transaction nature and organizational context for granular multi-dimensional reporting.'
            ),
          },
        ];

      case 'budgets':
        return [
          {
            visualType: 'budget_track_cap',
            title: bi(
              'ميزانية متابعة (اكتشاف) أو سقف محدد',
              'ميزانيات المتابعة المرنة والحدود الثابتة',
              'Discovery Tracking vs. Capped Budgets',
              'Exploratory Tracking vs. Threshold Enforcement'
            ),
            caption: bi(
              'ابدأ بوضع المتابعة عشان تعرف صرف البيت أو الشغل الفعلي الأول، وبعدين حوّله لسقف محدد بلمسة واحدة وتنبيهات عند 80%.',
              'ابدأ بوضع المتابعة لحساب متوسط الصرف الفعلي، ثم حوّله إلى سقف محدد مع تنبيهات استهلاك ذكية.',
              'Start in Track Mode to learn your true monthly average, then convert into a Capped Budget with 80% alerts.',
              'Evaluate actual burn rates in Track Mode before enforcing automated 80%/100% threshold caps.'
            ),
          },
        ];

      case 'gamiyat':
        return [
          {
            visualType: 'gamiyat_cycle',
            title: bi(
              'جدول الأقساط ودور القبض بالظبط',
              'متابعة أقساط الجمعيات ومواعيد القبض',
              'Interactive Installment & Payout Timeline',
              'Automated Rotating Savings Schedule'
            ),
            caption: bi(
              'سجل كل قسط بلمسة واحدة وحدد الحساب اللي قبضت فيه الفلوس من غير ما تبوظ إحصائيات الدخل والمصاريف.',
              'سجّل سداد كل قسط واستلام دورك مع تحديث الأرصدة بدقة ودون تشويه تقارير الدخل.',
              'Pay installments and receive your payout turn directly into any wallet without distorting monthly income.',
              'Record periodic contributions and payout receipts while maintaining cashflow report integrity.'
            ),
          },
        ];

      default:
        return [
          {
            visualType: 'kpi_balance',
            title: bi(
              'ملخصك المالي بالكامل في لمحة',
              'النظرة الشاملة لوضعك المالي',
              'Your Financial Snapshot at a Glance',
              'Executive Financial Overview'
            ),
            caption: bi(
              'تابع صافي فلوسك، دخلك، ومصاريفك، واضغط على أي كارت أو رقم عشان تشوف تفاصيله فوراً.',
              'تابع إجمالي أرصدتك وتدفقات الدخل والمصروفات مع إمكانية النقر على أي مؤشر لعرض التفاصيل.',
              'Monitor total balances, income, expenses, and tap any card or chart to drill into exact entries.',
              'Review net cash positions and tap KPI indicators for immediate transaction drill-down.'
            ),
          },
          {
            visualType: 'quick_actions_undo',
            title: bi(
              'أزرار سريعة ذكية وتراجع فوري',
              'أزرار سريعة لتسجيل العمليات في لحظة',
              'Smart Quick Actions & Instant Undo',
              'Rapid Entry Shortcuts & Instant Reversal'
            ),
            caption: bi(
              'سجل قهوتك أو مواصلاتك بضغطة واحدة، ولو غلطت دوس «تراجع فوري» من الرسالة اللي بتظهر فوق.',
              'نفّذ مصاريفك اليومية بنقرة واحدة مع خيار التراجع الفوري المباشر.',
              'Record recurring daily items in a single tap with a 4-second Instant Undo toast.',
              'Execute frequent entries in one tap with immediate 4-second toast reversal.'
            ),
          },
          {
            visualType: 'sadaqah_gold',
            title: bi(
              'تخصيص كامل للشريط السفلي، اللغات، والصدقات',
              'تخصيص شريط التنقل السفلي واللغات ومحفظة الصدقات',
              'Custom Bottom Bar, Multi-Tone & Sadaqah',
              'Navigation Bar Customization, Localization & Sadaqah'
            ),
            caption: bi(
              'من الإعدادات خصص أزرار الشريط السفلي (5 أو 7 أزرار حوالين +) وغير اللغة والأسلوب وشكل الأزرار السريعة وفعّل محفظة الصدقات — وكل ده شغال 100% من غير نت.',
              'خصّص أزرار شريط التنقل السفلي (5 أو 7 أزرار حول زر +) واللغة والأسلوب وتوزيع الأزرار السريعة ومحفظة الصدقات، مع عمل كامل دون إنترنت.',
              'Customize your bottom nav bar (5 or 7 buttons around +), switch language & tone, pick Quick Actions layouts, and enable Sadaqah — 100% offline.',
              'Configure the bottom navigation bar (5 or 7 buttons), localization tone, Quick Actions layout, and optional Sadaqah tracking completely offline.'
            ),
          },
        ];
    }
  }, [pageKey, bi]);

  const current = steps[Math.min(stepIdx, steps.length - 1)];

  return (
    <div className="space-y-4">
      <TourSvgIllustration type={current.visualType} isEn={isEn} />

      <div className="rounded-2xl bg-subtle/60 border border-hairline p-4 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-accent text-xs font-bold">
            <Sparkles className="w-4 h-4" />
            <span>
              {isEn
                ? `Step ${stepIdx + 1} of ${steps.length}`
                : `خطوة ${stepIdx + 1} من ${steps.length}`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {steps.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx ? 'w-6 bg-accent' : 'w-2 bg-hairline hover:bg-secondary/40'
                }`}
              />
            ))}
          </div>
        </div>
        <h4 className="text-sm font-bold text-primary pt-1">{current.title}</h4>
        <p className="text-xs sm:text-sm text-secondary leading-relaxed">{current.caption}</p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onSwitchToText}
          className="min-h-[42px] px-3 rounded-xl bg-subtle text-xs font-semibold text-primary hover:bg-subtle/80"
        >
          {t('helpTextGuideTitle')}
        </button>

        <div className="flex items-center gap-2">
          {stepIdx > 0 && (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="min-h-[42px] px-3 rounded-xl border border-hairline text-xs font-semibold text-primary flex items-center gap-1"
            >
              {isRTL ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              <span>{t('onboardingPrev')}</span>
            </button>
          )}
          {stepIdx < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="min-h-[42px] px-4 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1"
            >
              <span>{t('onboardingNext')}</span>
              {isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-accent text-white text-xs font-semibold"
            >
              {t('close')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default LazyVisualTour;
