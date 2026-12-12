import type React from 'react';
import {
  BarChart3,
  CalendarClock,
  HandCoins,
  HandHeart,
  ListOrdered,
  Search,
  Target,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import type { TranslationKey } from '../i18n/translations';
import type { BottomNavActionId, MainTab, SubView } from '../types/finance';

export interface BottomNavActionMeta {
  id: BottomNavActionId;
  icon: React.FC<{ className?: string }>;
  shortLabelKey: TranslationKey;
  fullLabelKey: TranslationKey;
  routeType: 'tab' | 'subview' | 'quick_search';
  targetTab?: MainTab;
  targetSubView?: SubView;
}

export const BOTTOM_NAV_ACTIONS: BottomNavActionMeta[] = [
  {
    id: 'transactions',
    icon: ListOrdered,
    shortLabelKey: 'navActionTransactionsShort',
    fullLabelKey: 'navActionTransactionsFull',
    routeType: 'subview',
    targetSubView: 'transactions',
  },
  {
    id: 'quick_search',
    icon: Search,
    shortLabelKey: 'navActionQuickSearchShort',
    fullLabelKey: 'navActionQuickSearchFull',
    routeType: 'quick_search',
  },
  {
    id: 'quick_actions',
    icon: Zap,
    shortLabelKey: 'navActionQuickActionsShort',
    fullLabelKey: 'navActionQuickActionsFull',
    routeType: 'subview',
    targetSubView: 'quick_actions',
  },
  {
    id: 'budgets',
    icon: Target,
    shortLabelKey: 'navActionBudgetsShort',
    fullLabelKey: 'navActionBudgetsFull',
    routeType: 'subview',
    targetSubView: 'budgets',
  },
  {
    id: 'accounts',
    icon: Wallet,
    shortLabelKey: 'navActionAccountsShort',
    fullLabelKey: 'navActionAccountsFull',
    routeType: 'tab',
    targetTab: 'accounts',
  },
  {
    id: 'analytics',
    icon: BarChart3,
    shortLabelKey: 'navActionAnalyticsShort',
    fullLabelKey: 'navActionAnalyticsFull',
    routeType: 'tab',
    targetTab: 'analytics',
  },
  {
    id: 'sadaqah',
    icon: HandHeart,
    shortLabelKey: 'navActionSadaqahShort',
    fullLabelKey: 'navActionSadaqahFull',
    routeType: 'subview',
    targetSubView: 'sadaqah',
  },
  {
    id: 'gamiyat',
    icon: Users,
    shortLabelKey: 'navActionGamiyatShort',
    fullLabelKey: 'navActionGamiyatFull',
    routeType: 'subview',
    targetSubView: 'gamiyat',
  },
  {
    id: 'debts',
    icon: HandCoins,
    shortLabelKey: 'navActionDebtsShort',
    fullLabelKey: 'navActionDebtsFull',
    routeType: 'subview',
    targetSubView: 'debts',
  },
  {
    id: 'bills',
    icon: CalendarClock,
    shortLabelKey: 'navActionBillsShort',
    fullLabelKey: 'navActionBillsFull',
    routeType: 'subview',
    targetSubView: 'bills',
  },
];

export const BOTTOM_NAV_ACTION_MAP: Record<BottomNavActionId, BottomNavActionMeta> =
  BOTTOM_NAV_ACTIONS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<BottomNavActionId, BottomNavActionMeta>
  );

export function isBottomNavActionActive(
  actionId: BottomNavActionId,
  activeTab: MainTab,
  subView: SubView,
  quickSearchOpen: boolean
): boolean {
  const meta = BOTTOM_NAV_ACTION_MAP[actionId];
  if (!meta) return false;
  if (meta.routeType === 'quick_search') return quickSearchOpen;
  if (meta.routeType === 'tab') {
    return !quickSearchOpen && subView === 'main' && activeTab === meta.targetTab;
  }
  return !quickSearchOpen && subView === meta.targetSubView;
}
