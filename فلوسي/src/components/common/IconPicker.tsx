import React, { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import {
  AppIcon,
  COLOR_PALETTE,
  ICON_CATEGORIES,
  ICON_OPTIONS,
  type IconCategoryKey,
} from './Icons';
import { useI18n } from '../../i18n/useI18n';

interface IconPickerProps {
  selectedIcon: string;
  selectedColor: string;
  onSelectIcon: (iconId: string) => void;
  onSelectColor?: (color: string) => void;
  compact?: boolean;
}

export const IconPicker: React.FC<IconPickerProps> = ({
  selectedIcon,
  selectedColor,
  onSelectIcon,
  onSelectColor,
  compact = false,
}) => {
  const { language, t } = useI18n();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<IconCategoryKey>('all');
  const [isExpanded, setIsExpanded] = useState(false);

  const selectedMeta = useMemo(
    () => ICON_OPTIONS.find((item) => item.id === selectedIcon) ?? ICON_OPTIONS[0],
    [selectedIcon]
  );

  const filteredIcons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ICON_OPTIONS.filter((item) => {
      if (!q && activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.labelEn.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
      );
    });
  }, [search, activeCategory]);

  const pickerBody = (
    <div className="space-y-3">
      {/* Search bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchIconsPlaceholder')}
          className="w-full min-h-[42px] ps-9 pe-9 rounded-xl bg-subtle border border-hairline text-sm text-primary focus:outline-none focus:ring-2 focus:ring-accent"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label={t('close')}
            className="absolute top-1/2 -translate-y-1/2 end-2 p-1 text-muted hover:text-primary"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      {!search && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {ICON_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-accent text-white'
                    : 'bg-subtle text-secondary hover:text-primary'
                }`}
              >
                {language === 'en' ? cat.labelEn : cat.labelAr}
              </button>
            );
          })}
        </div>
      )}

      {/* Icon Grid */}
      <div className="max-h-56 overflow-y-auto rounded-xl border border-hairline bg-subtle/40 p-2">
        {filteredIcons.length === 0 ? (
          <p className="text-xs text-muted text-center py-6">
            {language === 'en' ? 'No matching icons found' : 'مفيش أيقونات مطابقة للبحث ده'}
          </p>
        ) : (
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
            {filteredIcons.map((item) => {
              const isSelected = selectedIcon === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectIcon(item.id)}
                  title={language === 'en' ? item.labelEn : item.label}
                  className={`min-h-[44px] rounded-xl flex items-center justify-center transition-all border ${
                    isSelected
                      ? 'text-white border-transparent shadow-sm scale-[1.03]'
                      : 'bg-surface border-hairline text-secondary hover:text-primary hover:bg-subtle'
                  }`}
                  style={isSelected ? { backgroundColor: selectedColor || '#0f766e' } : undefined}
                >
                  <AppIcon name={item.id} className="w-5 h-5" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Color Swatches */}
      {onSelectColor && (
        <div>
          <p className="text-xs font-semibold text-secondary mb-1.5">{t('colorLabel')}</p>
          <div className="flex flex-wrap gap-2">
            {COLOR_PALETTE.map((c) => {
              const active = selectedColor === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => onSelectColor(c)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform ${
                    active ? 'ring-2 ring-offset-2 ring-accent scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={c}
                >
                  {active && <Check className="w-4 h-4 text-white" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  if (!compact) {
    return pickerBody;
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-subtle/70 border border-hairline">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
            style={{ backgroundColor: selectedColor || '#0f766e' }}
          >
            <AppIcon name={selectedIcon} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-primary truncate">
              {language === 'en' ? selectedMeta.labelEn : selectedMeta.label}
            </p>
            <p className="text-[11px] text-muted">
              {ICON_OPTIONS.length}+ {language === 'en' ? 'icons available' : 'أيقونة متاحة'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          className="min-h-[38px] px-3 rounded-xl bg-surface border border-hairline text-xs font-semibold text-primary hover:bg-subtle transition-colors shrink-0"
        >
          {isExpanded
            ? language === 'en'
              ? 'Hide picker'
              : 'إخفاء المكتبة'
            : t('pickIconTitle')}
        </button>
      </div>
      {isExpanded && (
        <div className="p-3 rounded-2xl bg-surface border border-hairline shadow-sm">
          {pickerBody}
        </div>
      )}
    </div>
  );
};
