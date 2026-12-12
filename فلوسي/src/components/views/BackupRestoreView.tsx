import React, { useState } from 'react';
import { CheckCircle2, DatabaseBackup, Download, ShieldAlert, Upload } from 'lucide-react';
import { verifyBackupPayload } from '../../db/indexedDb';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { BackupPayload } from '../../types/finance';
import { formatDateTimeArabic, getTodayISO } from '../../utils/date';
import { triggerBlobDownload } from '../../utils/exportImport';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const BackupRestoreView: React.FC = () => {
  const { snapshot, createBackup, restoreFromBackup, pushToast, backupStatus, playSound } =
    useFinanceStore();

  const [lastCreatedBackup, setLastCreatedBackup] = useState<BackupPayload | null>(null);
  const [previewPayload, setPreviewPayload] = useState<BackupPayload | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>('');
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);

  const handleCreateAndDownloadBackup = async () => {
    try {
      const payload = await createBackup();
      const check = await verifyBackupPayload(payload);
      if (!check.valid) {
        pushToast('error', check.error);
        return;
      }
      setLastCreatedBackup(payload);
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      triggerBlobDownload(blob, `feloosy-backup-${getTodayISO()}.json`);
      playSound('save');
      pushToast('success', 'اتعملت النسخة الاحتياطية واتأكدنا من سلامتها ونزلت على جهازك.');
    } catch (err) {
      playSound('error');
      pushToast('error', err instanceof Error ? err.message : 'معرفناش نعمل النسخة الاحتياطية.');
    }
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewFileName(file.name);
    setPreviewPayload(null);
    setPreviewError(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = await verifyBackupPayload(parsed);
      if (!result.valid) {
        setPreviewError(result.error);
        return;
      }
      setPreviewPayload(result.payload);
      pushToast('info', 'الملف سليم ومتوثق. راجع التفاصيل قبل ما تسترجعه.');
    } catch {
      setPreviewError('معرفناش نقرأ الملف: اتأكد إنه ملف JSON بتاع نسخة احتياطية من فلوسي.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!previewPayload) return;
    try {
      await restoreFromBackup(previewPayload);
      setConfirmRestoreOpen(false);
      setPreviewPayload(null);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'الاسترجاع منفعش.');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Create Backup */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4 card-elevated">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent-soft flex items-center justify-center shrink-0">
            <DatabaseBackup className="w-5 h-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-primary">اعمل نسخة احتياطية على جهازك</h2>
            <p className="text-xs text-muted leading-relaxed">
              النسخة بتشمل كل حساباتك وكروتك وتصميماتها، عملياتك، تصنيفاتك، ميزانياتك، ديونك، تحويشك، الجمعيات، فواتيرك، أزرارك السريعة، التسويات، والإعدادات في ملف JSON محمي ببصمة SHA-256.
            </p>
          </div>
        </div>

        <div
          className={`rounded-xl border p-3.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
            backupStatus.isOverdue ? 'tint-rose' : 'bg-subtle border-hairline'
          }`}
        >
          <span className="text-secondary">
            آخر نسخة احتياطية اتعملت (التذكير كل {backupStatus.reminderDays} أيام):
          </span>
          <span className="font-semibold text-primary">
            {snapshot.preferences.lastBackupAt
              ? `${formatDateTimeArabic(snapshot.preferences.lastBackupAt)} (من ${backupStatus.daysSinceBackup} يوم)`
              : `لسه معملتش نسخة احتياطية (مر ${backupStatus.daysSinceBackup} يوم)`}
          </span>
        </div>

        {lastCreatedBackup && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              اتحفظت النسخة واتراجعت بتاريخ {formatDateTimeArabic(lastCreatedBackup.manifest.createdAt)} (
              {lastCreatedBackup.manifest.counts.transactions} عملية ·{' '}
              {lastCreatedBackup.manifest.counts.accounts} حساب).
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleCreateAndDownloadBackup()}
          className="w-full sm:w-auto min-h-[46px] px-5 rounded-xl bg-accent text-white text-sm font-semibold flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          <span>نزّل نسخة احتياطية دلوقتي</span>
        </button>
      </section>

      {/* Restore Backup */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-primary">استرجاع من نسخة احتياطية</h2>
          <p className="text-xs text-muted mt-0.5">
            اختار ملف النسخة (.json) عشان نفحصه ونتأكد إنه سليم قبل ما نرجّع بياناتك.
          </p>
        </div>

        <label className="min-h-[48px] px-4 rounded-xl border border-dashed border-hairline hover:bg-subtle flex items-center justify-center gap-2 text-sm font-medium text-primary cursor-pointer">
          <Upload className="w-4 h-4 text-accent" />
          <span>{previewFileName ? `الملف المختار: ${previewFileName}` : 'اختار ملف النسخة الاحتياطية (.json)'}</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleSelectBackupFile}
            className="sr-only"
          />
        </label>

        {previewError && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{previewError}</span>
          </div>
        )}

        {previewPayload && (
          <div className="rounded-xl bg-subtle border border-hairline p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>ملف النسخة سليم وموثق 100%</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <span className="text-muted block">تاريخ النسخة</span>
                <span className="font-semibold text-primary">
                  {formatDateTimeArabic(previewPayload.manifest.createdAt)}
                </span>
              </div>
              <div>
                <span className="text-muted block">إصدار البيانات</span>
                <span className="font-semibold text-primary tabular-nums">
                  v{previewPayload.manifest.schemaVersion}
                </span>
              </div>
              <div>
                <span className="text-muted block">الحسابات</span>
                <span className="font-semibold text-primary tabular-nums">
                  {previewPayload.manifest.counts.accounts}
                </span>
              </div>
              <div>
                <span className="text-muted block">العمليات</span>
                <span className="font-semibold text-primary tabular-nums">
                  {previewPayload.manifest.counts.transactions}
                </span>
              </div>
              <div>
                <span className="text-muted block">الميزانيات والديون</span>
                <span className="font-semibold text-primary tabular-nums">
                  {(previewPayload.manifest.counts.budgets || 0) + (previewPayload.manifest.counts.debts || 0)}
                </span>
              </div>
              <div>
                <span className="text-muted block">الفواتير والتحويش والجمعيات</span>
                <span className="font-semibold text-primary tabular-nums">
                  {(previewPayload.manifest.counts.recurringBills || 0) +
                    (previewPayload.manifest.counts.savingsGoals || 0) +
                    (previewPayload.manifest.counts.gamiyat || 0)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmRestoreOpen(true)}
              className="w-full min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
            >
              رجّع البيانات دي مكان الحالية
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmRestoreOpen}
        title="تأكيد استرجاع النسخة الاحتياطية"
        message="تحذير: الخطوة دي هتمسح البيانات الموجودة على التطبيق دلوقتي وتحط مكانها بيانات ملف النسخة الاحتياطية. متأكد؟"
        danger
        confirmLabel="أيوه، رجّع البيانات"
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
};
