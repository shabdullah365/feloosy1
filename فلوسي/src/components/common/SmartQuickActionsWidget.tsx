import React, { useMemo, useRef, useState } from 'react';
import { Edit2, HandHeart, Plus, Settings2, Zap } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type {
  QuickAction,
  QuickActionRetroMode,
  QuickActionsLayout,
} from '../../types/finance';
import { parseEGPToPiastres, piastresToInputValue } from '../../utils/currency';
import { getTodayISO } from '../../utils/date';
import { IconPicker } from './IconPicker';
import { AppIcon } from './Icons';
import { ModalSheet } from './ModalSheet';

interface SmartQuickActionsWidgetProps {
  layoutOverride?: QuickActionsLayout;
  onOpenManager?: () => void;
  onOpenConfirmAction?: (qa: QuickAction) => void;
  onOpenSadaqah?: () => void;
  hideEmptyState?: boolean;
}

export const SmartQuickActionsWidget: React.FC<SmartQuickActionsWidgetProps> = ({
  layoutOverride,
  onOpenManager,
  onOpenConfirmAction,
  onOpenSadaqah,
  hideEmptyState = false,
}) => {
  const { snapshot, fmt, executeQuickAction, saveQuickAction, pushToast } = useFinanceStore();
  const { language, t, bi } = useI18n();
  const isEn = language === 'en';

  const layout = layoutOverride || snapshot.preferences.quickActionsLayout || 'horizontal';
  const [filterKey, setFilterKey] = useState<string>('all');
  const [showAllInGrid, setShowAllInGrid] = useState(false);

  // Long-press & Edit Modal state
  const longPressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);
  const [editingQA, setEditingQA] = useState<QuickAction | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editAccountId, setEditAccountId] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editGroupId, setEditGroupId] = useState('');
  const [editIcon, setEditIcon] = useState('coffee');
  const [editColor, setEditColor] = useState('#0f766e');
  const [retroMode, setRetroMode] = useState<QuickActionRetroMode>('future_only');
  const [retroFromDate, setRetroFromDate] = useState<string>(() => {
    const tdy = getTodayISO();
    return `${tdy.slice(0, 7)}-01`;
  });

  const activeAccounts = useMemo(
    () => snapshot.accounts.filter((a) => !a.isArchived),
    [snapshot.accounts]
  );

  // Build dynamic filter tabs from linked categories & groups
  const filterTabs = useMemo(() => {
    const tabs: Array<{ key: string; label: string }> = [{ key: 'all', label: t('all') }];
    const seen = new Set<string>(['all']);

    for (const qa of snapshot.quickActions) {
      if (qa.categoryId) {
        const key = `cat:${qa.categoryId}`;
        if (!seen.has(key)) {
          const cat = snapshot.categories.find((c) => c.id === qa.categoryId);
          if (cat) {
            seen.add(key);
            tabs.push({ key, label: cat.name });
          }
        }
      }
      if (qa.groupId) {
        const key = `grp:${qa.groupId}`;
        if (!seen.has(key)) {
          const grp = snapshot.groups.find((g) => g.id === qa.groupId);
          if (grp) {
            seen.add(key);
            tabs.push({ key, label: grp.name });
          }
        }
      }
    }

    if (snapshot.preferences.sadaqahEnabled && onOpenSadaqah) {
      tabs.push({
        key: 'sadaqah',
        label: bi('صدقة', 'الصدقات', 'Sadaqah', 'Charity'),
      });
    }
    return tabs;
  }, [snapshot.quickActions, snapshot.categories, snapshot.groups, snapshot.preferences.sadaqahEnabled, onOpenSadaqah, t, bi]);

  const filteredActions = useMemo(() => {
    if (filterKey === 'all') return snapshot.quickActions;
    if (filterKey.startsWith('cat:')) {
      const cid = filterKey.slice(4);
      return snapshot.quickActions.filter((q) => q.categoryId === cid);
    }
    if (filterKey.startsWith('grp:')) {
      const gid = filterKey.slice(4);
      return snapshot.quickActions.filter((q) => q.groupId === gid);
    }
    return snapshot.quickActions;
  }, [snapshot.quickActions, filterKey]);

  const maxSlots = useMemo(() => {
    if (showAllInGrid) return Infinity;
    switch (layout) {
      case 'grid_2x2':
        return 4;
      case 'grid_3x2':
        return 6;
      case 'grid_3x3':
        return 9;
      case 'grid_4x4':
        return 16;
      default:
        return Infinity;
    }
  }, [layout, showAllInGrid]);

  const displayedActions = useMemo(
    () => (maxSlots === Infinity ? filteredActions : filteredActions.slice(0, maxSlots)),
    [filteredActions, maxSlots]
  );

  const openEditModal = (qa: QuickAction) => {
    setEditingQA(qa);
    setEditName(qa.name);
    setEditAmount(piastresToInputValue(qa.defaultAmount));
    setEditAccountId(qa.accountId);
    setEditCategoryId(qa.categoryId || '');
    setEditGroupId(qa.groupId || '');
    setEditIcon(qa.icon || 'coffee');
    setEditColor(qa.color || '#0f766e');
    setRetroMode('future_only');
    const tdy = getTodayISO();
    setRetroFromDate(`${tdy.slice(0, 7)}-01`);
  };

  const affectedPreviewCount = useMemo(() => {
    if (!editingQA || retroMode === 'future_only') return 0;
    const today = getTodayISO();
    return snapshot.transactions.filter((tx) => {
      if (tx.quickActionId !== editingQA.id) return false;
      if (retroMode === 'date_range') {
        if (retroFromDate && tx.date < retroFromDate) return false;
        if (tx.date > today) return false;
      }
      return true;
    }).length;
  }, [editingQA, retroMode, retroFromDate, snapshot.transactions]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQA) return;
    const parsed = parseEGPToPiastres(editAmount);
    if (!editName.trim() || parsed === null || parsed <= 0) {
      pushToast(
        'error',
        isEn ? 'Enter a valid name and amount.' : 'اكتب اسم ومبلغ صحيحين.'
      );
      return;
    }

    await saveQuickAction(
      {
        id: editingQA.id,
        name: editName.trim(),
        defaultAmount: parsed,
        accountId: editAccountId || editingQA.accountId,
        toAccountId: editingQA.toAccountId,
        kind: editingQA.kind,
        categoryId: editingQA.kind === 'transfer' ? undefined : editCategoryId || undefined,
        groupId: editingQA.kind === 'transfer' ? undefined : editGroupId || undefined,
        groupLabel: editingQA.groupLabel,
        icon: editIcon,
        color: editColor,
        notes: editName.trim(),
        executionMode: editingQA.executionMode,
      },
      {
        retroMode,
        fromDate: retroMode === 'date_range' ? retroFromDate : undefined,
        toDate: retroMode === 'date_range' ? getTodayISO() : undefined,
      }
    );
    setEditingQA(null);
  };

  const handleActionTap = (qa: QuickAction) => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    if (qa.executionMode === 'confirm' && onOpenConfirmAction) {
      onOpenConfirmAction(qa);
    } else {
      void executeQuickAction(qa);
    }
  };

  const startLongPress = (qa: QuickAction) => {
    longPressedRef.current = false;
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      openEditModal(qa);
    }, 550);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  if (snapshot.quickActions.length === 0) {
    if (hideEmptyState) return null;
    return (
      <section className="rounded-2xl bg-surface border border-hairline p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent-soft flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-primary">{t('qaSectionTitle')}</h3>
            <p className="text-xs text-secondary truncate">
              {bi(
                'اعمل أزرار لأكلك ومواصلاتك تسجلها بضغطة واحدة',
                'أنشئ أزراراً للمعاملات المتكررة لتنفيذها بنقرة واحدة',
                'Create 1-tap shortcuts for daily expenses',
                'Configure quick shortcuts for frequent entries'
              )}
            </p>
          </div>
        </div>
        {onOpenManager && (
          <button
            type="button"
            onClick={onOpenManager}
            className="min-h-[40px] px-3 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Create' : 'إنشاء'}</span>
          </button>
        )}
      </section>
    );
  }

  const gridClass =
    layout === 'horizontal'
      ? 'flex gap-2.5 overflow-x-auto pb-1 no-scrollbar'
      : layout === 'grid_2x2'
        ? 'grid grid-cols-2 gap-2.5'
        : layout === 'grid_3x2' || layout === 'grid_3x3'
          ? 'grid grid-cols-3 gap-2'
          : layout === 'grid_4x4'
            ? 'grid grid-cols-4 gap-1.5'
            : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5';

  const isCompactTile = layout === 'grid_4x4';

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-accent shrink-0" />
            <span className="truncate">{t('qaSectionTitle')}</span>
          </h3>
          <p className="text-[11px] text-muted truncate">{t('qaLongPressHint')}</p>
        </div>
        {onOpenManager && (
          <button
            type="button"
            onClick={onOpenManager}
            className="min-h-[34px] px-2.5 rounded-lg bg-subtle text-xs font-semibold text-secondary hover:text-primary flex items-center gap-1 shrink-0"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Manage' : 'إدارة'}</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      {filterTabs.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {filterTabs.map((tab) => {
            const active = filterKey === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  if (tab.key === 'sadaqah' && onOpenSadaqah) {
                    onOpenSadaqah();
                    return;
                  }
                  setFilterKey(tab.key);
                }}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1 ${
                  tab.key === 'sadaqah'
                    ? 'tint-sadaqah text-amber-900 dark:text-amber-200'
                    : active
                      ? 'bg-accent text-white'
                      : 'bg-subtle text-secondary hover:text-primary'
                }`}
              >
                {tab.key === 'sadaqah' && <HandHeart className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Actions Container */}
      <div className={gridClass}>
        {displayedActions.map((qa) => {
          const isHorizontal = layout === 'horizontal';
          return (
            <div
              key={qa.id}
              className={`relative group rounded-2xl bg-surface border border-hairline hover:border-accent/50 transition-all select-none ${
                isHorizontal ? 'min-w-[144px] shrink-0' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => handleActionTap(qa)}
                onPointerDown={() => startLongPress(qa)}
                onPointerUp={cancelLongPress}
                onPointerLeave={cancelLongPress}
                onPointerCancel={cancelLongPress}
                className={`w-full text-start flex flex-col justify-between gap-2 ${
                  isCompactTile ? 'p-2 min-h-[82px]' : 'p-3 min-h-[92px]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div
                    className={`${isCompactTile ? 'w-7 h-7' : 'w-9 h-9'} rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs`}
                    style={{ backgroundColor: qa.color || '#0f766e' }}
                  >
                    <AppIcon name={qa.icon} className={isCompactTile ? 'w-4 h-4' : 'w-4.5 h-4.5'} />
                  </div>
                </div>
                <div className="min-w-0">
                  <p
                    className={`font-bold text-primary truncate ${
                      isCompactTile ? 'text-[11px]' : 'text-xs'
                    }`}
                  >
                    {qa.name}
                  </p>
                  <p
                    className={`font-semibold text-accent tabular-nums mt-0.5 ${
                      isCompactTile ? 'text-[10px]' : 'text-xs'
                    }`}
                  >
                    {fmt(qa.defaultAmount)}
                  </p>
                </div>
              </button>

              {!isCompactTile && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openEditModal(qa);
                  }}
                  aria-label={t('edit')}
                  title={t('edit')}
                  className="absolute top-2 end-2 w-7 h-7 rounded-lg bg-subtle/90 text-muted hover:text-primary flex items-center justify-center opacity-80 hover:opacity-100 transition-opacity"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {filteredActions.length > maxSlots && (
        <button
          type="button"
          onClick={() => setShowAllInGrid(true)}
          className="w-full min-h-[38px] rounded-xl bg-subtle text-xs font-semibold text-primary hover:bg-subtle/80"
        >
          {isEn
            ? `Show all (${filteredActions.length})`
            : `عرض الكل (${filteredActions.length})`}
        </button>
      )}
      {showAllInGrid && layout !== 'horizontal' && layout !== 'grid_all' && (
        <button
          type="button"
          onClick={() => setShowAllInGrid(false)}
          className="w-full min-h-[36px] rounded-xl text-xs font-semibold text-secondary hover:text-primary"
        >
          {isEn ? 'Collapse grid' : 'طي الشبكة'}
        </button>
      )}

      {/* Long-press / Quick Edit Modal with 3 Historical Price Versioning Options */}
      <ModalSheet
        open={Boolean(editingQA)}
        onClose={() => setEditingQA(null)}
        title={t('qaEditModalTitle')}
      >
        {editingQA && (
          <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-secondary block mb-1">
                  {isEn ? 'Button Name' : 'اسم الزر'}
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-secondary block mb-1">
                  {t('amount')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-secondary block mb-1">
                  {t('account')}
                </label>
                <select
                  value={editAccountId}
                  onChange={(e) => setEditAccountId(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
                >
                  {activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
              {editingQA.kind !== 'transfer' && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-secondary block mb-1">
                      {isEn ? 'Category' : 'التصنيف'}
                    </label>
                    <select
                      value={editCategoryId}
                      onChange={(e) => setEditCategoryId(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
                    >
                      <option value="">{isEn ? 'None' : 'بدون'}</option>
                      {snapshot.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-secondary block mb-1">
                      {isEn ? 'Group / Context' : 'المجموعة'}
                    </label>
                    <select
                      value={editGroupId}
                      onChange={(e) => setEditGroupId(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
                    >
                      <option value="">{isEn ? 'None' : 'بدون'}</option>
                      {snapshot.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>

            <IconPicker
              compact
              selectedIcon={editIcon}
              selectedColor={editColor}
              onSelectIcon={setEditIcon}
              onSelectColor={setEditColor}
            />

            {/* 3 Historical Price Versioning Choices */}
            <div className="rounded-2xl bg-subtle/70 border border-hairline p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-primary">{t('qaRetroTitle')}</p>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-primary">
                <input
                  type="radio"
                  name="retroMode"
                  checked={retroMode === 'future_only'}
                  onChange={() => setRetroMode('future_only')}
                  className="mt-0.5 accent-emerald-600"
                />
                <span>{t('qaRetroFuture')}</span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-primary">
                <input
                  type="radio"
                  name="retroMode"
                  checked={retroMode === 'date_range'}
                  onChange={() => setRetroMode('date_range')}
                  className="mt-0.5 accent-emerald-600"
                />
                <span>{t('qaRetroDateRange')}</span>
              </label>

              {retroMode === 'date_range' && (
                <div className="ps-6 flex items-center gap-2">
                  <span className="text-xs text-secondary">{t('qaRetroFromDate')}</span>
                  <input
                    type="date"
                    value={retroFromDate}
                    onChange={(e) => setRetroFromDate(e.target.value)}
                    className="min-h-[38px] px-2.5 rounded-xl bg-surface border border-hairline text-xs text-primary"
                  />
                </div>
              )}

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-primary">
                <input
                  type="radio"
                  name="retroMode"
                  checked={retroMode === 'all_past'}
                  onChange={() => setRetroMode('all_past')}
                  className="mt-0.5 accent-emerald-600"
                />
                <span>{t('qaRetroAllPast')}</span>
              </label>

              {retroMode !== 'future_only' && (
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 pt-1">
                  {isEn
                    ? `Preview: ${affectedPreviewCount} past transactions will be updated.`
                    : `معاينة: هيتم تحديث ${affectedPreviewCount} عملية مسجلة بالزر ده.`}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-accent text-white text-sm font-bold"
              >
                {t('save')}
              </button>
              <button
                type="button"
                onClick={() => setEditingQA(null)}
                className="min-h-[44px] px-4 rounded-xl bg-subtle text-sm font-semibold text-secondary"
              >
                {t('cancel')}
              </button>
            </div>
          </form>
        )}
      </ModalSheet>
    </section>
  );
};
