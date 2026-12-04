import React, { useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Edit2,
  Trash2,
  X,
  Lock,
  Check,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Category } from '../../types';
import { IconRenderer } from '../common/IconRenderer';

const CATEGORY_ICONS = [
  'Utensils',
  'Coffee',
  'ShoppingBag',
  'Bus',
  'Car',
  'Fuel',
  'Home',
  'Building2',
  'Zap',
  'Wifi',
  'Smartphone',
  'HeartPulse',
  'Stethoscope',
  'GraduationCap',
  'BookOpen',
  'Film',
  'Music',
  'Plane',
  'Sparkles',
  'Dumbbell',
  'Users',
  'HandHeart',
  'Wrench',
  'ShieldCheck',
  'Briefcase',
  'TrendingUp',
  'Laptop',
  'Key',
  'Coins',
  'Gift',
  'Tag',
  'CircleDollarSign',
];

const CATEGORY_COLORS = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#14b8a6',
  '#6366f1',
  '#84cc16',
  '#64748b',
];

export const CategoriesScreen: React.FC = () => {
  const {
    categories,
    transactions,
    setSubScreen,
    addCategory,
    updateCategory,
    deleteCategory,
  } = useFinance();

  const [activeType, setActiveType] = useState<'expense' | 'income'>('expense');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [icon, setIcon] = useState('Tag');
  const [color, setColor] = useState('#2563eb');
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  const filteredCategories = categories.filter((c) => c.type === activeType);
  const expenseCount = categories.filter((c) => c.type === 'expense').length;
  const incomeCount = categories.filter((c) => c.type === 'income').length;

  const showNotice = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(''), 3500);
  };

  const getLinkedCount = (catId: string) =>
    transactions.filter((t) => t.categoryId === catId).length;

  const openAddModal = () => {
    setEditingCategory(null);
    setName('');
    setType(activeType);
    setIcon(activeType === 'expense' ? 'ShoppingBag' : 'Briefcase');
    setColor(activeType === 'expense' ? '#2563eb' : '#10b981');
    setIsModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCategory(cat);
    setName(cat.name);
    setType(cat.type);
    setIcon(cat.icon);
    setColor(cat.color);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    if (editingCategory) {
      updateCategory({
        ...editingCategory,
        name: trimmed,
        icon,
        color,
      });
      showNotice(`Category "${trimmed}" updated.`);
    } else {
      addCategory({
        name: trimmed,
        type,
        icon,
        color,
        isCustom: true,
      });
      setActiveType(type);
      showNotice(`Category "${trimmed}" added.`);
    }
    setIsModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!categoryToDelete) return;
    const catName = categoryToDelete.name;
    const result = deleteCategory(categoryToDelete.id);
    setCategoryToDelete(null);
    if (result.deleted) {
      showNotice(
        result.reassignedCount > 0
          ? `Removed "${catName}" and moved ${result.reassignedCount} transaction${result.reassignedCount === 1 ? '' : 's'} to Other.`
          : `Removed "${catName}".`
      );
    }
  };

  const isProtectedFallback = (catId: string) => catId === 'exp_other' || catId === 'inc_other';

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-200">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSubScreen(null)}
          className="min-h-[40px] flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Menu</span>
        </button>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Heading */}
      <div className="px-1">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Manage Categories</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Add custom categories, rename existing ones, or remove categories you no longer need.
        </p>
      </div>

      {feedbackBanner && (
        <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Segmented Expense / Income Tabs */}
      <div className="grid grid-cols-2 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-300/70 dark:border-slate-800 rounded-2xl gap-1">
        <button
          type="button"
          onClick={() => setActiveType('expense')}
          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeType === 'expense'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <TrendingDown className="w-3.5 h-3.5" />
          <span>Expenses ({expenseCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveType('income')}
          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeType === 'income'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Income ({incomeCount})</span>
        </button>
      </div>

      {/* Category List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/70 shadow-xs">
        {filteredCategories.map((cat) => {
          const txCount = getLinkedCount(cat.id);
          const lockedFallback = isProtectedFallback(cat.id);

          return (
            <div
              key={cat.id}
              className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                  style={{ backgroundColor: cat.color }}
                >
                  <IconRenderer name={cat.icon} className="w-5 h-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
                    {txCount} transaction{txCount === 1 ? '' : 's'}
                    {lockedFallback ? ' · Default fallback' : cat.isCustom ? ' · Custom' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(cat)}
                  className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white flex items-center justify-center transition cursor-pointer"
                  title="Rename or edit category"
                  aria-label={`Edit ${cat.name}`}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>

                {lockedFallback ? (
                  <div
                    className="w-8 h-8 rounded-lg bg-slate-100/70 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 flex items-center justify-center"
                    title="Default fallback category cannot be removed"
                  >
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCategoryToDelete(cat)}
                    className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center transition cursor-pointer"
                    title="Remove category"
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Category Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingCategory ? 'Edit / Rename Category' : 'Add New Category'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              {/* Type selector for new categories */}
              {!editingCategory && (
                <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 gap-1">
                  <button
                    type="button"
                    onClick={() => setType('expense')}
                    className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                      type === 'expense'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('income')}
                    className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                      type === 'income'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Income
                  </button>
                </div>
              )}

              {/* Preview + Name */}
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                  style={{ backgroundColor: color }}
                >
                  <IconRenderer name={icon} className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    {type} Category
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate block">
                    {name.trim() || 'Category Name'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={type === 'expense' ? 'e.g. Dining Out, Gym, Pets' : 'e.g. Bonus, Dividends'}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  autoFocus
                />
              </div>

              {/* Color Picker */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Color Accent
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {CATEGORY_COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                        color === c ? 'scale-115 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : ''
                      }`}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
              </div>

              {/* Icon Grid */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Select Icon
                </label>
                <div className="grid grid-cols-6 gap-1.5 max-h-40 overflow-y-auto p-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  {CATEGORY_ICONS.map((iconName) => {
                    const selected = icon === iconName;
                    return (
                      <button
                        type="button"
                        key={iconName}
                        onClick={() => setIcon(iconName)}
                        className={`h-9 rounded-lg flex items-center justify-center transition cursor-pointer ${
                          selected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                        }`}
                        title={iconName}
                      >
                        <IconRenderer name={iconName} className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 min-h-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                >
                  {editingCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation Modal */}
      {categoryToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Remove Category?</h3>
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Are you sure you want to remove{' '}
                <strong className="text-slate-900 dark:text-white">&ldquo;{categoryToDelete.name}&rdquo;</strong>?
              </p>

              {getLinkedCount(categoryToDelete.id) > 0 && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300">
                  {getLinkedCount(categoryToDelete.id)} linked transaction
                  {getLinkedCount(categoryToDelete.id) === 1 ? '' : 's'} will automatically move to{' '}
                  <strong>
                    {categoryToDelete.type === 'expense' ? 'Other Expenses' : 'Other Income'}
                  </strong>{' '}
                  so your balances stay intact.
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCategoryToDelete(null)}
                  className="flex-1 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
