import React, { useState } from 'react';
import { Eye, EyeOff, Bell } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { SUPPORTED_CURRENCIES } from '../../constants/defaultData';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  onOpenNotifications: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenNotifications }) => {
  const {
    settings,
    togglePrivacyHideBalance,
    notifications,
    updateSettings,
  } = useFinance();
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-40 w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white px-3.5 sm:px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] transition-colors">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo className="w-9 h-9 rounded-full shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[15px] font-extrabold tracking-tight text-slate-950 dark:text-white whitespace-nowrap leading-tight">
                AJ Money
              </h1>
              <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-500/60 px-1.5 py-[2px] rounded shrink-0 leading-none">
                PRO
              </span>
            </div>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium truncate leading-tight mt-0.5">
              Take Control of Your Money
            </p>
          </div>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Privacy Toggle */}
          <button
            onClick={togglePrivacyHideBalance}
            title={settings.privacyHideBalance ? 'Show balance' : 'Hide balance'}
            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white flex items-center justify-center transition-colors border border-slate-200 dark:border-slate-700/60 cursor-pointer shrink-0"
            aria-label="Toggle balance privacy"
          >
            {settings.privacyHideBalance ? (
              <EyeOff className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Currency Switcher */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowCurrencyDropdown(!showCurrencyDropdown)}
              title={`Currency: ${settings.currency} (${settings.currencySymbol})`}
              className="h-7 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors border border-slate-200 dark:border-slate-700/60 cursor-pointer whitespace-nowrap"
            >
              <span>{settings.currency}</span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 text-[10px]">
                ({settings.currencySymbol})
              </span>
            </button>

            {showCurrencyDropdown && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowCurrencyDropdown(false)}
                />
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700/60">
                    Select Currency
                  </div>
                  {SUPPORTED_CURRENCIES.map((curr) => (
                    <button
                      key={curr.code}
                      onClick={() => {
                        updateSettings({
                          currency: curr.code,
                          currencySymbol: curr.symbol,
                        });
                        setShowCurrencyDropdown(false);
                      }}
                      className={`w-full px-3 py-2 text-xs flex items-center justify-between text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors cursor-pointer ${
                        settings.currency === curr.code
                          ? 'accent-text accent-soft-bg font-bold'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="truncate">
                        <span className="font-semibold">{curr.code}</span>
                        <span className="text-slate-500 dark:text-slate-400 ml-1.5">({curr.name})</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                        {curr.symbol}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Notifications */}
          <button
            onClick={onOpenNotifications}
            title="Notifications"
            className="relative w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white flex items-center justify-center transition-colors border border-slate-200 dark:border-slate-700/60 cursor-pointer shrink-0"
            aria-label="Notifications"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900 animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
