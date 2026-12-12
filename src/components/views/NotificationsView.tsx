import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, Eye, EyeOff, Trash2 } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { AppNotification, MainTab, NotificationCategory, SubView } from '../../types/finance';
import { formatDateTimeArabic } from '../../utils/date';
import { EmptyState } from '../common/EmptyState';

interface NotificationsViewProps {
  onNavigateTarget: (tab: MainTab, subView: SubView) => void;
}

const CATEGORY_LABELS: Record<'all' | NotificationCategory, string> = {
  all: 'كل الإشعارات',
  overdue_bill: 'فواتير متأخرة',
  upcoming_bill: 'فواتير قربت',
  recurring_upcoming: 'حاجات متكررة',
  debt_collection: 'تحصيل فلوس ليك',
  debt_repayment: 'سداد فلوس عليك',
  budget_warning: 'ميزانية عدّت 80%',
  budget_exceeded: 'ميزانية خلصت',
  savings_milestone: 'إنجاز في التحويش',
  gamiya_installment_due: 'أقساط جمعيات',
  gamiya_payout_due: 'قبض جمعيات',
  reconciliation_pending: 'تسوية معلقة',
  backup_reminder: 'فكرني بالنسخة الاحتياطية',
  sadaqah_reminder: 'تذكير الصدقة والإنفاق',
  import_warning: 'ملاحظات الاستيراد',
};

const PRIORITY_LABELS: Record<AppNotification['priority'], { label: string; cls: string }> = {
  high: { label: 'مهم جداً', cls: 'text-rose-600 dark:text-rose-400' },
  medium: { label: 'مهم', cls: 'text-amber-600 dark:text-amber-400' },
  low: { label: 'معلومة', cls: 'text-muted' },
};

export const NotificationsView: React.FC<NotificationsViewProps> = ({ onNavigateTarget }) => {
  const {
    snapshot,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    deleteNotification,
  } = useFinanceStore();

  const [statusFilter, setStatusFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | NotificationCategory>('all');

  const visibleNotifications = useMemo(() => {
    return snapshot.notifications.filter((n) => {
      if (n.dismissed) return false;
      if (statusFilter === 'unread' && n.read) return false;
      if (statusFilter === 'read' && !n.read) return false;
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      return true;
    });
  }, [snapshot.notifications, statusFilter, categoryFilter]);

  const handleOpenNotification = async (n: AppNotification) => {
    if (!n.read) {
      await markNotificationRead(n.id, true);
    }
    if (n.targetTab || n.targetSubView) {
      onNavigateTarget(n.targetTab || 'more', n.targetSubView || 'main');
    }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="rounded-2xl bg-surface border border-hairline p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-primary">مركز الإشعارات الداخلي</h2>
            <p className="text-xs text-muted">
              تنبيهات جوه التطبيق بس من غير أي إشعارات على الموبايل ({unreadNotificationsCount} لسه متقراش).
            </p>
          </div>
          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="min-h-[40px] px-3.5 rounded-xl bg-accent-soft text-accent-soft text-xs font-semibold flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4" />
              <span>علّم الكل كمقروء</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-subtle rounded-xl">
            {([
              { id: 'all', label: 'الكل' },
              { id: 'unread', label: 'لسه متقراش' },
              { id: 'read', label: 'اتقرا' },
            ] as const).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium ${
                  statusFilter === s.id ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | NotificationCategory)}
            className="min-h-[38px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
          >
            {(Object.keys(CATEGORY_LABELS) as Array<'all' | NotificationCategory>).map((k) => (
              <option key={k} value={k}>
                {CATEGORY_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visibleNotifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="مفيش إشعارات دلوقتي"
          description="كله تمام! لما تقرب فاتورة، أو دين، أو ميزانية توصل 80%، هتلاقي التنبيه ظهر هنا لوحده."
        />
      ) : (
        <div className="space-y-2.5">
          {visibleNotifications.map((n) => {
            const p = PRIORITY_LABELS[n.priority];
            return (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  n.read
                    ? 'bg-surface border-hairline opacity-85'
                    : 'bg-surface border-accent/40 shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void handleOpenNotification(n)}
                    className="text-right flex-1 min-w-0 space-y-1"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      {!n.read && (
                        <span className="text-[11px] font-bold text-accent">● جديد</span>
                      )}
                      <span className="text-xs font-medium text-muted">
                        {CATEGORY_LABELS[n.category]}
                      </span>
                      <span className={`text-xs font-semibold ${p.cls}`}>
                        · {p.label}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-primary">{n.title}</h3>
                    <p className="text-xs text-secondary leading-relaxed">{n.description}</p>
                    <p className="text-[11px] text-muted pt-0.5">
                      {formatDateTimeArabic(n.date)}
                      {n.targetSubView || n.targetTab ? ' · دوس عشان تروح للقسم بتاعها' : ''}
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n.id, !n.read)}
                      title={n.read ? 'خليه مش مقروء' : 'علّم عليه كمقروء'}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-primary"
                    >
                      {n.read ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        n.resolved
                          ? void deleteNotification(n.id)
                          : void dismissNotification(n.id)
                      }
                      title="امسح / اخفي الإشعار"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
