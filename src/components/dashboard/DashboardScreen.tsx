import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ArrowDownCircle,
  ArrowUpCircle,
  ArrowRightLeft,
  Target,
  BarChart2,
  Calendar,
  ChevronRight,
  Sparkles,
  Clock,
  Activity,
  PieChart,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { IconRenderer } from '../common/IconRenderer';

export const DashboardScreen: React.FC = () => {
  const {
    totalBalance,
    totalIncome,
    totalExpense,
    netSavings,
    todayExpense,
    thisWeekExpense,
    thisMonthExpense,
    averageDailySpending,
    highestSpendingCategory,
    accounts,
    transactions,
    categories,
    budgets,
    debts,
    settings,
    openAddModal,
    openTransferModal,
    setActiveTab,
    setSubScreen,
  } = useFinance();

  const formatMoney = (amount: number) => {
    if (settings.privacyHideBalance) {
      return '••••••';
    }
    return `${settings.currencySymbol} ${amount.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  };

  const formatShortDate = (isoDate: string) => {
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
    const [y, m, d] = parts;
    const dateObj = new Date(y, m - 1, d);
    const currentYear = new Date().getFullYear();
    return dateObj.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      ...(y !== currentYear ? { year: '2-digit' } : {}),
    });
  };

  // Recent transactions (last 5)
  const recentTransactions = transactions.slice(0, 5);

  // Category breakdown for current month
  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.date.startsWith(currentMonthStr)
  );

  const categoryTotals: Record<string, number> = {};
  monthExpenses.forEach((t) => {
    categoryTotals[t.categoryId] = (categoryTotals[t.categoryId] || 0) + t.amount;
  });

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const sortedCategories = Object.entries(categoryTotals)
    .map(([catId, amt]) => {
      const cat = categoryMap.get(catId);
      return {
        id: catId,
        name: cat?.name || 'Other',
        color: cat?.color || '#64748b',
        icon: cat?.icon || 'CircleDollarSign',
        amount: amt,
        percentage: thisMonthExpense > 0 ? (amt / thisMonthExpense) * 100 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // Overall monthly budget status
  const overallBudget = budgets.find((b) => b.categoryId === 'all');
  const budgetProgress =
    overallBudget && overallBudget.amount > 0
      ? Math.min(100, Math.round((thisMonthExpense / overallBudget.amount) * 100))
      : null;
  const remainingBudget = overallBudget ? overallBudget.amount - thisMonthExpense : null;

  // Active debts overview
  const totalOwedToMe = debts
    .filter((d) => d.type === 'lent' && d.status === 'active')
    .reduce((sum, d) => sum + (d.principalAmount - d.repayments.reduce((r, p) => r + p.amount, 0)), 0);

  const totalIOwe = debts
    .filter((d) => d.type === 'borrowed' && d.status === 'active')
    .reduce((sum, d) => sum + (d.principalAmount - d.repayments.reduce((r, p) => r + p.amount, 0)), 0);

  // Current Month Daily Income vs Expenses Graph Data
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);

  const cashflowCurrentMonth = useMemo(() => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const year = now.getFullYear();
    const monthIdx = now.getMonth();
    const todayNum = now.getDate();
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const monthPrefix = `${year}-${pad(monthIdx + 1)}`;
    const monthShortName = now.toLocaleDateString(undefined, { month: 'short' });
    const monthShortYear = now.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const dateStr = `${monthPrefix}-${pad(dayNum)}`;
      return {
        dayNum,
        date: dateStr,
        dateLabel: `${monthShortName} ${dayNum}`,
        isToday: dayNum === todayNum,
        income: 0,
        expense: 0,
      };
    });

    const dayLookup = new Map(days.map((d) => [d.date, d]));
    transactions.forEach((tx) => {
      const bucket = dayLookup.get(tx.date);
      if (!bucket) return;
      if (tx.type === 'income') bucket.income += Number(tx.amount) || 0;
      else if (tx.type === 'expense') bucket.expense += Number(tx.amount) || 0;
    });

    const totalMonthIncome = days.reduce((s, d) => s + d.income, 0);
    const totalMonthExpense = days.reduce((s, d) => s + d.expense, 0);
    const maxVal = Math.max(1, ...days.map((d) => Math.max(d.income, d.expense)));

    const tickDays = [1, 5, 10, 15, 20, ...(daysInMonth >= 29 ? [25] : []), daysInMonth];

    return {
      days,
      daysInMonth,
      tickDays,
      monthShortName,
      monthShortYear,
      maxVal,
      totalMonthIncome,
      totalMonthExpense,
      hasData: totalMonthIncome > 0 || totalMonthExpense > 0,
    };
  }, [transactions]);

  // Current Month Pie Chart Data (Expenses, Income, Savings)
  const [selectedPieKey, setSelectedPieKey] = useState<'expense' | 'income' | 'savings' | null>(null);

  const monthlyPieData = useMemo(() => {
    const income = cashflowCurrentMonth.totalMonthIncome;
    const expense = cashflowCurrentMonth.totalMonthExpense;
    const rawSavings = income - expense;
    const savingsPositive = Math.max(0, rawSavings);
    const sliceTotal = expense + income + savingsPositive;

    const items = [
      {
        key: 'expense' as const,
        label: 'Expenses',
        value: expense,
        displayAmount: expense,
        pct: sliceTotal > 0 ? (expense / sliceTotal) * 100 : 0,
        strokeColor: '#f43f5e',
        dotClass: 'bg-rose-500',
        textClass: 'text-rose-600 dark:text-rose-400',
      },
      {
        key: 'income' as const,
        label: 'Income',
        value: income,
        displayAmount: income,
        pct: sliceTotal > 0 ? (income / sliceTotal) * 100 : 0,
        strokeColor: '#10b981',
        dotClass: 'bg-emerald-500',
        textClass: 'text-emerald-600 dark:text-emerald-400',
      },
      {
        key: 'savings' as const,
        label: 'Savings',
        value: savingsPositive,
        displayAmount: rawSavings,
        pct: sliceTotal > 0 ? (savingsPositive / sliceTotal) * 100 : 0,
        strokeColor: '#3b82f6',
        dotClass: 'bg-blue-500',
        textClass: rawSavings >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400',
      },
    ];

    const activeSlices = items.filter((item) => item.value > 0);
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const gap = activeSlices.length > 1 ? 2.5 : 0;

    let cumulativeLength = 0;
    const segments = activeSlices.map((item) => {
      const rawLength = (item.value / sliceTotal) * circumference;
      const drawLength = Math.max(1, rawLength - gap);
      const offset = -cumulativeLength;
      cumulativeLength += rawLength;
      return {
        ...item,
        drawLength,
        offset,
        circumference,
      };
    });

    const savingsRate = income > 0 ? Math.max(0, Math.round((rawSavings / income) * 100)) : 0;

    return {
      items,
      segments,
      radius,
      rawSavings,
      savingsRate,
      hasData: cashflowCurrentMonth.hasData,
    };
  }, [cashflowCurrentMonth]);

  return (
    <div className="space-y-5 pb-24 animate-in fade-in duration-200">
      {/* 1. Hero Financial Overview Card (Adaptive Light/Dark + Accent Glow) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-slate-50 to-blue-50/70 dark:from-blue-950 dark:via-slate-900 dark:to-slate-950 border border-slate-200 dark:border-blue-900/60 p-4 sm:p-5 shadow-sm dark:shadow-xl text-slate-950 dark:text-white">
        {/* Glow ambient background elements driven by selected Accent Color */}
        <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full accent-glow-orb opacity-15 dark:opacity-25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full accent-glow-orb-secondary opacity-15 dark:opacity-20 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="font-semibold text-slate-600 dark:text-slate-200">Total Available Balance</span>
            <span className="text-[11px] font-bold accent-text accent-soft-bg border px-2.5 py-0.5 rounded-full shadow-xs">
              Live Safe-Balance
            </span>
          </div>

          <div className="mt-2 text-3xl sm:text-4xl font-black text-slate-950 dark:text-white tracking-tight tabular-nums">
            {formatMoney(totalBalance)}
          </div>

          {/* Income vs Expenses Mini Grid */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 mt-4 sm:mt-5 pt-4 border-t border-slate-300 dark:border-white/15">
            {(() => {
              const incomeText = formatMoney(totalIncome);
              const expenseText = formatMoney(totalExpense);
              const savingsText = formatMoney(netSavings);
              const getStatTextClass = (text: string) => {
                if (text.length >= 13) return 'text-[10px] sm:text-xs md:text-sm';
                if (text.length >= 10) return 'text-[11px] sm:text-sm md:text-base';
                return 'text-xs sm:text-sm md:text-base';
              };

              return (
                <>
                  {/* Income */}
                  <div className="px-2 py-2.5 sm:p-3 rounded-2xl bg-white/95 dark:bg-white/10 backdrop-blur-md border border-slate-200/90 dark:border-white/15 shadow-xs min-w-0">
                    <div className="flex items-center gap-1 sm:gap-1.5 text-emerald-600 dark:text-emerald-300 text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap">
                      <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      <span>Income</span>
                    </div>
                    <div className={`mt-1 font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight break-words ${getStatTextClass(incomeText)}`}>
                      {incomeText}
                    </div>
                  </div>

                  {/* Expenses */}
                  <div className="px-2 py-2.5 sm:p-3 rounded-2xl bg-white/95 dark:bg-white/10 backdrop-blur-md border border-slate-200/90 dark:border-white/15 shadow-xs min-w-0">
                    <div className="flex items-center gap-1 sm:gap-1.5 text-rose-600 dark:text-rose-300 text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap">
                      <TrendingDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      <span>Expenses</span>
                    </div>
                    <div className={`mt-1 font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight break-words ${getStatTextClass(expenseText)}`}>
                      {expenseText}
                    </div>
                  </div>

                  {/* Net Savings */}
                  <div className="px-2 py-2.5 sm:p-3 rounded-2xl bg-white/95 dark:bg-white/10 backdrop-blur-md border border-slate-200/90 dark:border-white/15 shadow-xs min-w-0">
                    <div className="flex items-center gap-1 sm:gap-1.5 accent-text text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap">
                      <PiggyBank className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      <span>Savings</span>
                    </div>
                    <div className={`mt-1 font-extrabold tracking-tight tabular-nums leading-tight break-words ${getStatTextClass(savingsText)} ${netSavings >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
                      {savingsText}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* 2. Quick Actions Shortcuts */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Actions
          </h2>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {/* Add Expense */}
          <button
            onClick={() => openAddModal('expense')}
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-red-400 dark:hover:border-red-500/50 hover:bg-red-50/50 dark:hover:bg-red-950/20 text-slate-800 dark:text-slate-200 transition-all group shadow-xs cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs shrink-0">
              <ArrowDownCircle className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="text-[11px] font-bold mt-2 text-center leading-tight whitespace-nowrap text-slate-800 dark:text-slate-200">
              Expense
            </span>
          </button>

          {/* Add Income */}
          <button
            onClick={() => openAddModal('income')}
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500/50 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 text-slate-800 dark:text-slate-200 transition-all group shadow-xs cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs shrink-0">
              <ArrowUpCircle className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="text-[11px] font-bold mt-2 text-center leading-tight whitespace-nowrap text-slate-800 dark:text-slate-200">
              Income
            </span>
          </button>

          {/* Transfer */}
          <button
            onClick={openTransferModal}
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500/50 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 text-slate-800 dark:text-slate-200 transition-all group shadow-xs cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs shrink-0">
              <ArrowRightLeft className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="text-[11px] font-bold mt-2 text-center leading-tight whitespace-nowrap text-slate-800 dark:text-slate-200">
              Transfer
            </span>
          </button>

          {/* Budgets */}
          <button
            onClick={() => setActiveTab('budgets')}
            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/50 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20 text-slate-800 dark:text-slate-200 transition-all group shadow-xs cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs shrink-0">
              <Target className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="text-[11px] font-bold mt-2 text-center leading-tight whitespace-nowrap text-slate-800 dark:text-slate-200">
              Budgets
            </span>
          </button>
        </div>
      </div>

      {/* 3. Expense Analytics Summary Cards */}
      <div className="grid grid-cols-2 gap-3">
        {/* Today & This Week */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center text-slate-500 dark:text-slate-400 text-[11px] sm:text-xs">
              <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Today&apos;s Spending</span>
              </span>
            </div>
            <div className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tabular-nums truncate">
              {formatMoney(todayExpense)}
            </div>
          </div>
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-1 whitespace-nowrap">
            <span>This Week:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums truncate">
              {formatMoney(thisWeekExpense)}
            </span>
          </div>
        </div>

        {/* This Month & Daily Average */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center text-slate-500 dark:text-slate-400 text-[11px] sm:text-xs">
              <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Monthly Spending</span>
              </span>
            </div>
            <div className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tabular-nums truncate">
              {formatMoney(thisMonthExpense)}
            </div>
          </div>
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-1 whitespace-nowrap">
            <span>Daily Avg:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums truncate">
              {formatMoney(averageDailySpending)}
            </span>
          </div>
        </div>
      </div>

      {/* 3b. Current Month Pie Graph (Expenses, Income & Savings) */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <PieChart className="w-4 h-4 accent-text shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 truncate">
              {cashflowCurrentMonth.monthShortYear} Breakdown
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
            Expenses · Income · Savings
          </span>
        </div>

        {monthlyPieData.hasData ? (
          <div className="flex items-center gap-3 sm:gap-4 pt-1">
            {/* Interactive Donut Pie SVG */}
            <div className="relative w-[116px] h-[116px] sm:w-[132px] sm:h-[132px] shrink-0">
              <svg
                viewBox="0 0 128 128"
                className="w-full h-full"
                role="img"
                aria-label={`${cashflowCurrentMonth.monthShortYear} Expenses, Income, and Savings pie chart`}
              >
                <circle
                  cx="64"
                  cy="64"
                  r={monthlyPieData.radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="22"
                  className="text-slate-100 dark:text-slate-800"
                />
                <g transform="rotate(-90 64 64)">
                  {monthlyPieData.segments.map((seg) => {
                    const isSelected = selectedPieKey === seg.key;
                    const isDimmed = selectedPieKey !== null && !isSelected;
                    return (
                      <circle
                        key={seg.key}
                        cx="64"
                        cy="64"
                        r={monthlyPieData.radius}
                        fill="none"
                        stroke={seg.strokeColor}
                        strokeWidth={isSelected ? 25 : 22}
                        strokeDasharray={`${seg.drawLength} ${seg.circumference - seg.drawLength}`}
                        strokeDashoffset={seg.offset}
                        onClick={() => setSelectedPieKey(isSelected ? null : seg.key)}
                        className={`cursor-pointer transition-all duration-200 ${
                          isDimmed ? 'opacity-40' : 'opacity-100'
                        }`}
                      />
                    );
                  })}
                </g>
              </svg>

              {/* Center Metric Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                {(() => {
                  const activeItem = selectedPieKey
                    ? monthlyPieData.items.find((i) => i.key === selectedPieKey)
                    : null;

                  if (activeItem) {
                    return (
                      <>
                        <span className={`text-[10px] font-bold uppercase tracking-tight ${activeItem.textClass}`}>
                          {activeItem.label}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
                          {activeItem.pct.toFixed(0)}%
                        </span>
                      </>
                    );
                  }

                  return (
                    <>
                      <span className="text-[9.5px] font-semibold uppercase tracking-tight text-slate-500 dark:text-slate-400">
                        {monthlyPieData.rawSavings >= 0 ? 'Saved' : 'Deficit'}
                      </span>
                      <span
                        className={`text-xs sm:text-sm font-black tabular-nums leading-tight mt-0.5 ${
                          monthlyPieData.rawSavings >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {monthlyPieData.rawSavings >= 0 ? `${monthlyPieData.savingsRate}%` : '0%'}
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Breakdown Legend & Amounts */}
            <div className="flex-1 min-w-0 space-y-1.5">
              {monthlyPieData.items.map((item) => {
                const isSelected = selectedPieKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedPieKey(isSelected ? null : item.key)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                        : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.dotClass}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {item.pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className={`text-xs font-extrabold tabular-nums mt-0.5 pl-4 ${item.textClass}`}>
                      {formatMoney(item.displayAmount)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="py-5 text-center text-[11px] text-slate-500 dark:text-slate-400">
            Add income or expenses in {cashflowCurrentMonth.monthShortYear} to see your monthly pie chart here.
          </div>
        )}
      </div>

      {/* 3c. Current Month Daily Income vs Expenses Graph */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 accent-text shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 truncate">
              {cashflowCurrentMonth.monthShortYear} Cashflow
            </h3>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                In
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Out
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="text-xs font-semibold accent-text hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <span>Reports</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Selected Day or Full Month Summary Metric Strip */}
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 text-[11px] tabular-nums">
          <span className="font-semibold text-slate-600 dark:text-slate-400">
            {selectedDayIndex !== null && cashflowCurrentMonth.days[selectedDayIndex]
              ? `${cashflowCurrentMonth.days[selectedDayIndex].dateLabel}${
                  cashflowCurrentMonth.days[selectedDayIndex].isToday ? ' (Today)' : ''
                }`
              : `${cashflowCurrentMonth.monthShortName} 1 – ${cashflowCurrentMonth.monthShortName} ${cashflowCurrentMonth.daysInMonth}`}
          </span>
          <div className="flex items-center gap-3">
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              +{formatMoney(
                selectedDayIndex !== null && cashflowCurrentMonth.days[selectedDayIndex]
                  ? cashflowCurrentMonth.days[selectedDayIndex].income
                  : cashflowCurrentMonth.totalMonthIncome
              )}
            </span>
            <span className="font-bold text-rose-600 dark:text-rose-400">
              -{formatMoney(
                selectedDayIndex !== null && cashflowCurrentMonth.days[selectedDayIndex]
                  ? cashflowCurrentMonth.days[selectedDayIndex].expense
                  : cashflowCurrentMonth.totalMonthExpense
              )}
            </span>
          </div>
        </div>

        {/* Mini Responsive SVG All-Days Month Bar Chart */}
        {cashflowCurrentMonth.hasData ? (
          <div className="pt-1">
            <div className="relative h-24 w-full">
              <svg
                viewBox={`0 0 ${cashflowCurrentMonth.daysInMonth * 12} 80`}
                preserveAspectRatio="none"
                className="w-full h-full overflow-visible"
                role="img"
                aria-label={`${cashflowCurrentMonth.monthShortYear} daily income and expense graph`}
              >
                {/* Horizontal Dashed Gridlines */}
                <line
                  x1="0"
                  y1="16"
                  x2={cashflowCurrentMonth.daysInMonth * 12}
                  y2="16"
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  className="text-slate-200 dark:text-slate-800"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1="44"
                  x2={cashflowCurrentMonth.daysInMonth * 12}
                  y2="44"
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  className="text-slate-200 dark:text-slate-800"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1="72"
                  x2={cashflowCurrentMonth.daysInMonth * 12}
                  y2="72"
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeWidth="1"
                />

                {cashflowCurrentMonth.days.map((day, idx) => {
                  const groupX = idx * 12;
                  const maxH = 64;
                  const incH = day.income > 0 ? Math.max(4, (day.income / cashflowCurrentMonth.maxVal) * maxH) : 2;
                  const expH = day.expense > 0 ? Math.max(4, (day.expense / cashflowCurrentMonth.maxVal) * maxH) : 2;
                  const isActive = selectedDayIndex === idx;

                  return (
                    <g
                      key={day.date}
                      className="cursor-pointer"
                      onClick={() => setSelectedDayIndex(isActive ? null : idx)}
                      onMouseEnter={() => setSelectedDayIndex(idx)}
                      onMouseLeave={() => setSelectedDayIndex(null)}
                    >
                      <rect x={groupX} y={0} width={12} height={80} fill="transparent" />

                      {(isActive || day.isToday) && (
                        <rect
                          x={groupX + 0.5}
                          y={2}
                          width={11}
                          height={72}
                          rx={3}
                          className={
                            isActive
                              ? 'fill-blue-500/15 dark:fill-blue-400/20'
                              : 'fill-slate-200/60 dark:fill-slate-800/60'
                          }
                        />
                      )}

                      {/* Income Bar */}
                      <rect
                        x={groupX + 1.5}
                        y={72 - incH}
                        width={4}
                        height={incH}
                        rx={1.5}
                        className={
                          day.income > 0
                            ? 'fill-emerald-500 dark:fill-emerald-400 transition-all'
                            : 'fill-slate-200 dark:fill-slate-800'
                        }
                      />

                      {/* Expense Bar */}
                      <rect
                        x={groupX + 6.5}
                        y={72 - expH}
                        width={4}
                        height={expH}
                        rx={1.5}
                        className={
                          day.expense > 0
                            ? 'fill-rose-500 dark:fill-rose-400 transition-all'
                            : 'fill-slate-200 dark:fill-slate-800'
                        }
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Day Milestone Labels Aligned with Columns */}
            <div className="relative h-4 mt-1 text-[10px] font-bold text-slate-500 dark:text-slate-400 tabular-nums select-none">
              {cashflowCurrentMonth.tickDays.map((dayNum) => {
                const isFirst = dayNum === 1;
                const isLast = dayNum === cashflowCurrentMonth.daysInMonth;
                const pct = ((dayNum - 0.5) / cashflowCurrentMonth.daysInMonth) * 100;
                const isSelected = selectedDayIndex === dayNum - 1;
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => setSelectedDayIndex(isSelected ? null : dayNum - 1)}
                    style={
                      isFirst
                        ? { left: '0%' }
                        : isLast
                          ? { right: '0%' }
                          : { left: `${pct}%`, transform: 'translateX(-50%)' }
                    }
                    className={`absolute top-0 py-0.5 rounded transition cursor-pointer ${
                      isSelected
                        ? 'accent-text'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="py-5 text-center text-[11px] text-slate-500 dark:text-slate-400">
            Add income or expenses in {cashflowCurrentMonth.monthShortYear} to see your daily graph here.
          </div>
        )}
      </div>

      {/* 4. Automatic Financial Insights & Warnings */}
      <div className="p-4 rounded-2xl accent-soft-bg border space-y-2.5 shadow-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 accent-text" />
          <h3 className="text-xs font-bold text-slate-950 dark:text-white uppercase tracking-wider">
            Smart Financial Insights
          </h3>
        </div>

        {/* Highest spending category insight */}
        {highestSpendingCategory ? (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
            <span className="text-slate-500 dark:text-slate-400 shrink-0">Top category:</span>
            <span className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: highestSpendingCategory.color }} />
              <span className="truncate">{highestSpendingCategory.name}</span>
              <span className="shrink-0 whitespace-nowrap">({formatMoney(highestSpendingCategory.amount)})</span>
            </span>
          </div>
        ) : null}

        {/* Budget warning insight */}
        {overallBudget && remainingBudget !== null && (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
            <span className="text-slate-500 dark:text-slate-400 shrink-0">Remaining budget:</span>
            <span className={`font-bold text-right whitespace-nowrap ${remainingBudget >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatMoney(remainingBudget)} ({budgetProgress}%)
            </span>
          </div>
        )}

        {/* Debts summary */}
        {(totalOwedToMe > 0 || totalIOwe > 0) && (
          <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-blue-200/60 dark:border-slate-800/80">
            <span className="text-slate-500 dark:text-slate-400 shrink-0">Loans &amp; Debts:</span>
            <button
              onClick={() => setSubScreen('debts')}
              className="text-blue-600 dark:text-blue-400 hover:underline font-semibold flex items-center gap-1 text-[11px] cursor-pointer whitespace-nowrap truncate"
            >
              <span>Owed: {formatMoney(totalOwedToMe)} / Debt: {formatMoney(totalIOwe)}</span>
              <ChevronRight className="w-3 h-3 shrink-0" />
            </button>
          </div>
        )}
      </div>

      {/* 5. Wallets & Accounts Strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Wallets & Accounts ({accounts.length})
          </h2>
          <button
            onClick={() => setSubScreen('accounts')}
            className="text-xs font-semibold accent-text hover:underline flex items-center gap-1 cursor-pointer"
          >
            Manage
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              onClick={() => setSubScreen('accounts')}
              className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition cursor-pointer flex flex-col justify-between shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs"
                  style={{ backgroundColor: acc.color }}
                >
                  <IconRenderer name={acc.icon} className="w-4 h-4" />
                </div>
                {acc.accountNumber && (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    {acc.accountNumber}
                  </span>
                )}
              </div>
              <div className="mt-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{acc.name}</div>
                <div className="text-sm font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">
                  {formatMoney(acc.balance)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Monthly Category Expense Breakdown Chart */}
      {sortedCategories.length > 0 && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
              <BarChart2 className="w-4 h-4 accent-text" />
              Category Breakdown (This Month)
            </h3>
            <button
              onClick={() => setActiveTab('reports')}
              className="text-xs font-semibold accent-text hover:underline flex items-center gap-1 cursor-pointer"
            >
              Full Reports
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Segmented color bar */}
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 flex overflow-hidden">
            {sortedCategories.slice(0, 6).map((cat) => (
              <div
                key={cat.id}
                style={{ width: `${Math.max(2, cat.percentage)}%`, backgroundColor: cat.color }}
                title={`${cat.name}: ${cat.percentage.toFixed(1)}%`}
                className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full hover:opacity-85"
              />
            ))}
          </div>

          {/* Category List */}
          <div className="space-y-2 pt-1">
            {sortedCategories.slice(0, 4).map((cat) => (
              <div key={cat.id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    <IconRenderer name={cat.icon} className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-slate-800 dark:text-slate-300 font-medium truncate">{cat.name}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-bold text-slate-900 dark:text-white">{formatMoney(cat.amount)}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-1.5">({cat.percentage.toFixed(0)}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. Recent Transactions List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Recent Transactions
          </h2>
          <button
            onClick={() => setActiveTab('transactions')}
            className="text-xs font-semibold accent-text hover:underline flex items-center gap-1 cursor-pointer"
          >
            View All ({transactions.length})
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2">
          {recentTransactions.length === 0 ? (
            <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-500 shadow-xs">
              <p className="text-xs">No transactions recorded yet.</p>
              <button
                onClick={() => openAddModal('expense')}
                className="mt-2 text-xs font-bold accent-text hover:underline cursor-pointer"
              >
                + Record your first expense
              </button>
            </div>
          ) : (
            recentTransactions.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              return (
                <div
                  key={tx.id}
                  onClick={() => setActiveTab('transactions')}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition cursor-pointer flex items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                      style={{
                        backgroundColor:
                          tx.type === 'transfer' ? '#2563eb' : cat?.color || '#64748b',
                      }}
                    >
                      <IconRenderer
                        name={tx.type === 'transfer' ? 'ArrowRightLeft' : cat?.icon || 'CircleDollarSign'}
                        className="w-5 h-5"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{tx.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 min-w-0">
                        <span className="whitespace-nowrap shrink-0 tabular-nums">{formatShortDate(tx.date)}</span>
                        <span className="shrink-0">•</span>
                        <span className="truncate">{cat?.name || tx.paymentMethod}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-extrabold tabular-nums whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tx.type === 'expense'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatMoney(tx.amount)}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 capitalize whitespace-nowrap">
                      {tx.paymentMethod}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
