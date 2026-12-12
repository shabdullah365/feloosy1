import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  HandHeart,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type { AppLanguage, ArabicTone, EnglishTone } from '../../types/finance';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  startAtTour?: boolean;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onClose,
  startAtTour = false,
}) => {
  const { snapshot, updatePreferences, playSound } = useFinanceStore();
  const { language, isRTL, t, bi } = useI18n();

  const [step, setStep] = useState<'language' | 'tour'>(startAtTour ? 'tour' : 'language');
  const [slideIdx, setSlideIdx] = useState(0);
  const [nameInput, setNameInput] = useState(snapshot.preferences.userName || '');
  const touchStartX = useRef<number | null>(null);

  if (!open) return null;

  const selectedLang: AppLanguage = snapshot.preferences.language === 'en' ? 'en' : 'ar';
  const selectedArTone: ArabicTone = snapshot.preferences.arabicTone === 'msa' ? 'msa' : 'eg';
  const selectedEnTone: EnglishTone =
    snapshot.preferences.englishTone === 'formal' ? 'formal' : 'casual';

  const slides = [
    {
      icon: Layers,
      accent: 'bg-teal-600',
      title: bi(
        'افصل بين «نوع المصروف» و«الجهة / السياق»',
        'الفصل الذكي بين التصنيف والسياق',
        'Separate "What You Spent On" from "Context"',
        'Dual-Dimension Categorization'
      ),
      desc: bi(
        'نفس المواصلات أو الأكل ممكن يتسجلوا تبع «البيت» أو «الشغل» أو «شخصي». كده تعرف صافي ربح شغلك ومصاريف بيتك لوحدهم بدقة.',
        'ميّز بين طبيعة البند (طعام، مواصلات) وسياقه (البيت، الشغل، شخصي) للحصول على تقارير مالية دقيقة لكل جانب.',
        'Log the same ride or meal under Home, Work, or Personal so your home budget and work net profit never mix up.',
        'Tag transactions with both Category and Context Group (Home, Work, Personal) for exact departmental reporting.'
      ),
    },
    {
      icon: Zap,
      accent: 'bg-amber-600',
      title: bi(
        'الأزرار السريعة الذكية + تراجع في 4 ثواني',
        'الأزرار السريعة الذكية مع التراجع الفوري',
        'Smart Quick Actions + 4s Instant Undo',
        'Rapid Execution & Price Versioning'
      ),
      desc: bi(
        'سجّل قهوتك أو مواصلاتك بضغطة واحدة، ولو غلطت اضغط «تراجع فوري» من الرسالة. ولما السعر يغلي اضغط مطولاً لتحديثه بدون ما تبوظ الشهور القديمة.',
        'سجّل نفقاتك اليومية بنقرة واحدة مع إمكانية التراجع الفوري، أو عدّل السعر مع حماية السجلات التاريخية السابقة.',
        'Tap once to log daily items with an inline Undo toast. Long-press any button to update prices without rewriting past months.',
        'Execute frequent transactions in one click and apply price updates only to future entries or custom date ranges.'
      ),
    },
    {
      icon: Target,
      accent: 'bg-blue-600',
      title: bi(
        'ميزانيات مرنة + جمعيات + فواتير وديون',
        'إدارة شاملة للميزانيات والجمعيات والالتزامات',
        'Discovery Budgets, Gamiyat, Bills & Debts',
        'Hierarchical Budgets & Obligation Tracking'
      ),
      desc: bi(
        'راقب صرف البيت بوضع «المتابعة» الأول قبل ما تحط سقف محدد، وتابع أقساط جمعياتك ومواعيد القبض والديون في مكان واحد.',
        'ابدأ بميزانيات المتابعة لاكتشاف متوسط الإنفاق، مع متابعة كاملة لأقساط الجمعيات والفواتير والديون.',
        'Discover real monthly averages before capping budgets, and track rotating savings circles, recurring bills, and debts.',
        'Monitor exploratory spending averages, rotating savings groups, recurring obligations, and receivables.'
      ),
    },
    {
      icon: ShieldCheck,
      accent: 'bg-indigo-600',
      title: bi(
        'خصوصية 100% ومن غير نت ولا سيرفرات',
        'خصوصية كاملة وعمل تام دون إنترنت',
        '100% Private & Works Completely Offline',
        'Strict Local Storage & Privacy Protection'
      ),
      desc: bi(
        'كل مليم متخزن على جهازك إنت وبس (IndexedDB). شغّل زرار العين لإخفاء الأرقام في المواصلات، واقفل أي كارت ببصمتك أو كلمة سر.',
        'تحفظ جميع بياناتك محلياً على جهازك فقط، مع زر فوري لإخفاء الأرصدة وإمكانية قفل البطاقات الحساسة.',
        'Zero cloud, zero logins. Everything lives safely on your device with instant Eye masking and optional card locks.',
        'All records remain strictly inside local IndexedDB storage with instant amount masking and credential locks.'
      ),
    },
    {
      icon: HandHeart,
      accent: 'bg-amber-700',
      title: bi(
        'محفظة الصدقات (استثمار عند الله)',
        'محفظة الصدقات — تجارةٌ لن تبور',
        'Optional Sadaqah Wallet (Investment with God)',
        'Optional Charitable Portfolio'
      ),
      desc: bi(
        'ميزة اختيارية في كارت ذهبي مستقل؛ بتخصم الصدقة من رصيد حسابك بصدق بس مستحيل تحسبها خسارة أو تقلل ميزانية الشهر.',
        'ميزة اختيارية توثق تبرعاتك وصدقاتك في بطاقة ذهبية مستقلة؛ تُخصم من الحساب دون أن تُسجل كخسارة أو مصروف.',
        'An optional golden card that tracks charity accurately from your wallet balance without counting as expense losses.',
        'An optional ledger module that reconciles account deductions while excluding charitable gifts from expense deficits.'
      ),
      isSadaqahSlide: true,
    },
  ];

  const handleFinish = async () => {
    playSound('save');
    await updatePreferences({
      userName: nameInput.trim() || snapshot.preferences.userName,
      namePromptDismissed: true,
      onboardingCompleted: true,
    });
    onClose();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 40) return;
    const goNext = isRTL ? dx > 0 : dx < 0;
    if (goNext) {
      setSlideIdx((prev) => Math.min(slides.length - 1, prev + 1));
    } else {
      setSlideIdx((prev) => Math.max(0, prev - 1));
    }
  };

  const activeSlide = slides[slideIdx];
  const SlideIcon = activeSlide.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-3xl bg-surface border border-hairline shadow-2xl overflow-hidden my-auto">
        {/* Top bar */}
        <div className="px-5 pt-4 pb-3 border-b border-hairline flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-accent text-white font-bold flex items-center justify-center text-sm">
              {isRTL ? 'ف' : 'F'}
            </div>
            <div>
              <h2 className="text-sm font-bold text-primary">{t('appName')}</h2>
              <p className="text-[11px] text-muted">{t('appTagline')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleFinish()}
            className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-secondary hover:bg-subtle"
          >
            {t('onboardingSkip')}
          </button>
        </div>

        {step === 'language' ? (
          <div className="p-5 space-y-5">
            <div className="flex items-center gap-2 text-primary">
              <Globe className="w-5 h-5 text-accent" />
              <h3 className="text-base font-bold">{t('onboardingChooseLang')}</h3>
            </div>

            {/* 4 Tone Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  void updatePreferences({ language: 'ar', arabicTone: 'eg' })
                }
                className={`p-3.5 rounded-2xl border text-start transition-all ${
                  selectedLang === 'ar' && selectedArTone === 'eg'
                    ? 'border-accent bg-accent-soft/60 ring-1 ring-accent'
                    : 'border-hairline bg-subtle/40 hover:bg-subtle'
                }`}
              >
                <p className="text-sm font-bold text-primary">العربية · عامي مصري</p>
                <p className="text-xs text-secondary mt-0.5">ودودة وسهلة وبسيطة</p>
              </button>

              <button
                type="button"
                onClick={() =>
                  void updatePreferences({ language: 'ar', arabicTone: 'msa' })
                }
                className={`p-3.5 rounded-2xl border text-start transition-all ${
                  selectedLang === 'ar' && selectedArTone === 'msa'
                    ? 'border-accent bg-accent-soft/60 ring-1 ring-accent'
                    : 'border-hairline bg-subtle/40 hover:bg-subtle'
                }`}
              >
                <p className="text-sm font-bold text-primary">العربية · فصحى ميسّرة</p>
                <p className="text-xs text-secondary mt-0.5">لغة عربية رسمية واضحة</p>
              </button>

              <button
                type="button"
                onClick={() =>
                  void updatePreferences({ language: 'en', englishTone: 'casual' })
                }
                className={`p-3.5 rounded-2xl border text-start transition-all ${
                  selectedLang === 'en' && selectedEnTone === 'casual'
                    ? 'border-accent bg-accent-soft/60 ring-1 ring-accent'
                    : 'border-hairline bg-subtle/40 hover:bg-subtle'
                }`}
              >
                <p className="text-sm font-bold text-primary">English · Friendly</p>
                <p className="text-xs text-secondary mt-0.5">Warm, clear & conversational</p>
              </button>

              <button
                type="button"
                onClick={() =>
                  void updatePreferences({ language: 'en', englishTone: 'formal' })
                }
                className={`p-3.5 rounded-2xl border text-start transition-all ${
                  selectedLang === 'en' && selectedEnTone === 'formal'
                    ? 'border-accent bg-accent-soft/60 ring-1 ring-accent'
                    : 'border-hairline bg-subtle/40 hover:bg-subtle'
                }`}
              >
                <p className="text-sm font-bold text-primary">English · Formal</p>
                <p className="text-xs text-secondary mt-0.5">Structured & professional</p>
              </button>
            </div>

            {/* Optional Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-secondary block">
                {t('onboardingNamePrompt')}
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={t('onboardingNamePlaceholder')}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSlideIdx(0);
                setStep('tour');
              }}
              className="w-full min-h-[46px] rounded-2xl bg-accent text-white text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t('onboardingNext')}</span>
            </button>
          </div>
        ) : (
          <div
            className="p-5 space-y-5"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {/* Interactive Slide Card */}
            <div className="rounded-2xl bg-subtle/60 border border-hairline p-5 space-y-3 min-h-[220px] flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div
                    className={`w-12 h-12 rounded-2xl ${activeSlide.accent} text-white flex items-center justify-center shadow-sm`}
                  >
                    <SlideIcon className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-muted tabular-nums">
                    {slideIdx + 1} / {slides.length}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-primary leading-snug">
                  {activeSlide.title}
                </h3>
                <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                  {activeSlide.desc}
                </p>
              </div>

              {activeSlide.isSadaqahSlide && (
                <label className="mt-2 flex items-center justify-between gap-3 rounded-xl tint-sadaqah p-3 cursor-pointer">
                  <span className="text-xs font-bold text-primary">
                    {t('settingsSadaqahToggle')}
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(snapshot.preferences.sadaqahEnabled)}
                    onChange={(e) =>
                      void updatePreferences({ sadaqahEnabled: e.target.checked })
                    }
                    className="w-5 h-5 accent-amber-600"
                  />
                </label>
              )}
            </div>

            {/* Dots */}
            <div className="flex items-center justify-center gap-2">
              {slides.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === slideIdx ? 'w-7 bg-accent' : 'w-2.5 bg-hairline'
                  }`}
                />
              ))}
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (slideIdx === 0) {
                    setStep('language');
                  } else {
                    setSlideIdx((i) => i - 1);
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl border border-hairline text-xs font-semibold text-primary flex items-center gap-1"
              >
                {isRTL ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{t('onboardingPrev')}</span>
              </button>

              {slideIdx < slides.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => i + 1)}
                  className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-xs font-bold flex items-center gap-1"
                >
                  <span>{t('onboardingNext')}</span>
                  {isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleFinish()}
                  className="min-h-[44px] px-6 rounded-xl bg-accent text-white text-xs font-bold"
                >
                  {t('onboardingStart')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
