import type { GamiyaInstallment } from '../types/finance';
import { toLocalISO } from './date';

function clampDayInMonth(year: number, monthIndexZero: number, day: number): Date {
  const lastDay = new Date(year, monthIndexZero + 1, 0).getDate();
  const safeDay = Math.max(1, Math.min(day, lastDay));
  return new Date(year, monthIndexZero, safeDay);
}

export function computeGamiyaTurnDate(
  startDateISO: string,
  frequency: 'monthly' | 'weekly',
  paymentDayOfMonth: number,
  turnNumber: number
): string {
  const [yStr, mStr, dStr] = startDateISO.split('-');
  const startYear = Number(yStr) || new Date().getFullYear();
  const startMonth = (Number(mStr) || 1) - 1;
  const startDay = Number(dStr) || 1;
  const offset = Math.max(0, Math.trunc(turnNumber) - 1);

  if (frequency === 'weekly') {
    const d = new Date(startYear, startMonth, startDay + offset * 7);
    return toLocalISO(d);
  }

  const targetMonthTotal = startMonth + offset;
  const targetYear = startYear + Math.floor(targetMonthTotal / 12);
  const targetMonth = targetMonthTotal % 12;
  const d = clampDayInMonth(targetYear, targetMonth, paymentDayOfMonth || startDay);
  return toLocalISO(d);
}

export function buildGamiyaInstallments(params: {
  startDate: string;
  frequency: 'monthly' | 'weekly';
  paymentDayOfMonth: number;
  totalMembers: number;
  existingInstallments?: GamiyaInstallment[];
}): GamiyaInstallment[] {
  const total = Math.max(2, Math.min(120, Math.trunc(params.totalMembers)));
  const existingMap = new Map((params.existingInstallments || []).map((i) => [i.number, i]));
  const result: GamiyaInstallment[] = [];

  for (let num = 1; num <= total; num++) {
    const prev = existingMap.get(num);
    const dueDate = computeGamiyaTurnDate(
      params.startDate,
      params.frequency,
      params.paymentDayOfMonth,
      num
    );
    if (prev && prev.paid) {
      result.push({
        ...prev,
        dueDate,
      });
    } else {
      result.push({
        number: num,
        dueDate,
        paid: false,
      });
    }
  }

  return result;
}
