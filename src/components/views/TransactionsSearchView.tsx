import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { MainTab, SubView, Transaction } from '../../types/finance';
import { parseEGPToPiastres } from '../../utils/currency';
import { formatDateArabic } from '../../utils/date';
import { getTransactionKindLabelArabic } from '../../utils/exportImport';
import { AppIcon } from '../common/Icons';

interface TransactionsSearchViewProps {
  onEditTransaction: (tx: Transaction) => void;
  onNavigateTab: (tab: MainTab) => void;
  onNavigateSubView: (view: SubView) => void;
}

type SortOption = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

const PAGE_SIZE = 20;

export const TransactionsSearchView: React.FC<TransactionsSearchViewProps> = ({
  onEditTransaction,
  onNavigateTab,
  onNavigateSubView,
}) => {
  const { snapshot, accountBalances, fmt, amountsHidden } = useFinanceStore();

  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<
    'all' | 'expense' | 'income' | 'transfer' | 'sadaqah' | 'gamiya_installment' | 'gamiya_payout'
  >('all');
  const [accountFilter, setAccountFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [minAmountStr, setMinAmountStr] = useState('');
  const [maxAmountStr, setMaxAmountStr] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');
  const [page, setPage] = useState(1);

  const accountsMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );
  const categoriesMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );
  const groupsMap = useMemo(
    () => new Map(snapshot.groups.map((g) => [g.id, g])),
    [snapshot.groups]
  );

  const q = query.trim().toLowerCase();

  const hasActiveFilters =
    Boolean(q) ||
    kindFilter !== 'all' ||
    Boolean(accountFilter) ||
    Boolean(categoryFilter) ||
    Boolean(groupFilter) ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    Boolean(minAmountStr.trim()) ||
    Boolean(maxAmountStr.trim()) ||
    sortBy !== 'date_desc';

  const resetFilters = () => {
    setQuery('');
    setKindFilter('all');
    setAccountFilter('');
    setCategoryFilter('');
    setGroupFilter('');
    setFromDate('');
    setToDate('');
    setMinAmountStr('');
    setMaxAmountStr('');
    setSortBy('date_desc');
    setPage(1);
  };

  // Global search across other entities when query is non-empty
  const globalMatches = useMemo(() => {
    if (!q) return null;
    return {
      accounts: snapshot.accounts.filter(
        (a) => a.name.toLowerCase().includes(q) || (a.notes || '').toLowerCase().includes(q)
      ),
      categories: snapshot.categories.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.subcategories.some((s) => s.name.toLowerCase().includes(q))
      ),
      debts: snapshot.debts.filter(
        (d) => d.person.toLowerCase().includes(q) || (d.notes || '').toLowerCase().includes(q)
      ),
      bills: snapshot.recurringBills.filter(
        (b) => b.title.toLowerCase().includes(q) || (b.notes || '').toLowerCase().includes(q)
      ),
      quickActions: snapshot.quickActions.filter(
        (qa) => qa.name.toLowerCase().includes(q) || (qa.notes || '').toLowerCase().includes(q)
      ),
      gamiyat: snapshot.gamiyat.filter(
        (g) => g.name.toLowerCase().includes(q) || (g.notes || '').toLowerCase().includes(q)
      ),
    };
  }, [q, snapshot]);

  const filteredTx = useMemo(() => {
    const minPiastres = minAmountStr.trim() ? parseEGPToPiastres(minAmountStr) : null;
    const maxPiastres = maxAmountStr.trim() ? parseEGPToPiastres(maxAmountStr) : null;

    const list = snapshot.transactions.filter((tx) => {
      if (kindFilter !== 'all' && tx.kind !== kindFilter) return false;
      if (accountFilter && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) return false;
      if (categoryFilter && tx.categoryId !== categoryFilter) return false;
      if (groupFilter && tx.groupId !== groupFilter) return false;
      if (fromDate && tx.date < fromDate) return false;
      if (toDate && tx.date > toDate) return false;
      if (minPiastres !== null && tx.amount < minPiastres) return false;
      if (maxPiastres !== null && tx.amount > maxPiastres) return false;
      if (!q) return true;

      const accName = accountsMap.get(tx.accountId)?.name.toLowerCase() || '';
      const catName = tx.categoryId ? categoriesMap.get(tx.categoryId)?.name.toLowerCase() || '' : '';
      const grpName = tx.groupId ? groupsMap.get(tx.groupId)?.name.toLowerCase() || '' : '';
      const kindName = getTransactionKindLabelArabic(tx.kind).toLowerCase();
      return (
        (tx.notes || '').toLowerCase().includes(q) ||
        (tx.person || '').toLowerCase().includes(q) ||
        accName.includes(q) ||
        catName.includes(q) ||
        grpName.includes(q) ||
        kindName.includes(q) ||
        tx.date.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') {
        return `${a.date}T${a.time || '00:00'}`.localeCompare(`${b.date}T${b.time || '00:00'}`);
      }
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      return `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`);
    });
  }, [
    snapshot.transactions,
    kindFilter,
    accountFilter,
    categoryFilter,
    groupFilter,
    fromDate,
    toDate,
    minAmountStr,
    maxAmountStr,
    sortBy,
    q,
    accountsMap,
    categoriesMap,
    groupsMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTx.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedTx = filteredTx.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Search & Filters Bar */}
      <div className="rounded-2xl bg-surface border border-hairline p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="دوّر في العمليات، الحسابات، التصنيفات، الأشخاص، الديون، الفواتير، الملاحظات..."
            className="w-full min-h-[44px] pr-10 pl-4 rounded-xl bg-subtle border border-hairline text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <select
            value={kindFilter}
            onChange={(e) => {
              setKindFilter(e.target.value as typeof kindFilter);
              setPage(1);
            }}
            className="min-h-[40px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
          >
            <option value="all">كل الأنواع</option>
            <option value="expense">مصاريف</option>
            <option value="income">دخل</option>
            <option value="transfer">تحويلات داخلية</option>
            <option value="sadaqah">صدقات وتبرعات</option>
            <option value="gamiya_installment">أقساط جمعيات</option>
            <option value="gamiya_payout">قبض جمعيات</option>
          </select>

          <select
            value={accountFilter}
            onChange={(e) => {
              setAccountFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
          >
            <option value="">كل الحسابات</option>
            {snapshot.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
          >
            <option value="">كل التصنيفات</option>
            {snapshot.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={groupFilter}
            onChange={(e) => {
              setGroupFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
          >
            <option value="">كل المجموعات</option>
            {snapshot.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
          <div>
            <label className="block text-[10px] text-muted mb-1">من تاريخ</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            />
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">لحد تاريخ</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            />
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">أقل مبلغ (ج.م)</label>
            <input
              type="text"
              inputMode="decimal"
              value={minAmountStr}
              onChange={(e) => {
                setMinAmountStr(e.target.value);
                setPage(1);
              }}
              placeholder="مثال: 50"
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">أعلى مبلغ (ج.م)</label>
            <input
              type="text"
              inputMode="decimal"
              value={maxAmountStr}
              onChange={(e) => {
                setMaxAmountStr(e.target.value);
                setPage(1);
              }}
              placeholder="مثال: 1000"
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">الترتيب حسب</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            >
              <option value="date_desc">الأحدث الأول</option>
              <option value="date_asc">الأقدم الأول</option>
              <option value="amount_desc">أكبر مبلغ</option>
              <option value="amount_asc">أصغر مبلغ</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-accent hover:underline flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>امسح كل الفلاتر</span>
            </button>
          </div>
        )}
      </div>

      {/* Global Search Entities Results */}
      {globalMatches && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {globalMatches.accounts.length > 0 && (
            <div className="rounded-2xl bg-surface border border-hairline p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-muted">الحسابات ({globalMatches.accounts.length})</h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('accounts')}
                  className="text-xs text-accent hover:underline"
                >
                  عرض
                </button>
              </div>
              {globalMatches.accounts.map((a) => (
                <div key={a.id} className="text-xs flex justify-between text-primary">
                  <span>{a.name}</span>
                  <span className="tabular-nums font-semibold">
                    {fmt(accountBalances[a.id] ?? a.openingBalance)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {globalMatches.debts.length > 0 && (
            <div className="rounded-2xl bg-surface border border-hairline p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-muted">الديون ({globalMatches.debts.length})</h3>
                <button
                  type="button"
                  onClick={() => onNavigateSubView('debts')}
                  className="text-xs text-accent hover:underline"
                >
                  عرض
                </button>
              </div>
              {globalMatches.debts.map((d) => (
                <div key={d.id} className="text-xs flex justify-between text-primary">
                  <span>{d.person}</span>
                  <span className="tabular-nums font-semibold">{fmt(d.remainingAmount)}</span>
                </div>
              ))}
            </div>
          )}

          {globalMatches.bills.length > 0 && (
            <div className="rounded-2xl bg-surface border border-hairline p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-muted">الفواتير ({globalMatches.bills.length})</h3>
                <button
                  type="button"
                  onClick={() => onNavigateSubView('bills')}
                  className="text-xs text-accent hover:underline"
                >
                  عرض
                </button>
              </div>
              {globalMatches.bills.map((b) => (
                <div key={b.id} className="text-xs flex justify-between text-primary">
                  <span>{b.title}</span>
                  <span className="tabular-nums font-semibold">{fmt(b.amount)}</span>
                </div>
              ))}
            </div>
          )}

          {globalMatches.gamiyat.length > 0 && (
            <div className="rounded-2xl bg-surface border border-hairline p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-muted">الجمعيات ({globalMatches.gamiyat.length})</h3>
                <button
                  type="button"
                  onClick={() => onNavigateSubView('gamiyat')}
                  className="text-xs text-accent hover:underline"
                >
                  عرض
                </button>
              </div>
              {globalMatches.gamiyat.map((g) => (
                <div key={g.id} className="text-xs flex justify-between text-primary">
                  <span>{g.name}</span>
                  <span className="tabular-nums font-semibold">{fmt(g.payoutAmount)}</span>
                </div>
              ))}
            </div>
          )}

          {(globalMatches.categories.length > 0 || globalMatches.quickActions.length > 0) && (
            <div className="rounded-2xl bg-surface border border-hairline p-4 space-y-2">
              <h3 className="text-xs font-bold text-muted">تصنيفات وأزرار سريعة</h3>
              <p className="text-xs text-primary">
                {[...globalMatches.categories.map((c) => c.name), ...globalMatches.quickActions.map((qa) => qa.name)].join(' · ')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Paginated Transactions List */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-primary">
            سجل العمليات ({filteredTx.length})
          </h2>
          {totalPages > 1 && (
            <span className="text-xs text-muted tabular-nums">
              صفحة {safePage} من {totalPages}
            </span>
          )}
        </div>

        {pagedTx.length === 0 ? (
          <p className="text-sm text-muted text-center py-8">مفيش عمليات مطابقة للبحث أو الفلاتر دي.</p>
        ) : (
          <div className="divide-y divide-hairline">
            {pagedTx.map((tx) => {
              const acc = accountsMap.get(tx.accountId);
              const cat = tx.categoryId ? categoriesMap.get(tx.categoryId) : undefined;
              const isSadaqah = tx.kind === 'sadaqah';
              const isIn =
                tx.kind === 'income' ||
                tx.kind === 'debt_collect' ||
                tx.kind === 'debt_borrow' ||
                tx.kind === 'savings_withdrawal' ||
                tx.kind === 'gamiya_payout';
              const isOut =
                tx.kind === 'expense' ||
                tx.kind === 'debt_lend' ||
                tx.kind === 'debt_repay' ||
                tx.kind === 'gamiya_installment' ||
                isSadaqah;
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-right hover:bg-subtle/60 px-2 -mx-2 rounded-xl"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{
                        backgroundColor:
                          cat?.color || (isSadaqah ? '#b45309' : acc?.color || '#475569'),
                      }}
                    >
                      <AppIcon
                        name={cat?.icon || (isSadaqah ? 'hand-heart' : acc?.icon || 'wallet')}
                        className="w-4 h-4"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary truncate">
                        {tx.notes || cat?.name || getTransactionKindLabelArabic(tx.kind)}
                      </p>
                      <p className="text-xs text-muted truncate">
                        {getTransactionKindLabelArabic(tx.kind)} · {acc?.name || 'حساب'} · {formatDateArabic(tx.date)}
                        {tx.person ? ` · ${tx.person}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      isIn
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isSadaqah
                          ? 'text-amber-700 dark:text-amber-300'
                          : isOut
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-primary'
                    }`}
                  >
                    {!amountsHidden && (isIn ? '+' : isOut ? '-' : '')}
                    {fmt(tx.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-hairline">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-medium text-primary flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
              <span>اللي فات</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-medium text-primary flex items-center gap-1 disabled:opacity-40"
            >
              <span>اللي جاي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
