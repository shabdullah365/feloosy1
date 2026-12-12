import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Redo2,
  Undo2,
  WifiOff,
} from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useI18n } from '../../i18n/useI18n';
import type { MainTab, SubView } from '../../types/finance';

interface HeaderProps {
  title: string;
  activeTab: MainTab;
  subView: SubView;
  canGoBack: boolean;
  onBack: () => void;
  onOpenNotifications: () => void;
  onOpenHelp: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  canGoBack,
  onBack,
  onOpenNotifications,
  onOpenHelp,
}) => {
  const {
    snapshot,
    unreadNotificationsCount,
    demoMode,
    toggleDemoMode,
    amountsHidden,
    toggleAmountsVisibility,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    undoLastAction,
    redoLastAction,
  } = useFinanceStore();
  const { isRTL, t, bi } = useI18n();
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const showHelpButton = snapshot.preferences.showHelpButtonInHeaders !== false;

  return (
    <>
      <header className="sticky top-0 z-30 h-14 bg-surface/95 backdrop-blur-md border-b border-hairline px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {canGoBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={t('back')}
              title={t('back')}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-subtle/80 text-primary hover:bg-subtle transition-colors shrink-0"
            >
              {isRTL ? <ArrowRight className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
            </button>
          ) : (
            <div className="w-8 h-8 rounded-xl bg-accent flex items-center justify-center text-white font-bold text-sm shrink-0">
              {isRTL ? 'ف' : 'F'}
            </div>
          )}
          <div className="min-w-0 flex items-center gap-1.5">
            <h1 className="text-sm sm:text-base font-bold text-primary truncate">{title}</h1>
            {demoMode && (
              <button
                type="button"
                onClick={() => void toggleDemoMode(false)}
                className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0"
                title={bi(
                  'الوضع التجريبي شغال — اضغط عشان ترجع لبياناتك الحقيقية',
                  'الوضع التجريبي مفعّل — اضغط للعودة لبياناتك الحقيقية',
                  'Demo mode active — tap to exit back to your real data',
                  'Demo mode active — click to return to real data'
                )}
              >
                {t('demoExit')}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {!isOnline && (
            <span
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300 px-1.5 py-1"
              title={bi(
                'التطبيق شغال من غير نت — كل بياناتك متخزنة على جهازك',
                'التطبيق يعمل دون اتصال — جميع بياناتك محفوظة محلياً',
                'Working offline — all data is safely stored on your device',
                'Offline mode active — data stored locally'
              )}
            >
              <WifiOff className="w-4 h-4" />
              <span className="hidden md:inline">{t('offlineBadge')}</span>
            </span>
          )}

          {/* Undo & Redo Controls */}
          <div className="flex items-center bg-subtle/70 rounded-xl p-0.5 border border-hairline">
            <button
              type="button"
              disabled={!canUndo}
              onClick={() => void undoLastAction()}
              aria-label={t('undo')}
              title={undoLabel ? `${t('undo')}: ${undoLabel}` : t('undo')}
              className="min-h-[36px] min-w-[34px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-primary hover:bg-surface transition-colors disabled:opacity-35 disabled:pointer-events-none"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={() => void redoLastAction()}
              aria-label={t('redo')}
              title={redoLabel ? `${t('redo')}: ${redoLabel}` : t('redo')}
              className="min-h-[36px] min-w-[34px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-primary hover:bg-surface transition-colors disabled:opacity-35 disabled:pointer-events-none"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {/* Privacy Masking Eye Toggle */}
          <button
            type="button"
            onClick={toggleAmountsVisibility}
            aria-label={amountsHidden ? t('showAmounts') : t('hideAmounts')}
            title={amountsHidden ? t('showAmounts') : t('hideAmounts')}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
              amountsHidden
                ? 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300'
                : 'text-secondary hover:bg-subtle hover:text-primary'
            }`}
          >
            {amountsHidden ? (
              <EyeOff className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : (
              <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="min-h-[38px] px-2 rounded-xl bg-accent text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="hidden md:inline">{t('installApp')}</span>
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              aria-label={t('installApp')}
              className="min-h-[38px] px-2 rounded-xl border border-hairline text-xs font-medium text-secondary hover:bg-subtle flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          {showHelpButton && (
            <button
              type="button"
              onClick={onOpenHelp}
              aria-label={t('helpButton')}
              className="min-h-[38px] px-2 sm:px-2.5 rounded-xl bg-accent-soft text-accent-soft hover:opacity-90 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-opacity"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t('helpButton')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={t('notifications')}
            className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-secondary hover:bg-subtle hover:text-primary transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1 end-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-surface border border-hairline p-5 shadow-xl">
            <h3 className="text-base font-bold text-primary">
              {bi(
                'تثبيت فلوسي على الآيفون والآيباد',
                'تثبيت فلوسي على أجهزة iOS',
                'Install Feloosy on iPhone & iPad',
                'Installing Feloosy on iOS Devices'
              )}
            </h3>
            <ol className="mt-3 space-y-2 text-sm text-secondary list-decimal list-inside leading-relaxed">
              <li>
                {bi(
                  'اضغط على زرار المشاركة في متصفح Safari تحت.',
                  'اضغط على زر المشاركة في متصفح Safari بالأسفل.',
                  'Tap the Share icon at the bottom of Safari.',
                  'Tap the Share icon in the Safari toolbar.'
                )}
              </li>
              <li>
                {bi(
                  'انزل لتحت واختار «إضافة إلى الشاشة الرئيسية».',
                  'اختر «إضافة إلى الشاشة الرئيسية» من القائمة.',
                  'Scroll down and choose "Add to Home Screen".',
                  'Select "Add to Home Screen" from the menu.'
                )}
              </li>
              <li>
                {bi(
                  'اضغط «إضافة» عشان التطبيق يظهر عندك ويشتغل من غير نت.',
                  'اضغط «إضافة» ليعمل التطبيق دون اتصال.',
                  'Tap "Add" so it works anytime completely offline.',
                  'Confirm by tapping "Add" for offline access.'
                )}
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-accent text-white text-sm font-medium"
            >
              {t('close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
