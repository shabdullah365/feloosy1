import React, { useMemo, useState } from 'react';
import { Calendar, Filter, Search, SlidersHorizontal, Tag } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { Transaction } from '../../types/finance';
import { formatDateArabic, getTodayISO } from '../../utils/date';
import { getTransactionKindLabelArabic } from '../../utils/exportImport';
import { AppIcon } from './Icons';
import { ModalSheet } from './ModalSheet';

interface QuickSearchSheetProps {
  open: boolean;
  onClose: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenFullTransactions: () => void;
}

type PeriodPreset = 'all' | '1m' | '2m' | 'custom';

function shiftDaysISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export const QuickSearchSheet: React.FC<QuickSearchSheetProps> = ({
  open,
  onClose,
  onEditTransaction,
  onOpenFullTransactions,
}) => {
  const { snapshot, fmt } = useFinanceStore();
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<PeriodPreset>('1m');
  const [fromDate, setFromDate] = useState(() => shiftDaysISO(30));
  const [toDate, setToDate] = useState(() => getTodayISO());
  const [categoryId, setCategoryId] = useState('');
  const [groupId, setGroupId] = useState('');

  const accountMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );
  const categoryMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );
  const groupMap = useMemo(
    () => new Map(snapshot.groups.map((g) => [g.id, g])),
    [snapshot.groups]
  );

  const dateBounds = useMemo(() => {
    const today = getTodayISO();
    if (period === '1m') return { from: shiftDaysISO(30), to: today };
    if (period === '2m') return { from: shiftDaysISO(60), to: today };
    if (period === 'custom') return { from: fromDate, to: toDate };
    return { from: '', to: '' };
  }, [period, fromDate, toDate]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.transactions.filter((tx) => {
      if (dateBounds.from && tx.date < dateBounds.from) return false;
      if (dateBounds.to && tx.date > dateBounds.to) return false;
      if (categoryId && tx.categoryId !== categoryId) return false;
      if (groupId && tx.groupId !== groupId) return false;

      if (!q) return true;
      const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
      const subName = cat?.subcategories.find((s) => s.id === tx.subcategoryId)?.name || '';
      const grp = tx.groupId ? groupMap.get(tx.groupId) : undefined;
      const acc = accountMap.get(tx.accountId);
      const kindLabel = getTransactionKindLabelArabic(tx.kind);
      const egpStr = (tx.amount / 100).toString();

      const haystack = [
        tx.notes || '',
        tx.person || '',
        cat?.name || '',
        subName,
        grp?.name || '',
        acc?.name || '',
        kindLabel,
        egpStr,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [snapshot.transactions, dateBounds, categoryId, groupId, query, categoryMap, groupMap, accountMap]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of results) {
      if (tx.kind === 'income') income += tx.amount;
      else if (tx.kind === 'expense') expense += tx.amount;
    }
    return { count: results.length, income, expense };
  }, [results]);

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="بحث سريع في العمليات"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-3.5">
        {/* Search Box */}
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="دور بالاسم، الملاحظات، التصنيف، المجموعة، أو المبلغ..."
            autoFocus
            className="w-full min-h-[46px] rounded-xl border border-hairline bg-canvas pr-10 pl-3 text-sm text-primary"
          />
        </div>

        {/* Period Presets */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary">
            <Calendar className="w-3.5 h-3.5 text-accent" />
            <span>الفترة الزمنية:</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: '1m', label: 'آخر شهر' },
                { id: '2m', label: 'آخر شهرين' },
                { id: 'all', label: 'كل الأوقات' },
                { id: 'custom', label: 'فترة مخصصة' },
              ] as Array<{ id: PeriodPreset; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold border transition-colors ${
                  period === opt.id
                    ? 'bg-accent text-white border-transparent'
                    : 'bg-canvas border-hairline text-secondary hover:bg-subtle'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[11px] text-muted mb-1">من تاريخ</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-hairline bg-canvas px-2.5 text-xs text-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">إلى تاريخ</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-hairline bg-canvas px-2.5 text-xs text-primary"
                />
              </div>
            </div>
          )}
        </div>

        {/* Category & Group Quick Filters */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-secondary mb-1">
              <Tag className="w-3 h-3 text-accent" />
              <span>التصنيف</span>
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-hairline bg-canvas px-2.5 text-xs text-primary"
            >
              <option value="">كل التصنيفات</option>
              {snapshot.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-secondary mb-1">
              <Filter className="w-3 h-3 text-accent" />
              <span>المجموعة / السياق</span>
            </label>
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-hairline bg-canvas px-2.5 text-xs text-primary"
            >
              <option value="">كل المجموعات</option>
              {snapshot.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Results Summary Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl tint-sky border p-2.5 text-center">
            <p className="text-[11px] text-secondary">النتائج</p>
            <p className="text-sm font-bold text-primary tabular-nums">{summary.count} عملية</p>
          </div>
          <div className="rounded-xl tint-emerald border p-2.5 text-center">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">الدخل</p>
            <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {fmt(summary.income)}
            </p>
          </div>
          <div className="rounded-xl tint-rose border p-2.5 text-center">
            <p className="text-[11px] text-rose-700 dark:text-rose-300">المصروفات</p>
            <p className="text-sm font-bold text-rose-700 dark:text-rose-300 tabular-nums">
              {fmt(summary.expense)}
            </p>
          </div>
        </div>

        {/* Results List */}
        <div className="max-h-[42dvh] overflow-y-auto space-y-2 pl-0.5">
          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-hairline p-6 text-center text-xs text-muted">
              مفيش عمليات مطابقة لبحثك في الفترة المختارة.
            </div>
          ) : (
            results.slice(0, 40).map((tx) => {
              const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
              const grp = tx.groupId ? groupMap.get(tx.groupId) : undefined;
              const acc = accountMap.get(tx.accountId);
              const isSadaqah = tx.kind === 'sadaqah';
              const isOut =
                tx.kind === 'expense' ||
                tx.kind === 'debt_lend' ||
                tx.kind === 'debt_repay' ||
                tx.kind === 'gamiya_installment' ||
                isSadaqah;
              const isIn =
                tx.kind === 'income' ||
                tx.kind === 'debt_collect' ||
                tx.kind === 'debt_borrow' ||
                tx.kind === 'gamiya_payout';

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditTransaction(tx);
                  }}
                  className="w-full text-right rounded-2xl border border-hairline bg-canvas hover:bg-subtle p-3 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${cat?.color || (isSadaqah ? '#b45309' : '#0f766e')}18`,
                        color: cat?.color || (isSadaqah ? '#b45309' : '#0f766e'),
                      }}
                    >
                      <AppIcon name={cat?.icon || (isSadaqah ? 'hand-heart' : 'layers')} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-primary truncate">
                        {tx.notes || cat?.name || getTransactionKindLabelArabic(tx.kind)}
                      </p>
                      <p className="text-[11px] text-muted truncate mt-0.5">
                        {acc?.name || 'حساب'}
                        {grp ? ` · ${grp.name}` : ''} · {formatDateArabic(tx.date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold tabular-nums shrink-0 ${
                      isSadaqah
                        ? 'text-amber-700 dark:text-amber-300'
                        : isOut
                          ? 'text-rose-600 dark:text-rose-400'
                          : isIn
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-primary'
                    }`}
                  >
                    {fmt(tx.amount, { showSign: false })}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenFullTransactions();
          }}
          className="w-full min-h-[44px] rounded-xl bg-accent-soft text-accent-soft text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>فتح سجل العمليات الكامل والتصدير</span>
        </button>
      </div>
    </ModalSheet>
  );
};
