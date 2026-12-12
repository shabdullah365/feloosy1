import React from 'react';
import { CheckCircle2, Info, RotateCcw, X, XCircle } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useFinanceStore();
  const { t } = useI18n();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-16 left-4 right-4 sm:left-4 sm:right-auto sm:w-[420px] z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-3.5 py-3 shadow-lg border text-sm font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-950 text-emerald-50 border-emerald-800'
              : toast.type === 'error'
                ? 'bg-rose-950 text-rose-50 border-rose-800'
                : 'bg-slate-900 text-slate-50 border-slate-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <span className="flex-1 leading-snug text-xs sm:text-sm">{toast.text}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                dismissToast(toast.id);
              }}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{toast.actionLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="p-1 opacity-75 hover:opacity-100 shrink-0"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
