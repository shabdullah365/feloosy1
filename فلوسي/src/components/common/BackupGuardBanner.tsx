import React, { useState } from 'react';
import { AlertTriangle, Clock, Download, ShieldAlert } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';

export const BackupGuardBanner: React.FC = () => {
  const { backupStatus, demoMode, exportBackupNow, snoozeBackupReminderOneDay } = useFinanceStore();
  const [busy, setBusy] = useState(false);

  if (demoMode || !backupStatus.isOverdue) {
    return null;
  }

  const handleBackupNow = async () => {
    setBusy(true);
    await exportBackupNow();
    setBusy(false);
  };

  const handleSnooze = async () => {
    setBusy(true);
    await snoozeBackupReminderOneDay();
    setBusy(false);
  };

  return (
    <>
      {/* Persistent Top Emergency Banner */}
      <div
        role="alert"
        className="bg-rose-600 text-white px-3 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-2 shadow-sm"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <p className="text-xs sm:text-sm font-semibold leading-snug">
            {backupStatus.hasBackedUpBefore
              ? `تحذير: فات ${backupStatus.daysSinceBackup} يوم من غير ما تعمل نسخة احتياطية لبياناتك.`
              : `تحذير: فات ${backupStatus.daysSinceBackup} يوم ومفيش ولا نسخة احتياطية اتعملت لحد دلوقتي.`}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleBackupNow()}
          className="min-h-[36px] px-3 rounded-xl bg-white text-rose-700 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-50 transition-colors shrink-0 disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5" />
          <span>اعمل نسخة احتياطية الآن</span>
        </button>
      </div>

      {/* Non-dismissible Critical Backup Alert Modal (only closable via Backup Now or 24h Snooze) */}
      {!backupStatus.isSnoozed && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="critical-backup-title"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-surface border-2 border-rose-500 shadow-2xl overflow-hidden">
            <div className="bg-rose-600 text-white px-5 py-4 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h2 id="critical-backup-title" className="text-base font-bold">
                  تنبيه حماية بياناتك المالية
                </h2>
                <p className="text-xs text-rose-100 mt-0.5">
                  {backupStatus.hasBackedUpBefore
                    ? `آخر نسخة احتياطية كانت من ${backupStatus.daysSinceBackup} يوم (الحد: ${backupStatus.reminderDays} أيام)`
                    : `عدّى ${backupStatus.daysSinceBackup} يوم من بداية تسجيلك من غير أي نسخة احتياطية`}
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-primary leading-relaxed">
                في تطبيق <strong>«فلوسي»</strong> كل حساباتك ومصاريفك متخزنة على جهازك ده بس ومش مرفوعة على أي سيرفر. لو مسحت بيانات المتصفح أو الموبايل ضاع من غير ملف نسخة احتياطية، البيانات دي مش هترجع تاني.
              </p>

              <div className="rounded-2xl tint-amber border p-3 text-xs text-secondary leading-relaxed">
                بضغطة واحدة تحت هينزل على جهازك ملف JSON مشفّر ببصمة سلامة تقدر ترجّع بيه كل حساباتك وعملياتك في أي وقت.
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleBackupNow()}
                  className="w-full min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Download className="w-5 h-5" />
                  <span>{busy ? 'جاري تجهيز الملف...' : 'اعمل نسخة احتياطية الآن'}</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSnooze()}
                  className="w-full min-h-[44px] rounded-2xl border border-hairline bg-subtle hover:bg-canvas text-secondary text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <Clock className="w-4 h-4" />
                  <span>تأجيل ليوم واحد (24 ساعة)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
