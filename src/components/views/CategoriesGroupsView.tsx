import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit2,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import type { Category, CategorySub, GroupItem } from '../../types/finance';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { IconPicker } from '../common/IconPicker';
import { AppIcon } from '../common/Icons';
import { ModalSheet } from '../common/ModalSheet';

export const CategoriesGroupsView: React.FC = () => {
  const {
    snapshot,
    saveCategory,
    reorderCategories,
    deleteCategory,
    saveGroup,
    reorderGroups,
    deleteGroup,
    pushToast,
  } = useFinanceStore();

  const [tab, setTab] = useState<'categories' | 'groups'>('categories');
  const [catFilter, setCatFilter] = useState<'all' | 'expense' | 'income'>('all');

  // Category modal state
  const [catOpen, setCatOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'expense' | 'income' | 'both'>('expense');
  const [catColor, setCatColor] = useState('#0f766e');
  const [catIcon, setCatIcon] = useState('layers');
  const [modalSubs, setModalSubs] = useState<CategorySub[]>([]);
  const [newModalSubName, setNewModalSubName] = useState('');

  // Inline subcategory quick-add / edit per card
  const [addingSubCatId, setAddingSubCatId] = useState<string | null>(null);
  const [inlineSubName, setInlineSubName] = useState('');
  const [editingSubKey, setEditingSubKey] = useState<{ catId: string; subId: string } | null>(null);
  const [editingSubName, setEditingSubName] = useState('');

  // Group modal state
  const [grpOpen, setGrpOpen] = useState(false);
  const [editingGrp, setEditingGrp] = useState<GroupItem | null>(null);
  const [grpName, setGrpName] = useState('');
  const [grpColor, setGrpColor] = useState('#0f766e');
  const [grpIcon, setGrpIcon] = useState('home');

  // Delete confirmations
  const [deleteCatTarget, setDeleteCatTarget] = useState<Category | null>(null);
  const [deleteGrpTarget, setDeleteGrpTarget] = useState<GroupItem | null>(null);
  const [deleteSubTarget, setDeleteSubTarget] = useState<{
    cat: Category;
    sub: CategorySub;
  } | null>(null);

  // Transaction counts per category, subcategory, and group
  const txCounts = useMemo(() => {
    const byCat = new Map<string, number>();
    const bySub = new Map<string, number>();
    const byGrp = new Map<string, number>();

    for (const tx of snapshot.transactions) {
      if (tx.categoryId) byCat.set(tx.categoryId, (byCat.get(tx.categoryId) || 0) + 1);
      if (tx.subcategoryId) bySub.set(tx.subcategoryId, (bySub.get(tx.subcategoryId) || 0) + 1);
      if (tx.groupId) byGrp.set(tx.groupId, (byGrp.get(tx.groupId) || 0) + 1);
    }
    return { byCat, bySub, byGrp };
  }, [snapshot.transactions]);

  const displayedCategories = useMemo(() => {
    if (catFilter === 'all') return snapshot.categories;
    return snapshot.categories.filter(
      (c) => c.type === catFilter || c.type === 'both'
    );
  }, [snapshot.categories, catFilter]);

  const openNewCat = () => {
    setEditingCat(null);
    setCatName('');
    setCatType(catFilter === 'income' ? 'income' : 'expense');
    setCatColor('#0f766e');
    setCatIcon('layers');
    setModalSubs([]);
    setNewModalSubName('');
    setCatOpen(true);
  };

  const openEditCat = (c: Category) => {
    setEditingCat(c);
    setCatName(c.name);
    setCatType(c.type);
    setCatColor(c.color);
    setCatIcon(c.icon);
    setModalSubs(c.subcategories.map((s) => ({ ...s })));
    setNewModalSubName('');
    setCatOpen(true);
  };

  const handleAddModalSub = () => {
    const trimmed = newModalSubName.trim();
    if (!trimmed) return;
    setModalSubs((prev) => [
      ...prev,
      { id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, name: trimmed },
    ]);
    setNewModalSubName('');
  };

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      pushToast('error', 'اكتب اسم التصنيف الأول.');
      return;
    }
    const cleanSubs = modalSubs
      .map((s) => ({ ...s, name: s.name.trim() }))
      .filter((s) => s.name.length > 0);
    if (newModalSubName.trim()) {
      cleanSubs.push({
        id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: newModalSubName.trim(),
      });
    }

    await saveCategory({
      id: editingCat?.id || `cat_${Date.now().toString(36)}`,
      name: catName.trim(),
      type: catType,
      color: catColor,
      icon: catIcon,
      subcategories: cleanSubs,
      order: editingCat?.order ?? snapshot.categories.length,
      isDefault: editingCat?.isDefault,
    });
    setCatOpen(false);
  };

  const handleInlineAddSub = async (cat: Category) => {
    const trimmed = inlineSubName.trim();
    if (!trimmed) {
      pushToast('error', 'اكتب اسم البند الفرعي الأول.');
      return;
    }
    const newSub: CategorySub = {
      id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
    };
    await saveCategory({
      ...cat,
      subcategories: [...cat.subcategories, newSub],
    });
    setInlineSubName('');
    setAddingSubCatId(null);
  };

  const handleInlineSaveSubRename = async (cat: Category, subId: string) => {
    const trimmed = editingSubName.trim();
    if (!trimmed) {
      pushToast('error', 'اسم البند الفرعي مينفعش يكون فاضي.');
      return;
    }
    await saveCategory({
      ...cat,
      subcategories: cat.subcategories.map((s) =>
        s.id === subId ? { ...s, name: trimmed } : s
      ),
    });
    setEditingSubKey(null);
    setEditingSubName('');
  };

  const handleConfirmDeleteSub = async () => {
    if (!deleteSubTarget) return;
    const { cat, sub } = deleteSubTarget;
    await saveCategory({
      ...cat,
      subcategories: cat.subcategories.filter((s) => s.id !== sub.id),
    });
    setDeleteSubTarget(null);
  };

  const handleMoveCat = async (catId: string, dir: -1 | 1) => {
    const index = snapshot.categories.findIndex((c) => c.id === catId);
    const nextIdx = index + dir;
    if (index < 0 || nextIdx < 0 || nextIdx >= snapshot.categories.length) return;
    const ids = snapshot.categories.map((c) => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderCategories(ids);
  };

  const handleMoveGrp = async (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= snapshot.groups.length) return;
    const ids = snapshot.groups.map((g) => g.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    await reorderGroups(ids);
  };

  const openNewGrp = () => {
    setEditingGrp(null);
    setGrpName('');
    setGrpColor('#0f766e');
    setGrpIcon('home');
    setGrpOpen(true);
  };

  const openEditGrp = (g: GroupItem) => {
    setEditingGrp(g);
    setGrpName(g.name);
    setGrpColor(g.color);
    setGrpIcon(g.icon);
    setGrpOpen(true);
  };

  const handleSaveGrp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grpName.trim()) {
      pushToast('error', 'اكتب اسم المجموعة الأول.');
      return;
    }
    await saveGroup({
      id: editingGrp?.id || `grp_${Date.now().toString(36)}`,
      name: grpName.trim(),
      color: grpColor,
      icon: grpIcon,
      order: editingGrp?.order ?? snapshot.groups.length,
      isDefault: editingGrp?.isDefault,
    });
    setGrpOpen(false);
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Top Tabs & Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-subtle rounded-xl">
          <button
            type="button"
            onClick={() => setTab('categories')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold ${
              tab === 'categories' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
            }`}
          >
            التصنيفات والبنود ({snapshot.categories.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('groups')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold ${
              tab === 'groups' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
            }`}
          >
            المجموعات / السياقات ({snapshot.groups.length})
          </button>
        </div>

        <button
          type="button"
          onClick={tab === 'categories' ? openNewCat : openNewGrp}
          className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{tab === 'categories' ? 'ضِيف تصنيف رئيسي' : 'ضِيف مجموعة / سياق'}</span>
        </button>
      </div>

      {tab === 'categories' ? (
        <div className="space-y-4">
          {/* Expense / Income Filter Pills */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-subtle rounded-xl">
              {[
                { id: 'all' as const, label: 'الكل' },
                { id: 'expense' as const, label: 'تصنيفات المصروفات' },
                { id: 'income' as const, label: 'تصنيفات الدخل' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCatFilter(f.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium ${
                    catFilter === f.id ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">
              التصنيف يحدد <strong className="text-primary">طبيعة البند</strong> (أكل، مواصلات، فواتير)، والبنود الفرعية للتفاصيل.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {displayedCategories.map((c) => {
              const globalIdx = snapshot.categories.findIndex((item) => item.id === c.id);
              const catTxCount = txCounts.byCat.get(c.id) || 0;
              const isAddingHere = addingSubCatId === c.id;

              return (
                <div
                  key={c.id}
                  className="rounded-2xl bg-surface border border-hairline p-4 space-y-3"
                >
                  {/* Parent Category Header */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: c.color }}
                      >
                        <AppIcon name={c.icon} className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-primary truncate">{c.name}</h3>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              c.type === 'income'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : c.type === 'both'
                                  ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {c.type === 'expense'
                              ? 'مصروف'
                              : c.type === 'income'
                                ? 'دخل'
                                : 'مصروف ودخل'}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted tabular-nums mt-0.5">
                          {catTxCount} عملية مرتبطة · {c.subcategories.length} بند فرعي
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={globalIdx <= 0}
                        onClick={() => void handleMoveCat(c.id, -1)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary disabled:opacity-25"
                        aria-label="طلّع لفوق"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={globalIdx === snapshot.categories.length - 1}
                        onClick={() => void handleMoveCat(c.id, 1)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary disabled:opacity-25"
                        aria-label="نزّل لتحت"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditCat(c)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary"
                        aria-label="تعديل التصنيف"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteCatTarget(c)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                        aria-label="مسح التصنيف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Subcategories List & Inline Management */}
                  <div className="rounded-xl bg-subtle/70 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-secondary flex items-center gap-1">
                        <Tag className="w-3 h-3 text-muted" />
                        <span>البنود الفرعية</span>
                      </span>
                      {!isAddingHere && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingSubCatId(c.id);
                            setInlineSubName('');
                          }}
                          className="text-[11px] font-semibold text-accent hover:underline flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" />
                          <span>ضِيف بند فرعي</span>
                        </button>
                      )}
                    </div>

                    {c.subcategories.length === 0 && !isAddingHere ? (
                      <p className="text-[11px] text-muted py-1">
                        مفيش بنود فرعية لسه جوه التصنيف ده.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {c.subcategories.map((sub) => {
                          const subCount = txCounts.bySub.get(sub.id) || 0;
                          const isEditingThisSub =
                            editingSubKey?.catId === c.id && editingSubKey?.subId === sub.id;

                          return (
                            <div
                              key={sub.id}
                              className="rounded-lg bg-surface px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                            >
                              {isEditingThisSub ? (
                                <div className="flex-1 flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={editingSubName}
                                    onChange={(e) => setEditingSubName(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        void handleInlineSaveSubRename(c, sub.id);
                                      }
                                    }}
                                    className="flex-1 min-h-[30px] px-2 rounded bg-subtle border border-hairline text-xs text-primary"
                                    autoFocus
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleInlineSaveSubRename(c, sub.id)}
                                    className="p-1 text-emerald-600 hover:bg-subtle rounded"
                                    aria-label="حفظ"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingSubKey(null)}
                                    className="p-1 text-muted hover:bg-subtle rounded"
                                    aria-label="إلغاء"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="min-w-0 flex items-center gap-2">
                                    <span className="font-medium text-primary truncate">
                                      {sub.name}
                                    </span>
                                    <span className="text-[10px] text-muted tabular-nums shrink-0">
                                      ({subCount} عملية)
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingSubKey({ catId: c.id, subId: sub.id });
                                        setEditingSubName(sub.name);
                                      }}
                                      className="p-1 text-muted hover:text-primary rounded"
                                      aria-label={`تعديل ${sub.name}`}
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteSubTarget({ cat: c, sub })}
                                      className="p-1 text-muted hover:text-rose-600 rounded"
                                      aria-label={`مسح ${sub.name}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {isAddingHere && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={inlineSubName}
                          onChange={(e) => setInlineSubName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleInlineAddSub(c);
                            }
                          }}
                          placeholder="اسم البند الفرعي الجديد..."
                          className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-surface border border-hairline text-xs text-primary"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => void handleInlineAddSub(c)}
                          className="min-h-[34px] px-3 rounded-lg bg-accent text-white text-xs font-medium"
                        >
                          إضافة
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingSubCatId(null)}
                          className="min-h-[34px] px-2 rounded-lg text-muted hover:text-primary text-xs"
                        >
                          إلغاء
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted">
            المجموعات بتمثل <strong className="text-primary">سياق أو جهة العملية</strong> (زي: البيت، الشغل، شخصي) عشان تعرف كل جهة صرفت كام ودخّلت كام.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {snapshot.groups.map((g, idx) => {
              const grpCount = txCounts.byGrp.get(g.id) || 0;
              return (
                <div
                  key={g.id}
                  className="rounded-2xl bg-surface border border-hairline p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: g.color }}
                    >
                      <AppIcon name={g.icon} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-primary truncate">{g.name}</h3>
                      <p className="text-[11px] text-muted tabular-nums">
                        {grpCount} عملية مرتبطة بالسياق ده
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveGrp(idx, -1)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary disabled:opacity-25"
                      aria-label="طلّع لفوق"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === snapshot.groups.length - 1}
                      onClick={() => void handleMoveGrp(idx, 1)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary disabled:opacity-25"
                      aria-label="نزّل لتحت"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditGrp(g)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary"
                      aria-label="تعديل المجموعة"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteGrpTarget(g)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600"
                      aria-label="مسح المجموعة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Category Add/Edit Modal */}
      <ModalSheet
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title={editingCat ? 'تعديل التصنيف' : 'ضِيف تصنيف رئيسي'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveCat} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">اسم التصنيف</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="مثال: أكل وشرب، أرباح مشاريع"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">النوع</label>
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as typeof catType)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
              >
                <option value="expense">مصروف</option>
                <option value="income">دخل</option>
                <option value="both">مصروف ودخل</option>
              </select>
            </div>
          </div>

          {/* Interactive Subcategories Editor (preserves IDs) */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-secondary">
              البنود الفرعية جوه التصنيف ده
            </label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {modalSubs.map((sub, idx) => (
                <div key={sub.id} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={sub.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setModalSubs((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, name: val } : s))
                      );
                    }}
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-subtle border border-hairline text-xs text-primary"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setModalSubs((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    aria-label="حذف البند"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newModalSubName}
                onChange={(e) => setNewModalSubName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddModalSub();
                  }
                }}
                placeholder="اكتب اسم بند فرعي جديد واضغط إضافة..."
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-subtle border border-hairline text-xs text-primary"
              />
              <button
                type="button"
                onClick={handleAddModalSub}
                className="min-h-[40px] px-3 rounded-xl border border-hairline text-xs font-semibold text-accent hover:bg-subtle"
              >
                + إضافة بند
              </button>
            </div>
          </div>

          <IconPicker
            compact
            selectedIcon={catIcon}
            selectedColor={catColor}
            onSelectIcon={setCatIcon}
            onSelectColor={setCatColor}
          />
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            احفظ التصنيف
          </button>
        </form>
      </ModalSheet>

      {/* Group Add/Edit Modal */}
      <ModalSheet
        open={grpOpen}
        onClose={() => setGrpOpen(false)}
        title={editingGrp ? 'تعديل المجموعة / السياق' : 'ضِيف مجموعة / سياق جديد'}
      >
        <form onSubmit={handleSaveGrp} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">اسم المجموعة / السياق</label>
            <input
              type="text"
              required
              value={grpName}
              onChange={(e) => setGrpName(e.target.value)}
              placeholder="مثال: البيت، الشغل، شخصي، المشروع الجديد"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-subtle border border-hairline text-sm text-primary"
            />
          </div>
          <IconPicker
            compact
            selectedIcon={grpIcon}
            selectedColor={grpColor}
            onSelectIcon={setGrpIcon}
            onSelectColor={setGrpColor}
          />
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold"
          >
            احفظ المجموعة
          </button>
        </form>
      </ModalSheet>

      {/* Confirm Delete Category */}
      <ConfirmDialog
        open={!!deleteCatTarget}
        title="تأكيد حذف التصنيف"
        message={
          deleteCatTarget
            ? `متأكد إنك عايز تحذف تصنيف "${deleteCatTarget.name}"؟ (${txCounts.byCat.get(deleteCatTarget.id) || 0} عملية مرتبطة بيه هتفضل موجودة من غير تصنيف).`
            : ''
        }
        danger
        confirmLabel="احذف التصنيف"
        onConfirm={async () => {
          if (deleteCatTarget) {
            await deleteCategory(deleteCatTarget.id);
            setDeleteCatTarget(null);
          }
        }}
        onCancel={() => setDeleteCatTarget(null)}
      />

      {/* Confirm Delete Subcategory */}
      <ConfirmDialog
        open={!!deleteSubTarget}
        title="تأكيد حذف البند الفرعي"
        message={
          deleteSubTarget
            ? `متأكد إنك عايز تحذف البند الفرعي "${deleteSubTarget.sub.name}"؟ (${txCounts.bySub.get(deleteSubTarget.sub.id) || 0} عملية مرتبطة بيه).`
            : ''
        }
        danger
        confirmLabel="احذف البند"
        onConfirm={handleConfirmDeleteSub}
        onCancel={() => setDeleteSubTarget(null)}
      />

      {/* Confirm Delete Group */}
      <ConfirmDialog
        open={!!deleteGrpTarget}
        title="تأكيد حذف المجموعة"
        message={
          deleteGrpTarget
            ? `متأكد إنك عايز تحذف مجموعة "${deleteGrpTarget.name}"؟ (${txCounts.byGrp.get(deleteGrpTarget.id) || 0} عملية مرتبطة بيها هتفضل في السجل).`
            : ''
        }
        danger
        confirmLabel="احذف المجموعة"
        onConfirm={async () => {
          if (deleteGrpTarget) {
            await deleteGroup(deleteGrpTarget.id);
            setDeleteGrpTarget(null);
          }
        }}
        onCancel={() => setDeleteGrpTarget(null)}
      />
    </div>
  );
};
