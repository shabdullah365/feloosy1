import type { AppLanguage, RecurrenceFrequency } from '../types/finance';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatDateArabic(isoDate: string, lang: AppLanguage = 'ar'): string {
  if (!isoDate) return '—';
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTimeArabic(isoOrMs: string | number, lang: AppLanguage = 'ar'): string {
  const d = typeof isoOrMs === 'number' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (isNaN(d.getTime())) return lang === 'en' ? 'Unavailable' : 'مش متوفر';
  return d.toLocaleString(lang === 'en' ? 'en-US' : 'ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatElapsedSince(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'مش متوفر';
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 0) return 'تاريخ جاي في المستقبل';
  if (diffSec < 60) return 'من أقل من دقيقة';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `من ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const remMins = mins % 60;
    return remMins > 0 ? `من ${hours} ساعة و ${remMins} دقيقة` : `من ${hours} ساعة`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) return `من ${days} يوم`;
  const months = Math.floor(days / 30);
  if (months < 12) return `من ${months} شهر`;
  const years = Math.floor(months / 12);
  return `من ${years} سنة`;
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = parseLocalDate(fromISO);
  const b = parseLocalDate(toISO);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function parseLocalDate(isoDate: string): Date | null {
  if (!isoDate) return null;
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function toLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type DashboardPeriod = 'this_week' | 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'all';

export function getPeriodRange(period: DashboardPeriod, customStart?: string, customEnd?: string): { start: string; end: string; label: string } {
  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth();

  switch (period) {
    case 'this_week': {
      // Arabic week starts Saturday (6)
      const dayOfWeek = today.getDay();
      const diffToSat = (dayOfWeek + 1) % 7;
      const start = new Date(y, m, today.getDate() - diffToSat);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      return { start: toLocalISO(start), end: toLocalISO(end), label: 'الأسبوع ده' };
    }
    case 'this_month': {
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0);
      return { start: toLocalISO(start), end: toLocalISO(end), label: 'الشهر ده' };
    }
    case 'last_month': {
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0);
      return { start: toLocalISO(start), end: toLocalISO(end), label: 'الشهر اللي فات' };
    }
    case 'last_3_months': {
      const start = new Date(y, m - 2, 1);
      const end = new Date(y, m + 1, 0);
      return { start: toLocalISO(start), end: toLocalISO(end), label: 'آخر 3 شهور' };
    }
    case 'this_year': {
      return { start: `${y}-01-01`, end: `${y}-12-31`, label: 'السنة دي' };
    }
    case 'all':
    default: {
      return {
        start: customStart || '1970-01-01',
        end: customEnd || '2099-12-31',
        label: 'كل الفترات',
      };
    }
  }
}

export function getCurrentWeekRange(): { start: string; end: string; key: string } {
  const r = getPeriodRange('this_week');
  return { ...r, key: `w:${r.start}` };
}

export function getCurrentMonthRange(): { start: string; end: string; key: string } {
  const r = getPeriodRange('this_month');
  return { ...r, key: `m:${r.start.slice(0, 7)}` };
}

export function computeNextDueDate(
  currentDueISO: string,
  frequency: RecurrenceFrequency,
  customIntervalDays?: number
): string {
  const d = parseLocalDate(currentDueISO) || new Date();
  switch (frequency) {
    case 'daily':
      d.setDate(d.getDate() + 1);
      break;
    case 'weekly':
      d.setDate(d.getDate() + 7);
      break;
    case 'monthly':
      d.setMonth(d.getMonth() + 1);
      break;
    case 'yearly':
      d.setFullYear(d.getFullYear() + 1);
      break;
    case 'custom':
      d.setDate(d.getDate() + Math.max(1, customIntervalDays || 30));
      break;
  }
  return toLocalISO(d);
}

export function getMonthLabelArabic(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  if (!y || !m) return yyyyMm;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('ar-EG', { month: 'short', year: '2-digit' });
}
