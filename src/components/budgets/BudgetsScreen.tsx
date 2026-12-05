import React, { useState } from 'react';
import {
  Target,
  PiggyBank,
  Plus,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Edit2,
  X,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Budget, SavingsGoal } from '../../types';
import { IconRenderer } from '../common/IconRenderer';

export const BudgetsScreen: React.FC = () => {
  const {
    budgets,
    categories,
    transactions,
    accounts,
    settings,
    addBudget,
    updateBudget,
    deleteBudget,
    savingsGoals,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    contributeToSavings,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<'budgets' | 'savings'>('budgets');

  // Budget modal state
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [budgetToDelete, setBudgetToDelete] = useState<Budget | null>(null);
  const [budgetName, setBudgetName] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetCategory, setBudgetCategory] = useState('all');
  const [budgetPeriod, setBudgetPeriod] = useState<'monthly' | 'weekly'>('monthly');

  // Savings modal state
  const [isSavingsModalOpen, setIsSavingsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentSavedAmount, setCurrentSavedAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [goalColor, setGoalColor] = useState('#10b981');
  const [goalIcon, setGoalIcon] = useState('PiggyBank');

  // Contribution modal state
  const [contributeGoal, setContributeGoal] = useState<SavingsGoal | null>(null);
  const [contributionAmount, setContributionAmount] = useState('');
  const [contributionAccount, setContributionAccount] = useState(accounts[0]?.id || '');
  const [contributionNote, setContributionNote] = useState('');

  const formatMoney = (amount: number) => {
    if (settings.privacyHideBalance) return '••••••';
    return `${settings.currencySymbol} ${amount.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  };

  // Current month prefix for expense comparison
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Budget calculations
  const calculateBudgetSpending = (budget: Budget) => {
    let spent = 0;
    if (budget.categoryId === 'all') {
      spent = transactions
        .filter((t) => t.type === 'expense' && t.date.startsWith(currentMonthStr))
        .reduce((sum, t) => sum + t.amount, 0);
    } else {
      spent = transactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.categoryId === budget.categoryId &&
            t.date.startsWith(currentMonthStr)
        )
        .reduce((sum, t) => sum + t.amount, 0);
    }
    const remaining = budget.amount - spent;
    const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
    return { spent, remaining, percentage };
  };

  // Handlers for Budgets
  const handleOpenBudgetModal = (budgetToEdit?: Budget) => {
    if (budgetToEdit) {
      setEditingBudget(budgetToEdit);
      setBudgetName(budgetToEdit.name);
      setBudgetAmount(budgetToEdit.amount.toString());
      setBudgetCategory(budgetToEdit.categoryId || 'all');
      setBudgetPeriod(budgetToEdit.period as 'monthly' | 'weekly');
    } else {
      setEditingBudget(null);
      setBudgetName('');
      setBudgetAmount('');
      setBudgetCategory('all');
      setBudgetPeriod('monthly');
    }
    setIsBudgetModalOpen(true);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(budgetAmount);
    if (!budgetName.trim() || isNaN(amt) || amt <= 0) return;

    if (editingBudget) {
      updateBudget({
        ...editingBudget,
        name: budgetName.trim(),
        amount: amt,
        categoryId: budgetCategory,
        period: budgetPeriod,
      });
    } else {
      addBudget({
        name: budgetName.trim(),
        amount: amt,
        categoryId: budgetCategory,
        period: budgetPeriod,
      });
    }
    setIsBudgetModalOpen(false);
  };

  // Handlers for Savings Goals
  const handleOpenSavingsModal = (goalToEdit?: SavingsGoal) => {
    if (goalToEdit) {
      setEditingGoal(goalToEdit);
      setGoalName(goalToEdit.name);
      setTargetAmount(goalToEdit.targetAmount.toString());
      setCurrentSavedAmount(goalToEdit.currentAmount.toString());
      setTargetDate(goalToEdit.targetDate || '');
      setGoalColor(goalToEdit.color || '#10b981');
      setGoalIcon(goalToEdit.icon || 'PiggyBank');
    } else {
      setEditingGoal(null);
      setGoalName('');
      setTargetAmount('');
      setCurrentSavedAmount('0');
      setTargetDate('');
      setGoalColor('#10b981');
      setGoalIcon('PiggyBank');
    }
    setIsSavingsModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(targetAmount);
    if (!goalName.trim() || isNaN(amt) || amt <= 0) return;

    const resolvedDate =
      targetDate || new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0];

    if (editingGoal) {
      const parsedSaved = parseFloat(currentSavedAmount);
      updateSavingsGoal({
        ...editingGoal,
        name: goalName.trim(),
        targetAmount: amt,
        currentAmount: !isNaN(parsedSaved) && parsedSaved >= 0 ? parsedSaved : editingGoal.currentAmount,
        targetDate: resolvedDate,
        color: goalColor,
        icon: goalIcon,
      });
    } else {
      addSavingsGoal({
        name: goalName.trim(),
        targetAmount: amt,
        targetDate: resolvedDate,
        color: goalColor,
        icon: goalIcon,
      });
    }

    setIsSavingsModalOpen(false);
    setEditingGoal(null);
    setGoalName('');
    setTargetAmount('');
    setCurrentSavedAmount('');
    setTargetDate('');
  };

  const handleContribute = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(contributionAmount);
    if (!contributeGoal || isNaN(amt) || amt <= 0) return;

    contributeToSavings(contributeGoal.id, amt, contributionAccount, contributionNote);
    setContributeGoal(null);
    setContributionAmount('');
    setContributionNote('');
  };

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-200">
      {/* 1. Sub-Tab Switcher: Budgets vs Savings */}
      <div className="grid grid-cols-2 p-1 bg-slate-900 border border-slate-800 rounded-2xl">
        <button
          onClick={() => setActiveTab('budgets')}
          className={`py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 ${
            activeTab === 'budgets'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Expense Budgets</span>
        </button>

        <button
          onClick={() => setActiveTab('savings')}
          className={`py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 ${
            activeTab === 'savings'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <PiggyBank className="w-4 h-4" />
          <span>Savings Goals</span>
        </button>
      </div>

      {/* ===================== TAB 1: BUDGETS ===================== */}
      {activeTab === 'budgets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Active Budgets ({budgets.length})
              </h2>
              <span className="text-[11px] text-slate-500 block truncate">
                Warning triggers: 50% • 75% • 90% • 100%
              </span>
            </div>
            <button
              onClick={() => handleOpenBudgetModal()}
              className="h-8 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm shrink-0 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Create Budget</span>
            </button>
          </div>

          <div className="space-y-3">
            {budgets.length === 0 ? (
              <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-500">
                <Target className="w-8 h-8 mx-auto text-slate-600 mb-2 stroke-[1.5]" />
                <p className="text-xs">No budgets established yet.</p>
                <button
                  onClick={() => handleOpenBudgetModal()}
                  className="mt-2 text-xs font-bold text-blue-400 hover:underline"
                >
                  + Create your first budget
                </button>
              </div>
            ) : (
              budgets.map((b) => {
                const { spent, remaining, percentage } = calculateBudgetSpending(b);
                const isOver = spent >= b.amount;
                const isWarning = percentage >= 75 && !isOver;

                const category = b.categoryId !== 'all' ? categoryMap.get(b.categoryId || '') : null;

                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition space-y-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: category?.color || '#2563eb' }}
                        >
                          <IconRenderer
                            name={category?.icon || 'Target'}
                            className="w-4 h-4"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs font-bold text-white truncate">{b.name}</h3>
                          <span className="text-[10px] text-slate-400 capitalize block truncate">
                            {b.period} Budget • {category ? category.name : 'All Categories'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => handleOpenBudgetModal(b)}
                          className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setBudgetToDelete(b)}
                          className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Numbers: Budget vs Spent vs Remaining */}
                    <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Planned</span>
                        <div className="font-bold text-white mt-0.5">{formatMoney(b.amount)}</div>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Spent</span>
                        <div className={`font-bold mt-0.5 ${isOver ? 'text-red-400' : 'text-slate-200'}`}>
                          {formatMoney(spent)}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Remaining</span>
                        <div
                          className={`font-bold mt-0.5 ${
                            remaining >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {remaining >= 0 ? formatMoney(remaining) : `-${formatMoney(Math.abs(remaining))}`}
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, percentage)}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${
                            isOver
                              ? 'bg-red-500'
                              : percentage >= 90
                              ? 'bg-orange-500'
                              : percentage >= 75
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                          }`}
                        />
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span
                          className={`font-bold flex items-center gap-1 ${
                            isOver
                              ? 'text-red-400'
                              : isWarning
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {isOver ? (
                            <>
                              <AlertCircle className="w-3 h-3" /> Budget Exceeded!
                            </>
                          ) : isWarning ? (
                            <>
                              <AlertTriangle className="w-3 h-3" /> Warning (75%+ Spent)
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" /> On Track
                            </>
                          )}
                        </span>
                        <span className="font-mono text-slate-400 font-semibold">
                          {percentage.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ===================== TAB 2: SAVINGS GOALS ===================== */}
      {activeTab === 'savings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Savings Goals ({savingsGoals.length})
              </h2>
              <span className="text-[11px] text-slate-500">
                Track personal targets & wealth milestones
              </span>
            </div>
            <button
              onClick={() => handleOpenSavingsModal()}
              className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>New Goal</span>
            </button>
          </div>

          <div className="space-y-3">
            {savingsGoals.length === 0 ? (
              <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-500">
                <PiggyBank className="w-8 h-8 mx-auto text-slate-600 mb-2 stroke-[1.5]" />
                <p className="text-xs">No savings goals created yet.</p>
                <button
                  onClick={() => handleOpenSavingsModal()}
                  className="mt-2 text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  + Add your first savings goal
                </button>
              </div>
            ) : (
              savingsGoals.map((goal) => {
                const percentage =
                  goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
                const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

                return (
                  <div
                    key={goal.id}
                    className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: goal.color }}
                        >
                          <IconRenderer name={goal.icon} className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                            {goal.name}
                          </h3>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            Target: {goal.targetDate}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        {/* Add Money (+) */}
                        <button
                          onClick={() => {
                            setContributeGoal(goal);
                            setContributionAmount('');
                          }}
                          title="Add money to goal"
                          aria-label={`Add money to ${goal.name}`}
                          className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-600/20 hover:bg-emerald-100 dark:hover:bg-emerald-600/30 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>

                        {/* Edit Savings Goal */}
                        <button
                          onClick={() => handleOpenSavingsModal(goal)}
                          title="Edit savings goal"
                          aria-label={`Edit ${goal.name}`}
                          className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>

                        {/* Delete Savings Goal */}
                        <button
                          onClick={() => setGoalToDelete(goal)}
                          title="Delete savings goal"
                          aria-label={`Delete ${goal.name}`}
                          className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 flex items-center justify-center transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Progress details */}
                    <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Saved</span>
                        <div className="font-bold text-emerald-400 mt-0.5">
                          {formatMoney(goal.currentAmount)}
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Target</span>
                        <div className="font-bold text-white mt-0.5">
                          {formatMoney(goal.targetAmount)}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Remaining</span>
                        <div className="font-bold text-slate-300 mt-0.5">
                          {formatMoney(remaining)}
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, percentage)}%`, backgroundColor: goal.color }}
                          className="h-full rounded-full transition-all duration-300"
                        />
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-400">
                          {goal.contributions.length} contribution{goal.contributions.length === 1 ? '' : 's'}
                        </span>
                        <span className="font-mono text-emerald-400 font-bold">
                          {percentage.toFixed(1)}% Achieved
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ===================== BUDGET MODAL ===================== */}
      {isBudgetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingBudget ? 'Edit Budget' : 'Create Budget'}
              </h3>
              <button
                onClick={() => setIsBudgetModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Budget Name *
                </label>
                <input
                  type="text"
                  required
                  value={budgetName}
                  onChange={(e) => setBudgetName(e.target.value)}
                  placeholder="e.g. Monthly Grocery, Fuel, Overall Budget"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Budget Limit ({settings.currency}) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  placeholder="e.g. 50000"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Category
                </label>
                <select
                  value={budgetCategory}
                  onChange={(e) => setBudgetCategory(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  <option value="all">Overall (All Expenses)</option>
                  {categories
                    .filter((c) => c.type === 'expense')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Period
                </label>
                <select
                  value={budgetPeriod}
                  onChange={(e) => setBudgetPeriod(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsBudgetModalOpen(false)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== SAVINGS GOAL MODAL ===================== */}
      {isSavingsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
              </h3>
              <button
                onClick={() => {
                  setIsSavingsModalOpen(false);
                  setEditingGoal(null);
                }}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Goal Name *
                </label>
                <input
                  type="text"
                  required
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="e.g. Emergency Fund, New Car, Umrah"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Target Amount ({settings.currency}) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  placeholder="e.g. 500000"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold text-sm"
                />
              </div>

              {editingGoal && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Current Saved Amount ({settings.currency})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={currentSavedAmount}
                    onChange={(e) => setCurrentSavedAmount(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-semibold"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Target Date
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              {/* Theme color picker */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Theme Color
                </label>
                <div className="flex items-center gap-2">
                  {['#10b981', '#2563eb', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'].map((col) => (
                    <button
                      type="button"
                      key={col}
                      onClick={() => setGoalColor(col)}
                      style={{ backgroundColor: col }}
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                        goalColor === col ? 'scale-125 ring-2 ring-slate-900 dark:ring-white' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsSavingsModalOpen(false);
                    setEditingGoal(null);
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  {editingGoal ? 'Save Changes' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== DELETE BUDGET MODAL ===================== */}
      {budgetToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Delete Budget</h3>
              <button
                onClick={() => setBudgetToDelete(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Are you sure you want to delete the <strong className="text-slate-900 dark:text-white">&ldquo;{budgetToDelete.name}&rdquo;</strong> budget?
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setBudgetToDelete(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteBudget(budgetToDelete.id);
                    setBudgetToDelete(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer"
                >
                  Delete Budget
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== DELETE SAVINGS GOAL MODAL ===================== */}
      {goalToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Delete Savings Goal</h3>
              <button
                onClick={() => setGoalToDelete(null)}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed">
                Are you sure you want to delete <strong className="text-white">&ldquo;{goalToDelete.name}&rdquo;</strong>? This removes the savings goal and its milestone progress from this device.
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setGoalToDelete(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteSavingsGoal(goalToDelete.id);
                    setGoalToDelete(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer"
                >
                  Delete Goal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== CONTRIBUTION MODAL ===================== */}
      {contributeGoal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Add Contribution</h3>
                <span className="text-[10px] text-slate-400">To: {contributeGoal.name}</span>
              </div>
              <button
                onClick={() => setContributeGoal(null)}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleContribute} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Amount to Deposit ({settings.currency}) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={contributionAmount}
                  onChange={(e) => setContributionAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-extrabold text-lg text-center"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Deduct from Wallet (Optional)
                </label>
                <select
                  value={contributionAccount}
                  onChange={(e) => setContributionAccount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  <option value="">Do not deduct from wallet</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({settings.currencySymbol} {acc.balance.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Note
                </label>
                <input
                  type="text"
                  value={contributionNote}
                  onChange={(e) => setContributionNote(e.target.value)}
                  placeholder="e.g. Monthly salary portion, bonus"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setContributeGoal(null)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Add Money
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
