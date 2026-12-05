import React, { useState, useEffect, useCallback } from 'react';
import {
  Fingerprint,
  ScanFace,
  LockKeyhole,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Delete,
  AlertCircle,
  Wallet,
  Target,
  ShieldCheck,
  Cloud,
  CloudDownload,
  Loader2,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useCloudSync } from '../../context/CloudSyncContext';
import { BrandLogo } from './BrandLogo';
import { FaceScanModal } from './FaceScanModal';
import { FaceRecognitionService } from '../../services/faceRecognitionService';

type SetupStep = 'welcome' | 'pin_create' | 'pin_confirm';

export const WelcomeSetupScreen: React.FC = () => {
  const {
    settings,
    biometricAvailability,
    isBiometricAuthenticating,
    biometricError,
    enrollBiometric,
    confirmCameraFaceEnrollment,
    disableBiometric,
    clearBiometricError,
    completeOnboarding,
  } = useFinance();

  const {
    user: cloudUser,
    isSigningIn,
    pendingRestoreData,
    cloudError,
    signInWithGoogle,
    restoreFromCloud,
  } = useCloudSync();

  const [cloudRestoreNotice, setCloudRestoreNotice] = useState('');
  const [isRestoringCloud, setIsRestoringCloud] = useState(false);

  const [step, setStep] = useState<SetupStep>('welcome');
  const [pinDraft, setPinDraft] = useState('');
  const [confirmDraft, setConfirmDraft] = useState('');
  const [pinError, setPinError] = useState('');
  const [savedPin, setSavedPin] = useState<string | null>(() =>
    settings.isPinEnabled && settings.pinHash ? settings.pinHash : null
  );
  const [biometricMode, setBiometricMode] = useState<'face' | 'fingerprint'>(() =>
    settings.biometricType === 'fingerprint' ? 'fingerprint' : 'face'
  );
  const [biometricStatusMsg, setBiometricStatusMsg] = useState('');
  const [isFaceScannerOpen, setIsFaceScannerOpen] = useState(false);

  const isFaceSelected = biometricMode === 'face';
  const BiometricIcon = isFaceSelected ? ScanFace : Fingerprint;

  const isBiometricConfigured = settings.isBiometricEnabled;
  const isPinConfigured = Boolean(savedPin);
  const hasAnySecurity = isBiometricConfigured || isPinConfigured;

  const handleWebAuthnEnroll = async () => {
    clearBiometricError();
    setBiometricStatusMsg('');
    const result = await enrollBiometric(biometricMode);
    if (result.success) {
      setBiometricStatusMsg(
        isFaceSelected
          ? 'Face ID is now active on this device.'
          : 'Fingerprint login is now active on this device.'
      );
    } else if (result.cancelled) {
      setBiometricStatusMsg('Biometric prompt was cancelled. Try again or set a 4-digit PIN.');
    }
  };

  const handleEnrollBiometric = async () => {
    clearBiometricError();
    setBiometricStatusMsg('');
    if (isFaceSelected && FaceRecognitionService.isCameraSupported()) {
      setIsFaceScannerOpen(true);
      return;
    }
    await handleWebAuthnEnroll();
  };

  const handleResetPinDraft = () => {
    setPinDraft('');
    setConfirmDraft('');
    setPinError('');
    setStep('pin_create');
  };

  const handlePinDigit = useCallback(
    (digit: string) => {
      setPinError('');
      if (step === 'pin_create') {
        if (pinDraft.length < 4) {
          const next = pinDraft + digit;
          setPinDraft(next);
          if (next.length === 4) {
            setTimeout(() => {
              setStep('pin_confirm');
            }, 140);
          }
        }
      } else if (step === 'pin_confirm') {
        if (confirmDraft.length < 4) {
          const next = confirmDraft + digit;
          setConfirmDraft(next);
          if (next.length === 4) {
            setTimeout(() => {
              if (next === pinDraft) {
                setSavedPin(next);
                setStep('welcome');
              } else {
                setPinError('PINs do not match. Please enter your 4-digit PIN again.');
                setConfirmDraft('');
              }
            }, 140);
          }
        }
      }
    },
    [step, pinDraft, confirmDraft]
  );

  const handlePinDelete = useCallback(() => {
    setPinError('');
    if (step === 'pin_create') {
      setPinDraft((prev) => prev.slice(0, -1));
    } else if (step === 'pin_confirm') {
      setConfirmDraft((prev) => prev.slice(0, -1));
    }
  }, [step]);

  // Allow physical keyboard input during PIN setup
  useEffect(() => {
    if (step !== 'pin_create' && step !== 'pin_confirm') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handlePinDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handlePinDelete();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setStep('welcome');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, handlePinDigit, handlePinDelete]);

  const handleFinishSetup = () => {
    if (savedPin) {
      completeOnboarding({ enablePin: true, pinHash: savedPin });
    } else if (isBiometricConfigured) {
      completeOnboarding();
    } else {
      completeOnboarding({ skipSecurity: true });
    }
  };

  const handleSkip = () => {
    completeOnboarding({ skipSecurity: true });
  };

  const activePinValue = step === 'pin_create' ? pinDraft : confirmDraft;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-6 lg:p-10 antialiased">
      <div className="w-full max-w-md lg:max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left / Top Brand Welcome Column */}
        <section className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 border border-blue-900/50 p-6 sm:p-8 flex flex-col justify-between shadow-xl text-white">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <BrandLogo className="w-12 h-12 rounded-full" />
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-always-white">
                  AJ MoneyPro
                </h2>
                <p className="text-xs text-blue-300">
                  Personal Finance &amp; Expense Manager
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-always-white leading-tight [text-wrap:balance]">
                Welcome to AJ MoneyPro
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">
                Take control of your money with an offline-first ledger stored privately on this device.
              </p>
            </div>

            <p className="text-xs text-blue-300 font-medium">
              Offline-First Vault · Local Device Security · PKR Ready
            </p>
          </div>

          {/* Concise device privacy highlights */}
          <div className="mt-8 pt-6 border-t border-white/10 space-y-3.5 text-xs text-slate-200">
            <div className="flex items-start gap-3">
              <Wallet className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-always-white block">Multi-Wallet Accounts</span>
                <span className="text-slate-300">
                  Track Cash, Bank, JazzCash, Easypaisa &amp; Savings in one place.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Target className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-always-white block">Budgets, Debts &amp; Recurring Bills</span>
                <span className="text-slate-300">
                  Stay ahead of monthly spending limits and repayments automatically.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-always-white block">Private Device-Only Access</span>
                <span className="text-slate-300">
                  Your financial ledger stays strictly on your device—no cloud sign-in required.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right / Interactive Security Setup Column */}
        <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between shadow-sm">
          {step === 'welcome' ? (
            <>
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Step 1 · Cloud Restore &amp; Device Security
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Set Up AJ MoneyPro on This Device
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Sign in with Google to restore an existing cloud backup, or configure local PIN &amp; Biometric lock below.
                  </p>
                </div>

                {/* Optional Google Account Sign-In & Cloud Backup Restore */}
                <div className="p-4 rounded-2xl border bg-blue-50/60 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800/60 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0 shadow-xs">
                        {cloudUser?.photoURL ? (
                          <img
                            src={cloudUser.photoURL}
                            alt={cloudUser.displayName || 'Google User'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover rounded-xl"
                          />
                        ) : (
                          <Cloud className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {cloudUser ? `Signed in as ${cloudUser.displayName || cloudUser.email}` : 'Google Cloud Backup & Sync'}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {pendingRestoreData
                            ? `Cloud backup found: ${pendingRestoreData.accounts.length} wallets & ${pendingRestoreData.transactions.length} transactions.`
                            : cloudUser
                              ? 'Your account is connected for automatic multi-device sync.'
                              : 'Moving from another phone? Sign in with Google to restore your backed-up data.'}
                        </p>
                      </div>
                    </div>
                    {cloudUser && !pendingRestoreData && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                    )}
                  </div>

                  {(cloudRestoreNotice || cloudError) && (
                    <div
                      className={`p-2.5 rounded-xl text-xs font-medium flex items-start gap-2 ${
                        cloudError
                          ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      }`}
                    >
                      <span>{cloudError || cloudRestoreNotice}</span>
                    </div>
                  )}

                  {!cloudUser ? (
                    <button
                      type="button"
                      disabled={isSigningIn}
                      onClick={async () => {
                        setCloudRestoreNotice('');
                        const res = await signInWithGoogle();
                        if (res.success && !res.restoredPrompt) {
                          setCloudRestoreNotice('Connected to Google Cloud Backup!');
                        }
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs disabled:opacity-60"
                    >
                      {isSigningIn ? (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                        </svg>
                      )}
                      <span>{isSigningIn ? 'Connecting Google Account...' : 'Sign in with Google'}</span>
                    </button>
                  ) : pendingRestoreData ? (
                    <button
                      type="button"
                      disabled={isRestoringCloud}
                      onClick={async () => {
                        setIsRestoringCloud(true);
                        const ok = await restoreFromCloud(pendingRestoreData);
                        setIsRestoringCloud(false);
                        if (ok) {
                          setCloudRestoreNotice('Cloud backup restored! Continue below to open your dashboard.');
                        }
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm disabled:opacity-60"
                    >
                      {isRestoringCloud ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CloudDownload className="w-4 h-4" />
                      )}
                      <span>{isRestoringCloud ? 'Restoring...' : 'Restore My Cloud Backup'}</span>
                    </button>
                  ) : null}
                </div>

                {/* Option 1: Face Unlock / Fingerprint Biometric Login */}
                <div
                  className={`p-4 rounded-2xl border transition-colors ${
                    isBiometricConfigured
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/70'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          isBiometricConfigured
                            ? 'bg-emerald-600 text-white'
                            : 'bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        <BiometricIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {isFaceSelected ? 'Face Unlock / Face ID' : 'Fingerprint / Touch ID'}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {biometricAvailability?.hasPlatformAuthenticator
                            ? `Hardware biometric sensor ready. Unlock hands-free with ${isFaceSelected ? 'Face Unlock' : 'Fingerprint'} via WebAuthn.`
                            : biometricAvailability?.isSupported
                              ? `Uses your device ${isFaceSelected ? 'Face Unlock / Face ID' : 'Fingerprint'} platform authenticator.`
                              : biometricAvailability?.reason ||
                                'Requires a secure HTTPS browser with platform biometrics.'}
                        </p>
                      </div>
                    </div>

                    {isBiometricConfigured && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                    )}
                  </div>

                  {/* Modality Chooser: Face Unlock vs Fingerprint */}
                  {!isBiometricConfigured && (
                    <div className="mt-3 grid grid-cols-2 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-300/70 dark:border-slate-800 gap-1">
                      <button
                        type="button"
                        onClick={() => setBiometricMode('face')}
                        className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          isFaceSelected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <ScanFace className="w-3.5 h-3.5" />
                        <span>Face Unlock</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBiometricMode('fingerprint')}
                        className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          !isFaceSelected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Fingerprint className="w-3.5 h-3.5" />
                        <span>Fingerprint</span>
                      </button>
                    </div>
                  )}

                  {(biometricError || biometricStatusMsg) && (
                    <div
                      className={`mt-3 p-2.5 rounded-xl text-xs font-medium flex items-start gap-2 ${
                        biometricError
                          ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      }`}
                    >
                      {biometricError ? (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{biometricError || biometricStatusMsg}</span>
                    </div>
                  )}

                  <div className="mt-3.5 flex items-center gap-2">
                    {!isBiometricConfigured ? (
                      <button
                        type="button"
                        onClick={handleEnrollBiometric}
                        disabled={isBiometricAuthenticating}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        <BiometricIcon className="w-4 h-4" />
                        <span>
                          {isBiometricAuthenticating
                            ? 'Waiting for Sensor...'
                            : isFaceSelected
                              ? 'Set Up Face Unlock'
                              : 'Set Up Fingerprint'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          disableBiometric();
                          setBiometricStatusMsg('');
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Remove {isFaceSelected ? 'Face Unlock' : 'Biometrics'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Option 2: 4-Digit Security PIN */}
                <div
                  className={`p-4 rounded-2xl border transition-colors ${
                    isPinConfigured
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/70'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          isPinConfigured
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        <LockKeyhole className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          4-Digit Security PIN
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {isPinConfigured
                            ? '4-digit local PIN is ready and works on every device and browser.'
                            : 'Fast, reliable numeric PIN lock that works everywhere—ideal alone or as biometric backup.'}
                        </p>
                      </div>
                    </div>

                    {isPinConfigured && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                    )}
                  </div>

                  <div className="mt-3.5 flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleResetPinDraft}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
                        isPinConfigured
                          ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      <LockKeyhole className="w-4 h-4" />
                      <span>{isPinConfigured ? 'Change 4-Digit PIN' : 'Set Up 4-Digit PIN'}</span>
                    </button>

                    {isPinConfigured && (
                      <button
                        type="button"
                        onClick={() => setSavedPin(null)}
                        className="min-h-[44px] px-4 py-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Remove PIN
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Thumb-Zone Actions */}
              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSkip}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition cursor-pointer text-center whitespace-nowrap"
                >
                  Skip for now
                </button>

                <button
                  type="button"
                  onClick={hasAnySecurity ? handleFinishSetup : handleResetPinDraft}
                  className="min-h-[48px] px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 transition cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {hasAnySecurity ? 'Continue to AJ MoneyPro' : 'Create 4-Digit PIN'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            /* Tactile 4-Digit PIN Creation & Confirmation Step */
            <div className="flex flex-col justify-between h-full space-y-5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    if (step === 'pin_confirm') {
                      setConfirmDraft('');
                      setPinError('');
                      setStep('pin_create');
                    } else {
                      setStep('welcome');
                    }
                  }}
                  className="min-h-[44px] px-3 py-2 -ml-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{step === 'pin_confirm' ? 'Re-enter PIN' : 'Back'}</span>
                </button>

                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {step === 'pin_create' ? 'Step 1 of 2' : 'Step 2 of 2'}
                </span>
              </div>

              <div className="text-center space-y-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {step === 'pin_create' ? 'Create 4-Digit PIN' : 'Confirm Your PIN'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {step === 'pin_create'
                    ? 'Choose a 4-digit passcode to lock AJ MoneyPro on this device.'
                    : 'Enter the same 4 digits again to verify.'}
                </p>

                {/* PIN Dots */}
                <div className="flex items-center justify-center gap-4 pt-4 pb-1">
                  {[0, 1, 2, 3].map((idx) => {
                    const isFilled = activePinValue.length > idx;
                    return (
                      <div
                        key={idx}
                        className={`w-4 h-4 rounded-full transition-all duration-150 ${
                          isFilled
                            ? 'bg-blue-600 dark:bg-blue-500 scale-110 shadow-sm shadow-blue-500/40'
                            : 'bg-slate-200 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700'
                        } ${pinError ? 'border-rose-500 bg-rose-500/30' : ''}`}
                      />
                    );
                  })}
                </div>

                {pinError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 pt-1">
                    {pinError}
                  </p>
                )}
              </div>

              {/* Numeric Keypad (48px+ tactile touch buttons) */}
              <div className="w-full max-w-xs mx-auto grid grid-cols-3 gap-2.5 pt-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handlePinDigit(digit.toString())}
                    className="h-13 rounded-2xl bg-slate-100 dark:bg-slate-950/70 hover:bg-slate-200 dark:hover:bg-slate-800 active:scale-95 text-slate-900 dark:text-white text-xl font-bold border border-slate-200 dark:border-slate-800 transition flex items-center justify-center cursor-pointer tabular-nums"
                  >
                    {digit}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setStep('welcome')}
                  className="h-13 rounded-2xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-semibold border border-slate-200 dark:border-slate-800 transition flex items-center justify-center cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => handlePinDigit('0')}
                  className="h-13 rounded-2xl bg-slate-100 dark:bg-slate-950/70 hover:bg-slate-200 dark:hover:bg-slate-800 active:scale-95 text-slate-900 dark:text-white text-xl font-bold border border-slate-200 dark:border-slate-800 transition flex items-center justify-center cursor-pointer tabular-nums"
                >
                  0
                </button>

                <button
                  type="button"
                  onClick={handlePinDelete}
                  aria-label="Delete digit"
                  className="h-13 rounded-2xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 transition flex items-center justify-center cursor-pointer"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <FaceScanModal
        isOpen={isFaceScannerOpen}
        mode="enroll"
        onClose={() => setIsFaceScannerOpen(false)}
        onSuccess={() => {
          confirmCameraFaceEnrollment();
          setIsFaceScannerOpen(false);
          setBiometricStatusMsg('Face Unlock is now active on this device.');
        }}
        onFallbackWebAuthn={handleWebAuthnEnroll}
      />
    </div>
  );
};
