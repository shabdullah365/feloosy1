import React, { Suspense, useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, HelpCircle, Images, Lightbulb, Sparkles } from 'lucide-react';
import { getPageHelpGuide, type HelpPageKey } from '../../data/pageHelpGuides';
import { useI18n } from '../../i18n/useI18n';
import { ModalSheet } from './ModalSheet';

const LazyVisualTour = React.lazy(() => import('./LazyVisualTour'));

interface PageHelpModalProps {
  open: boolean;
  onClose: () => void;
  pageKey: HelpPageKey;
}

type HelpMode = 'chooser' | 'visual' | 'text';

export const PageHelpModal: React.FC<PageHelpModalProps> = ({ open, onClose, pageKey }) => {
  const { toneKey, language, t, bi } = useI18n();
  const [mode, setMode] = useState<HelpMode>('chooser');

  useEffect(() => {
    if (open) {
      setMode('chooser');
    }
  }, [open, pageKey]);

  const guide = getPageHelpGuide(pageKey, toneKey);

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={`${t('helpButton')}: ${guide.title}`}
      maxWidth="max-w-2xl"
    >
      {mode === 'chooser' && (
        <div className="space-y-4 py-1">
          <p className="text-sm text-secondary leading-relaxed">{t('helpChooserTitle')}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('visual')}
              className="text-start rounded-2xl border-2 border-accent/40 bg-accent-soft/60 hover:border-accent p-4 transition-all space-y-2"
            >
              <div className="w-11 h-11 rounded-xl bg-accent text-white flex items-center justify-center">
                <Images className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-primary">{t('helpVisualTourTitle')}</h4>
                <p className="text-xs text-secondary mt-1 leading-relaxed">
                  {t('helpVisualTourDesc')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('text')}
              className="text-start rounded-2xl border border-hairline bg-subtle/60 hover:border-accent/50 p-4 transition-all space-y-2"
            >
              <div className="w-11 h-11 rounded-xl bg-surface border border-hairline text-primary flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-accent" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-primary">{t('helpTextGuideTitle')}</h4>
                <p className="text-xs text-secondary mt-1 leading-relaxed">
                  {t('helpTextGuideDesc')}
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {mode === 'visual' && (
        <Suspense
          fallback={
            <div className="py-12 text-center text-xs text-muted">
              {language === 'en' ? 'Preparing visual tour...' : 'بنجهز الجولة المصورة...'}
            </div>
          }
        >
          <LazyVisualTour
            pageKey={pageKey}
            onSwitchToText={() => setMode('text')}
            onClose={onClose}
          />
        </Suspense>
      )}

      {mode === 'text' && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMode('visual')}
              className="min-h-[36px] px-3 rounded-xl bg-accent-soft text-accent-soft text-xs font-semibold flex items-center gap-1.5"
            >
              <Images className="w-4 h-4" />
              <span>{t('helpVisualTourTitle')}</span>
            </button>
          </div>

          {/* 1. Overview */}
          <section className="rounded-2xl bg-accent-soft p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-accent-soft">
              <HelpCircle className="w-4 h-4" />
              <span>
                {bi(
                  'الصفحة دي بتعمل إيه؟',
                  'ما وظيفة هذه الصفحة؟',
                  'What does this page do?',
                  'Page Overview'
                )}
              </span>
            </div>
            <p className="text-sm text-primary leading-relaxed">{guide.overview}</p>
          </section>

          {/* 2. Features Breakdown */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <BookOpen className="w-4 h-4 text-accent" />
              <span>
                {bi(
                  'شرح كل زرار وخاصية في الصفحة',
                  'أهم المزايا والأزرار في الصفحة',
                  'Features & Controls Breakdown',
                  'Key Capabilities & Controls'
                )}
              </span>
            </div>
            <div className="divide-y divide-hairline rounded-2xl border border-hairline bg-surface">
              {guide.features.map((f) => (
                <div key={f.name} className="p-3.5 space-y-1">
                  <p className="text-xs font-bold text-primary">{f.name}</p>
                  <p className="text-xs text-secondary leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Real-Life Usage Scenarios */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Sparkles className="w-4 h-4 text-accent" />
              <span>
                {bi(
                  'سيناريوهات استخدام عملية',
                  'أمثلة وسيناريوهات عملية',
                  'Real-Life Examples',
                  'Practical Usage Scenarios'
                )}
              </span>
            </div>
            <div className="space-y-2.5">
              {guide.scenarios.map((sc, idx) => (
                <div
                  key={sc.title}
                  className="rounded-2xl bg-subtle border border-hairline p-3.5 space-y-1"
                >
                  <p className="text-xs font-bold text-primary">
                    {idx + 1}. {sc.title}
                  </p>
                  <p className="text-xs text-secondary leading-relaxed">{sc.steps}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Accounting Tips */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <span>
                {bi(
                  'نصايح مهمة عشان حساباتك تفضل مظبوطة',
                  'إرشادات هامة لدقة الحسابات',
                  'Tips for Accurate Balances',
                  'Accounting Accuracy Guidelines'
                )}
              </span>
            </div>
            <ul className="space-y-1.5">
              {guide.tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2 text-xs text-secondary leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            {t('close')}
          </button>
        </div>
      )}
    </ModalSheet>
  );
};
