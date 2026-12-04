import React, { useState } from 'react';
import {
  ArrowLeft,
  Plus,
  HandCoins,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Clock,
  AlertTriangle,
  X,
  History,
  Coins,
  Edit2,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Debt } from '../../types';

export const DebtsScreen: React.FC = () => {
  const {
    debts,
    accounts,
    settings,
    setSubScreen,
    addDebt,
    updateDebt,
    deleteDebt,
    recordDebtRepayment,
    deleteDebtRepayment,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<'all' | 'lent' | 'borrowed'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [debtType, setDebtType] = useState<'lent' | 'borrowed'>('lent');
  const [personName, setPersonName] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  // Repayment modal
  const [repayDebt, setRepayDebt] = useState<Debt | null>(null);
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [repaymentAccount, setRepaymentAccount] = useState(accounts[0]?.id || '');
  const [repaymentNote, setRepaymentNote] = useState('');

  // Expandable repayment history per debt
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Delete confirmation modal
  const [debtToDelete, setDebtToDelete] = useState<Debt | null>(null);

  const formatMoney = (amount: number) => {
    if (settings.privacyHideBalance) return '••••••';
    return `${settings.currencySymbol} ${amount.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Totals
  const totalLent = debts
    .filter((d) => d.type === 'lent' && d.status === 'active')
    .reduce(
      (sum, d) => sum + Math.max(0, d.principalAmount - d.repayments.reduce((r, p) => r + p.amount, 0)),
      0
    );

  const totalBorrowed = debts
    .filter((d) => d.type === 'borrowed' && d.status === 'active')
    .reduce(
      (sum, d) => sum + Math.max(0, d.principalAmount - d.repayments.reduce((r, p) => r + p.amount, 0)),
      0
    );

  const netDebtPosition = totalLent - totalBorrowed;

  const filteredDebts = debts.filter((d) => {
    if (activeTab === 'lent') return d.type === 'lent';
    if (activeTab === 'borrowed') return d.type === 'borrowed';
    return true;
  });

  const handleOpenAddModal = (debtToEdit?: Debt) => {
    if (debtToEdit) {
      setEditingDebt(debtToEdit);
      setDebtType(debtToEdit.type);
      setPersonName(debtToEdit.personName);
      setPrincipalAmount(debtToEdit.principalAmount.toString());
      setDate(debtToEdit.date);
      setDueDate(debtToEdit.dueDate);
      setNotes(debtToEdit.notes || '');
    } else {
      setEditingDebt(null);
      setDebtType(activeTab === 'borrowed' ? 'borrowed' : 'lent');
      setPersonName('');
      setPrincipalAmount('');
      setDate(new Date().toISOString().split('T')[0]);
      setDueDate(new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]);
      setNotes('');
    }
    setIsModalOpen(true);
  };

  const handleSaveDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(principalAmount);
    if (!personName.trim() || isNaN(amt) || amt <= 0) return;

    const resolvedDueDate =
      dueDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

    if (editingDebt) {
      updateDebt({
        ...editingDebt,
        type: debtType,
        personName: personName.trim(),
        principalAmount: amt,
        date,
        dueDate: resolvedDueDate,
        notes: notes.trim() || undefined,
      });
    } else {
      addDebt({
        type: debtType,
        personName: personName.trim(),
        principalAmount: amt,
        date,
        dueDate: resolvedDueDate,
        notes: notes.trim() || undefined,
      });
    }

    setIsModalOpen(false);
    setEditingDebt(null);
    setPersonName('');
    setPrincipalAmount('');
    setNotes('');
  };

  const handleConfirmDeleteDebt = () => {
    if (!debtToDelete) return;
    deleteDebt(debtToDelete.id);
    if (expandedHistoryId === debtToDelete.id) {
      setExpandedHistoryId(null);
    }
    setDebtToDelete(null);
  };

  const handleRecordRepayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(repaymentAmount);
    if (!repayDebt || isNaN(amt) || amt <= 0) return;

    recordDebtRepayment(repayDebt.id, amt, repaymentAccount, repaymentNote);
    setRepayDebt(null);
    setRepaymentAmount('');
    setRepaymentNote('');
  };

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-200">
      {/* Top back navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setSubScreen(null)}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Menu</span>
        </button>

        <button
          onClick={() => handleOpenAddModal()}
          className="h-8 px-3 rounded-xl accent-gradient text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Record Loan / Debt</span>
        </button>
      </div>

      {/* Header summaries */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 sm:p-3 rounded-2xl bg-slate-900 border border-slate-800 min-w-0">
          <div className="text-[9px] sm:text-[10px] uppercase font-bold text-emerald-400 flex items-center gap-0.5 sm:gap-1 whitespace-nowrap tracking-tight">
            <ArrowUpRight className="w-3 h-3 shrink-0" />
            <span className="truncate">Owed to Me</span>
          </div>
          <div className="text-xs sm:text-sm font-extrabold text-white mt-1 whitespace-nowrap truncate">
            {formatMoney(totalLent)}
          </div>
        </div>

        <div className="p-2.5 sm:p-3 rounded-2xl bg-slate-900 border border-slate-800 min-w-0">
          <div className="text-[9px] sm:text-[10px] uppercase font-bold text-red-400 flex items-center gap-0.5 sm:gap-1 whitespace-nowrap tracking-tight">
            <ArrowDownLeft className="w-3 h-3 shrink-0" />
            <span className="truncate">I Owe Others</span>
          </div>
          <div className="text-xs sm:text-sm font-extrabold text-white mt-1 whitespace-nowrap truncate">
            {formatMoney(totalBorrowed)}
          </div>
        </div>

        <div className="p-2.5 sm:p-3 rounded-2xl bg-slate-900 border border-slate-800 min-w-0">
          <div className="text-[9px] sm:text-[10px] uppercase font-bold text-blue-400 flex items-center gap-0.5 sm:gap-1 whitespace-nowrap tracking-tight">
            <span className="truncate">Net Balance</span>
          </div>
          <div
            className={`text-xs sm:text-sm font-extrabold mt-1 whitespace-nowrap truncate ${
              netDebtPosition >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatMoney(netDebtPosition)}
          </div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="grid grid-cols-3 p-1 bg-slate-900 border border-slate-800 rounded-2xl text-[11px] sm:text-xs font-bold">
        <button
          onClick={() => setActiveTab('all')}
          className={`py-1.5 px-1 rounded-xl transition cursor-pointer whitespace-nowrap ${
            activeTab === 'all' ? 'accent-bg' : 'text-slate-400 hover:text-white'
          }`}
        >
          All Records
        </button>
        <button
          onClick={() => setActiveTab('lent')}
          className={`py-1.5 px-1 rounded-xl transition cursor-pointer whitespace-nowrap ${
            activeTab === 'lent' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Money Lent
        </button>
        <button
          onClick={() => setActiveTab('borrowed')}
          className={`py-1.5 px-1 rounded-xl transition cursor-pointer whitespace-nowrap ${
            activeTab === 'borrowed' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Money Borrowed
        </button>
      </div>

      {/* Debts List */}
      <div className="space-y-3">
        {filteredDebts.length === 0 ? (
          <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-500">
            <HandCoins className="w-8 h-8 mx-auto text-slate-600 mb-2 stroke-[1.5]" />
            <p className="text-xs">No debt or loan records found.</p>
          </div>
        ) : (
          filteredDebts.map((item) => {
            const totalRepaid = item.repayments.reduce((sum, r) => sum + r.amount, 0);
            const remaining = Math.max(0, item.principalAmount - totalRepaid);
            const isSettled = item.status === 'settled' || remaining === 0;
            const isOverdue = !isSettled && item.dueDate < todayStr;
            const isHistoryOpen = expandedHistoryId === item.id;

            return (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 ${
                        item.type === 'lent' ? 'bg-emerald-600' : 'bg-red-600'
                      }`}
                    >
                      {item.type === 'lent' ? (
                        <ArrowUpRight className="w-5 h-5" />
                      ) : (
                        <ArrowDownLeft className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xs font-bold text-white truncate">{item.personName}</h3>
                        {isSettled ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Settled
                          </span>
                        ) : isOverdue ? (
                          <span className="px-2 py-0.5 rounded-full bg-red-950 text-red-400 border border-red-800 text-[10px] font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Overdue
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-blue-950 text-blue-400 border border-blue-800 text-[10px] font-bold flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Active
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5 whitespace-nowrap truncate">
                        <span className="font-semibold text-slate-300">
                          {item.type === 'lent' ? 'Owed to me' : 'I owe'}
                        </span>
                        <span>•</span>
                        <span>Due: {item.dueDate}</span>
                      </div>
                    </div>
                  </div>

                  {/* Edit & Delete actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenAddModal(item)}
                      className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                      title="Edit loan / debt"
                      aria-label={`Edit ${item.personName}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebtToDelete(item)}
                      className="w-8 h-8 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 flex items-center justify-center transition cursor-pointer"
                      title="Delete loan / debt"
                      aria-label={`Delete ${item.personName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Amount details */}
                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-800/80">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500">Principal</span>
                    <div className="font-bold text-white mt-0.5">
                      {formatMoney(item.principalAmount)}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500">Repaid</span>
                    <div className="font-bold text-emerald-400 mt-0.5">
                      {formatMoney(totalRepaid)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-500">Remaining</span>
                    <div className={`font-extrabold mt-0.5 ${isSettled ? 'text-emerald-400' : 'text-red-400'}`}>
                      {formatMoney(remaining)}
                    </div>
                  </div>
                </div>

                {item.notes && (
                  <p className="text-[11px] text-slate-400 italic bg-slate-950/40 p-2 rounded-xl">
                    "{item.notes}"
                  </p>
                )}

                {/* Repayment Log Toggle and Action */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setExpandedHistoryId(isHistoryOpen ? null : item.id)}
                    className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>
                      {item.repayments.length} repayment record{item.repayments.length === 1 ? '' : 's'}
                    </span>
                  </button>

                  {!isSettled && (
                    <button
                      type="button"
                      onClick={() => {
                        setRepayDebt(item);
                        setRepaymentAmount(remaining.toString());
                        setRepaymentAccount(accounts[0]?.id || '');
                        setRepaymentNote('');
                      }}
                      className="h-8 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>Record Payment</span>
                    </button>
                  )}
                </div>

                {/* Expandable Repayment History */}
                {isHistoryOpen && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    {item.repayments.length === 0 ? (
                      <p className="text-[11px] text-slate-500 py-1">No repayments recorded yet.</p>
                    ) : (
                      item.repayments.map((rep) => (
                        <div
                          key={rep.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-950/60 border border-slate-800/60 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-emerald-400">
                              {formatMoney(rep.amount)}
                            </span>
                            <span className="text-slate-400 ml-2">{rep.date}</span>
                            {rep.note && (
                              <span className="text-slate-500 ml-2 truncate">• {rep.note}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteDebtRepayment(item.id, rep.id)}
                            className="w-6 h-6 rounded-md bg-red-950/40 hover:bg-red-900/60 text-red-400 flex items-center justify-center shrink-0 transition cursor-pointer"
                            title="Delete repayment entry"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ===================== ADD / EDIT DEBT MODAL ===================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingDebt ? 'Edit Loan or Debt' : 'Record Loan or Debt'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingDebt(null);
                }}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDebt} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setDebtType('lent')}
                  className={`py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                    debtType === 'lent'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  I Lent Money
                </button>
                <button
                  type="button"
                  onClick={() => setDebtType('borrowed')}
                  className={`py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                    debtType === 'borrowed'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  I Borrowed
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Person's Name *
                </label>
                <input
                  type="text"
                  required
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="e.g. Tariq Khan, Ali Raza"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Principal Amount ({settings.currency}) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={principalAmount}
                  onChange={(e) => setPrincipalAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Emergency support, laptop installment"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingDebt(null);
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl accent-gradient text-white font-bold cursor-pointer"
                >
                  {editingDebt ? 'Update Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== DELETE CONFIRMATION MODAL ===================== */}
      {debtToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-red-950/60 text-red-400 flex items-center justify-center">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-white">Delete Loan / Debt Record?</h3>
              </div>
              <button
                type="button"
                onClick={() => setDebtToDelete(null)}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed">
                Are you sure you want to delete the {debtToDelete.type === 'lent' ? 'lent' : 'borrowed'} record with{' '}
                <strong className="text-white">{debtToDelete.personName}</strong> for{' '}
                <strong className="text-white">{formatMoney(debtToDelete.principalAmount)}</strong>?
              </p>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setDebtToDelete(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteDebt}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer transition"
                >
                  Delete Record
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== RECORD REPAYMENT MODAL ===================== */}
      {repayDebt && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Record Repayment</h3>
                <span className="text-[10px] text-slate-400">
                  {repayDebt.personName} ({repayDebt.type === 'lent' ? 'Received from' : 'Paid to'})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRepayDebt(null)}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordRepayment} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Repayment Amount ({settings.currency}) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={repaymentAmount}
                  onChange={(e) => setRepaymentAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold text-lg text-center"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  {repayDebt.type === 'lent' ? 'Deposit Into Wallet' : 'Pay From Wallet'}
                </label>
                <select
                  value={repaymentAccount}
                  onChange={(e) => setRepaymentAccount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({settings.currencySymbol} {acc.balance.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Repayment Note
                </label>
                <input
                  type="text"
                  value={repaymentNote}
                  onChange={(e) => setRepaymentNote(e.target.value)}
                  placeholder="e.g. Bank transfer, installment 1"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setRepayDebt(null)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
