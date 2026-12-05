import React, { useState } from 'react';
import { CloudDownload, CloudUpload, CheckCircle2, X, ShieldCheck, Loader2 } from 'lucide-react';
import { useCloudSync } from '../../context/CloudSyncContext';

export const CloudRestorePromptModal: React.FC = () => {
  const {
    user,
    pendingRestoreData,
    restoreFromCloud,
    overwriteCloudWithLocal,
    dismissRestorePrompt,
  } = useCloudSync();

  const [isProcessing, setIsProcessing] = useState<'restore' | 'overwrite' | null>(null);

  if (!pendingRestoreData || !user) return null;

  const updatedDate = pendingRestoreData.lastUpdatedMs
    ? new Date(pendingRestoreData.lastUpdatedMs).toLocaleString()
    : 'Recently';

  const handleRestore = async () => {
    setIsProcessing('restore');
    try {
      await restoreFromCloud(pendingRestoreData);
    } finally {
      setIsProcessing(null);
    }
  };

  const handleOverwrite = async () => {
    setIsProcessing('overwrite');
    try {
      await overwriteCloudWithLocal();
    } finally {
      setIsProcessing(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <CloudDownload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Cloud Backup Found
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissRestorePrompt}
            disabled={isProcessing !== null}
            className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            An existing AJ MoneyPro cloud backup is saved to your Google account. Restore it to sync this device immediately.
          </p>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">Last Backed Up</span>
              <span className="font-semibold text-slate-900 dark:text-white">{updatedDate}</span>
            </div>
            {pendingRestoreData.profile?.lastDeviceName && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">Source Device</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {pendingRestoreData.profile.lastDeviceName}
                </span>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-800 text-center">
              <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="block text-sm font-extrabold text-blue-600 dark:text-blue-400">
                  {pendingRestoreData.accounts.length}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Wallets</span>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="block text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                  {pendingRestoreData.transactions.length}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Transactions</span>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="block text-sm font-extrabold text-purple-600 dark:text-purple-400">
                  {pendingRestoreData.debts.length + pendingRestoreData.savingsGoals.length}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Goals & Debts</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 rounded-xl p-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Your PIN or Face Unlock on this device will remain untouched.</span>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleRestore}
              disabled={isProcessing !== null}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer disabled:opacity-60 transition"
            >
              {isProcessing === 'restore' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>
                {isProcessing === 'restore'
                  ? 'Restoring Cloud Data...'
                  : 'Restore Cloud Backup to This Device'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOverwrite}
              disabled={isProcessing !== null}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition"
            >
              {isProcessing === 'overwrite' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              <span>Keep This Device&apos;s Data &amp; Update Cloud Instead</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
