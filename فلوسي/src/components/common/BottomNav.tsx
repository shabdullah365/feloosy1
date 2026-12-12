import React from 'react';
import { BarChart3, Home, ListOrdered, Menu, Plus, Search, Wallet } from 'lucide-react';
import { DEFAULT_BOTTOM_NAV_CONFIG } from '../../db/indexedDb';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { useI18n } from '../../i18n/useI18n';
import type { BottomNavActionId, MainTab, SubView } from '../../types/finance';
import { BOTTOM_NAV_ACTION_MAP, isBottomNavActionActive } from '../../utils/bottomNav';

interface BottomNavProps {
  activeTab: MainTab;
  subView: SubView;
  quickSearchOpen: boolean;
  onSelectTab: (tab: MainTab) => void;
  onPressAdd: () => void;
  onOpenSubView: (view: SubView) => void;
  onOpenQuickSearch: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  subView,
  quickSearchOpen,
  onSelectTab,
  onPressAdd,
  onOpenSubView,
  onOpenQuickSearch,
}) => {
  const { snapshot } = useFinanceStore();
  const { t, bi } = useI18n();

  const navConfig = snapshot.preferences.bottomNavConfig || DEFAULT_BOTTOM_NAV_CONFIG;
  const isSevenMode = navConfig.mode === '7';

  const startSlots: BottomNavActionId[] = isSevenMode
    ? [navConfig.right1, navConfig.right2]
    : [navConfig.right1];
  const endSlots: BottomNavActionId[] = isSevenMode
    ? [navConfig.left1, navConfig.left2]
    : [navConfig.left1];

  const visibleCustomSlots: BottomNavActionId[] = [...startSlots, ...endSlots];

  const handleTriggerAction = (actionId: BottomNavActionId) => {
    const meta = BOTTOM_NAV_ACTION_MAP[actionId];
    if (!meta) return;
    if (meta.routeType === 'quick_search') {
      onOpenQuickSearch();
    } else if (meta.routeType === 'tab' && meta.targetTab) {
      onSelectTab(meta.targetTab);
    } else if (meta.routeType === 'subview' && meta.targetSubView) {
      onOpenSubView(meta.targetSubView);
    }
  };

  const isDashboard = !quickSearchOpen && activeTab === 'dashboard' && subView === 'main';
  const isAdd = !quickSearchOpen && activeTab === 'add' && subView === 'main';
  const isAccounts = !quickSearchOpen && activeTab === 'accounts' && subView === 'main';
  const isAnalytics = !quickSearchOpen && activeTab === 'analytics' && subView === 'main';
  const isTransactions = !quickSearchOpen && subView === 'transactions';

  // Highlight "More" only when inside More tab and the active subView isn't already represented as a visible bottom slot
  const activeSubViewInBottomBar = visibleCustomSlots.some((actionId) => {
    const meta = BOTTOM_NAV_ACTION_MAP[actionId];
    return meta?.routeType === 'subview' && meta.targetSubView === subView;
  });
  const isMore = !quickSearchOpen && activeTab === 'more' && !activeSubViewInBottomBar;

  // Compact styling for 7-button mode so touch targets remain comfortable on mobile & tablet
  const iconClass = isSevenMode ? 'w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0' : 'w-5 h-5 shrink-0';
  const labelClass = isSevenMode
    ? 'text-[9.5px] sm:text-[11px] leading-tight truncate max-w-full'
    : 'text-[11px] leading-tight whitespace-nowrap truncate max-w-full';
  const itemBtnBase = isSevenMode
    ? 'min-h-[46px] min-w-0 px-0.5 flex flex-col items-center justify-center gap-0.5 transition-colors'
    : 'min-h-[46px] min-w-0 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors';

  // Extra user-pinned actions for Desktop Sidebar (excluding ones already pinned statically in the sidebar)
  const staticSidebarActions = new Set<BottomNavActionId>([
    'accounts',
    'transactions',
    'quick_search',
    'analytics',
  ]);
  const extraDesktopPinned = Array.from(new Set(visibleCustomSlots)).filter(
    (id) => !staticSidebarActions.has(id)
  );

  const renderMobileSlot = (actionId: BottomNavActionId, slotKey: string) => {
    const meta = BOTTOM_NAV_ACTION_MAP[actionId];
    if (!meta) return null;
    const Icon = meta.icon;
    const active = isBottomNavActionActive(actionId, activeTab, subView, quickSearchOpen);
    return (
      <button
        key={slotKey}
        type="button"
        onClick={() => handleTriggerAction(actionId)}
        aria-label={t(meta.fullLabelKey)}
        className={`${itemBtnBase} ${
          active ? 'text-accent font-bold' : 'text-muted hover:text-primary'
        }`}
      >
        <Icon className={iconClass} />
        <span className={labelClass}>{t(meta.shortLabelKey)}</span>
      </button>
    );
  };

  return (
    <>
      {/* Mobile & Tablet Bottom Tab Bar */}
      <nav
        aria-label={bi('التنقل الرئيسي', 'شريط التنقل الرئيسي', 'Main Navigation', 'Primary Navigation')}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-hairline safe-pb"
      >
        <div
          className={`grid items-center h-16 ${
            isSevenMode ? 'grid-cols-7 px-0.5 sm:px-2' : 'grid-cols-5 px-1 sm:px-2'
          }`}
        >
          {/* Fixed Start Slot: Home / Dashboard */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className={`${itemBtnBase} ${
              isDashboard ? 'text-accent font-bold' : 'text-muted hover:text-primary'
            }`}
          >
            <Home className={iconClass} />
            <span className={labelClass}>{t('navDashboard')}</span>
          </button>

          {/* Customizable Start-Side Slots (Right 1 [, Right 2] in RTL) */}
          {startSlots.map((actionId, idx) => renderMobileSlot(actionId, `start-${idx}-${actionId}`))}

          {/* Fixed Center Slot: Primary (+) Button */}
          <button
            type="button"
            onClick={onPressAdd}
            aria-label={t('navAdd')}
            className="min-h-[48px] min-w-0 flex flex-col items-center justify-center -mt-3 transition-transform active:scale-95"
          >
            <span
              className={`${
                isSevenMode ? 'w-11 h-11 sm:w-12 sm:h-12' : 'w-12 h-12'
              } rounded-2xl flex items-center justify-center shadow-lg transition-colors ${
                isAdd
                  ? 'bg-accent text-white ring-4 ring-[var(--accent-ring)]'
                  : 'bg-accent text-white'
              }`}
            >
              <Plus className={isSevenMode ? 'w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]' : 'w-6 h-6 stroke-[2.5]'} />
            </span>
            <span
              className={`${
                isSevenMode ? 'text-[9.5px] sm:text-[10px]' : 'text-[10px]'
              } leading-tight mt-0.5 whitespace-nowrap ${
                isAdd ? 'text-accent font-bold' : 'text-secondary font-medium'
              }`}
            >
              {t('navAdd')}
            </span>
          </button>

          {/* Customizable End-Side Slots (Left 1 [, Left 2] in RTL) */}
          {endSlots.map((actionId, idx) => renderMobileSlot(actionId, `end-${idx}-${actionId}`))}

          {/* Fixed End Slot: More */}
          <button
            type="button"
            onClick={() => onSelectTab('more')}
            className={`${itemBtnBase} ${
              isMore ? 'text-accent font-bold' : 'text-muted hover:text-primary'
            }`}
          >
            <Menu className={iconClass} />
            <span className={labelClass}>{t('navMore')}</span>
          </button>
        </div>
      </nav>

      {/* Desktop Sidebar Rail */}
      <aside
        aria-label={bi('القائمة الجانبية', 'القائمة الجانبية', 'Sidebar Navigation', 'Sidebar Menu')}
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-e border-hairline bg-surface p-4 gap-2 sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto"
      >
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isDashboard
                ? 'bg-accent-soft text-accent-soft font-semibold'
                : 'text-secondary hover:bg-subtle hover:text-primary'
            }`}
          >
            <Home className="w-5 h-5 shrink-0" />
            <span>{t('navDashboard')}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('accounts')}
            className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isAccounts
                ? 'bg-accent-soft text-accent-soft font-semibold'
                : 'text-secondary hover:bg-subtle hover:text-primary'
            }`}
          >
            <Wallet className="w-5 h-5 shrink-0" />
            <span>{t('navAccounts')}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSubView('transactions')}
            className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isTransactions
                ? 'bg-accent-soft text-accent-soft font-semibold'
                : 'text-secondary hover:bg-subtle hover:text-primary'
            }`}
          >
            <ListOrdered className="w-5 h-5 shrink-0" />
            <span>{t('titleTransactions')}</span>
          </button>

          <button
            type="button"
            onClick={onPressAdd}
            className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isAdd
                ? 'bg-accent text-white font-semibold'
                : 'bg-accent/10 text-accent hover:bg-accent/15 font-semibold'
            }`}
          >
            <Plus className="w-5 h-5 shrink-0" />
            <span>{t('navAdd')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenQuickSearch}
            className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              quickSearchOpen
                ? 'bg-accent-soft text-accent-soft font-semibold'
                : 'text-secondary hover:bg-subtle hover:text-primary'
            }`}
          >
            <Search className="w-5 h-5 shrink-0" />
            <span>{bi('بحث سريع', 'بحث سريع', 'Quick Search', 'Quick Search')}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('analytics')}
            className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isAnalytics
                ? 'bg-accent-soft text-accent-soft font-semibold'
                : 'text-secondary hover:bg-subtle hover:text-primary'
            }`}
          >
            <BarChart3 className="w-5 h-5 shrink-0" />
            <span>{t('navAnalytics')}</span>
          </button>

          {/* Extra User-Pinned Shortcuts from Bottom Nav Customization */}
          {extraDesktopPinned.map((actionId) => {
            const meta = BOTTOM_NAV_ACTION_MAP[actionId];
            if (!meta) return null;
            const Icon = meta.icon;
            const active = isBottomNavActionActive(actionId, activeTab, subView, quickSearchOpen);
            return (
              <button
                key={`desk-${actionId}`}
                type="button"
                onClick={() => handleTriggerAction(actionId)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-accent-soft text-accent-soft font-semibold'
                    : 'text-secondary hover:bg-subtle hover:text-primary'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{t(meta.fullLabelKey)}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onSelectTab('more')}
            className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isMore
                ? 'bg-accent-soft text-accent-soft font-semibold'
                : 'text-secondary hover:bg-subtle hover:text-primary'
            }`}
          >
            <Menu className="w-5 h-5 shrink-0" />
            <span>{t('navMore')}</span>
          </button>
        </div>
      </aside>
    </>
  );
};
