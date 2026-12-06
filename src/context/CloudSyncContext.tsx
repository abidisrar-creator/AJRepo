import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  getFirestoreUpgradeUrl,
  isFirestoreUnavailableError,
  isQuotaExceededError,
} from '../firebase';
import {
  CloudBackupData,
  CloudBackupService,
  CloudProfileDoc,
  CloudSnapshotSummary,
  extractTimestampMs,
  getLastLocalSyncMs,
  LocalFinancialPayload,
  setLastLocalSyncMs,
} from '../services/cloudBackupService';
import { StorageService } from '../services/storage';
import { useFinance } from './FinanceContext';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface CloudSyncContextType {
  authReady: boolean;
  user: User | null;
  cloudProfile: CloudProfileDoc | null;
  snapshots: CloudSnapshotSummary[];
  autoSyncEnabled: boolean;
  syncStatus: SyncStatus;
  lastSyncedAtMs: number;
  cloudError: string | null;
  quotaUpgradeUrl: string | null;
  isSigningIn: boolean;
  pendingRestoreData: CloudBackupData | null;
  signInWithGoogle: () => Promise<{ success: boolean; restoredPrompt?: boolean; error?: string }>;
  signOutGoogle: () => Promise<void>;
  backupNow: () => Promise<boolean>;
  restoreFromCloud: (overrideData?: CloudBackupData) => Promise<boolean>;
  overwriteCloudWithLocal: () => Promise<boolean>;
  dismissRestorePrompt: () => void;
  setAutoSyncEnabled: (enabled: boolean) => Promise<void>;
  clearCloudError: () => void;
}

const CloudSyncContext = createContext<CloudSyncContextType | undefined>(undefined);

export const CloudSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    debts,
    recurring,
    settings,
    refreshData,
  } = useFinance();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudProfileDoc | null>(null);
  const [snapshots, setSnapshots] = useState<CloudSnapshotSummary[]>([]);
  const [autoSyncEnabled, setAutoSyncEnabledState] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAtMs, setLastSyncedAtMs] = useState<number>(() => getLastLocalSyncMs());
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [quotaUpgradeUrl, setQuotaUpgradeUrl] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [pendingRestoreData, setPendingRestoreData] = useState<CloudBackupData | null>(null);

  const hashesRef = useRef<Map<string, string>>(new Map());
  const suppressNextPushRef = useRef<boolean>(false);
  const lastSyncedMsRef = useRef<number>(getLastLocalSyncMs());
  const isHydratingRef = useRef<boolean>(false);

  const currentPayloadRef = useRef<LocalFinancialPayload>({
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    debts,
    recurring,
    settings,
  });

  currentPayloadRef.current = {
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    debts,
    recurring,
    settings,
  };

  const applyCloudDataLocally = useCallback(
    (cloudData: CloudBackupData) => {
      suppressNextPushRef.current = true;
      StorageService.applyCloudBackup({
        accounts: cloudData.accounts,
        categories: cloudData.categories,
        transactions: cloudData.transactions,
        budgets: cloudData.budgets,
        savingsGoals: cloudData.savingsGoals,
        debts: cloudData.debts,
        recurring: cloudData.recurring,
        settings: cloudData.settings,
      });

      const refreshedPayload: LocalFinancialPayload = {
        accounts: StorageService.getAccounts(),
        categories: StorageService.getCategories(),
        transactions: StorageService.getTransactions(),
        budgets: StorageService.getBudgets(),
        savingsGoals: StorageService.getSavingsGoals(),
        debts: StorageService.getDebts(),
        recurring: StorageService.getRecurring(),
        settings: StorageService.getSettings(),
      };

      hashesRef.current = CloudBackupService.buildHashMap(refreshedPayload);
      const syncMs = Math.max(Date.now(), cloudData.lastUpdatedMs || 0);
      lastSyncedMsRef.current = syncMs;
      setLastLocalSyncMs(syncMs);
      setLastSyncedAtMs(syncMs);
      setCloudProfile(cloudData.profile);
      setSnapshots(cloudData.snapshots);
      refreshData();
    },
    [refreshData]
  );

  const formatCloudError = useCallback((error: unknown): string => {
    if (isQuotaExceededError(error)) {
      setQuotaUpgradeUrl(getFirestoreUpgradeUrl());
      return 'Daily free cloud database quota exceeded. Quota resets tomorrow at midnight Pacific, or upgrade your Firebase plan.';
    }
    if (isFirestoreUnavailableError(error)) {
      return 'Cloud sync paused while offline. Local changes are safely stored on this device.';
    }
    const raw = error instanceof Error ? error.message : String(error);
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed?.error) return parsed.error;
    } catch {
      // plain string
    }
    return raw || 'Cloud sync failed. Please check your connection.';
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setCloudProfile(null);
        setSnapshots([]);
        setPendingRestoreData(null);
        setSyncStatus('idle');
        hashesRef.current = new Map();
        return;
      }

      if (isHydratingRef.current) return;
      isHydratingRef.current = true;
      setSyncStatus('syncing');
      setCloudError(null);

      try {
        const cloudData = await CloudBackupService.fetchCloudBackup(firebaseUser.uid);
        setCloudProfile(cloudData.profile);
        setSnapshots(cloudData.snapshots);

        if (cloudData.profile) {
          setAutoSyncEnabledState(cloudData.profile.autoSyncEnabled);
        }

        const localSyncMs = getLastLocalSyncMs();
        const cloudUpdatedMs = cloudData.lastUpdatedMs;
        const thisDeviceId = CloudBackupService.getDeviceId();

        if (cloudData.hasCloudData && localSyncMs === 0) {
          // New device or freshly cleared storage with existing cloud backup -> ask user to restore
          setPendingRestoreData(cloudData);
          setSyncStatus('idle');
        } else if (
          cloudData.hasCloudData &&
          cloudData.profile?.lastDeviceId !== thisDeviceId &&
          cloudUpdatedMs > localSyncMs + 2000
        ) {
          // Another device synced newer changes -> pull automatically
          applyCloudDataLocally(cloudData);
          setSyncStatus('synced');
        } else if (!cloudData.hasCloudData) {
          // First-time cloud user -> initialize baseline backup cleanly
          const res = await CloudBackupService.backupAllToCloud(
            firebaseUser,
            currentPayloadRef.current,
            { createSnapshotEntry: true, autoSyncEnabled: true, pruneMissingDocs: false }
          );
          hashesRef.current = CloudBackupService.buildHashMap(currentPayloadRef.current);
          lastSyncedMsRef.current = res.syncedAtMs;
          setLastSyncedAtMs(res.syncedAtMs);
          if (res.snapshot) {
            setSnapshots([res.snapshot]);
          }
          setSyncStatus('synced');
        } else {
          hashesRef.current = CloudBackupService.buildHashMap(currentPayloadRef.current);
          setSyncStatus('synced');
        }
      } catch (err) {
        setCloudError(formatCloudError(err));
        setSyncStatus('error');
      } finally {
        isHydratingRef.current = false;
      }
    });

    return unsubscribe;
  }, [applyCloudDataLocally, formatCloudError]);

  // Lightweight cross-device sync check on tab visibility, focus, and network reconnect
  // (Uses unary getDoc instead of a persistent WatchStream so mobile/backgrounded tabs never throw WebChannel unavailable errors)
  const lastRemoteCheckMsRef = useRef<number>(0);

  useEffect(() => {
    if (!authReady || !user || !autoSyncEnabled || pendingRestoreData) return;

    const uid = user.uid;
    const checkRemoteUpdates = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (isHydratingRef.current) return;

      const now = Date.now();
      if (now - lastRemoteCheckMsRef.current < 15000) return;
      lastRemoteCheckMsRef.current = now;

      try {
        const remoteProfile = await CloudBackupService.getUserProfile(uid);
        if (!remoteProfile) return;

        setCloudProfile(remoteProfile);
        setAutoSyncEnabledState(remoteProfile.autoSyncEnabled);

        const remoteUpdatedMs = extractTimestampMs(remoteProfile.serverUpdatedAt);
        const thisDeviceId = CloudBackupService.getDeviceId();

        if (
          remoteProfile.lastDeviceId &&
          remoteProfile.lastDeviceId !== thisDeviceId &&
          remoteUpdatedMs > lastSyncedMsRef.current + 2000
        ) {
          setSyncStatus('syncing');
          const latest = await CloudBackupService.fetchCloudBackup(uid);
          if (latest.hasCloudData) {
            applyCloudDataLocally(latest);
          }
          setSyncStatus('synced');
        }
      } catch (err) {
        setCloudError(formatCloudError(err));
        setSyncStatus('error');
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteUpdates();
      }
    };

    const handleFocus = () => {
      void checkRemoteUpdates();
    };

    const handleOnline = () => {
      setCloudError(null);
      setSyncStatus((prev) => (prev === 'error' ? 'idle' : prev));
      lastRemoteCheckMsRef.current = 0;
      void checkRemoteUpdates();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [authReady, user, autoSyncEnabled, pendingRestoreData, applyCloudDataLocally, formatCloudError]);

  // Debounced auto-sync push when local financial state changes
  useEffect(() => {
    if (!authReady || !user || !autoSyncEnabled || pendingRestoreData) return;

    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }

    const timer = window.setTimeout(async () => {
      if (!auth.currentUser) return;
      try {
        const res = await CloudBackupService.pushDiffToCloud(
          auth.currentUser,
          currentPayloadRef.current,
          hashesRef.current
        );
        hashesRef.current = res.nextHashes;
        if (res.changeCount > 0) {
          lastSyncedMsRef.current = res.syncedAtMs;
          setLastSyncedAtMs(res.syncedAtMs);
        }
        setSyncStatus('synced');
      } catch (err) {
        setCloudError(formatCloudError(err));
        setSyncStatus('error');
        if (isQuotaExceededError(err)) {
          setAutoSyncEnabledState(false);
        }
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    user,
    autoSyncEnabled,
    pendingRestoreData,
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    debts,
    recurring,
    settings,
    formatCloudError,
  ]);

  const signInWithGoogle = useCallback(async () => {
    setIsSigningIn(true);
    setCloudError(null);
    try {
      const signedInUser = await CloudBackupService.signInWithGoogle();
      // onAuthStateChanged handles initial sync/restore check; also check immediately if needed
      const cloudData = await CloudBackupService.fetchCloudBackup(signedInUser.uid);
      if (cloudData.hasCloudData && getLastLocalSyncMs() === 0) {
        setPendingRestoreData(cloudData);
        return { success: true, restoredPrompt: true };
      }
      return { success: true, restoredPrompt: false };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { success: false, error: 'Google sign-in was cancelled.' };
      }
      const msg = formatCloudError(err);
      setCloudError(msg);
      return { success: false, error: msg };
    } finally {
      setIsSigningIn(false);
    }
  }, [formatCloudError]);

  const signOutGoogle = useCallback(async () => {
    await CloudBackupService.signOutGoogle();
    setPendingRestoreData(null);
    setCloudProfile(null);
    setSnapshots([]);
    setSyncStatus('idle');
    setCloudError(null);
  }, []);

  const backupNow = useCallback(async () => {
    if (!auth.currentUser) return false;
    setSyncStatus('syncing');
    setCloudError(null);
    try {
      const res = await CloudBackupService.backupAllToCloud(
        auth.currentUser,
        currentPayloadRef.current,
        {
          createSnapshotEntry: true,
          autoSyncEnabled,
          pruneMissingDocs: true,
        }
      );
      hashesRef.current = CloudBackupService.buildHashMap(currentPayloadRef.current);
      lastSyncedMsRef.current = res.syncedAtMs;
      setLastSyncedAtMs(res.syncedAtMs);
      if (res.snapshot) {
        setSnapshots((prev) => [res.snapshot!, ...prev].slice(0, 10));
      }
      const latestProfile = await CloudBackupService.getUserProfile(auth.currentUser.uid);
      if (latestProfile) setCloudProfile(latestProfile);
      setSyncStatus('synced');
      return true;
    } catch (err) {
      setCloudError(formatCloudError(err));
      setSyncStatus('error');
      return false;
    }
  }, [autoSyncEnabled, formatCloudError]);

  const restoreFromCloud = useCallback(
    async (overrideData?: CloudBackupData) => {
      if (!auth.currentUser) return false;
      setSyncStatus('syncing');
      setCloudError(null);
      try {
        const data = overrideData || (await CloudBackupService.fetchCloudBackup(auth.currentUser.uid));
        if (!data.hasCloudData) {
          setPendingRestoreData(null);
          setSyncStatus('synced');
          return false;
        }
        applyCloudDataLocally(data);
        setPendingRestoreData(null);
        setSyncStatus('synced');
        return true;
      } catch (err) {
        setCloudError(formatCloudError(err));
        setSyncStatus('error');
        return false;
      }
    },
    [applyCloudDataLocally, formatCloudError]
  );

  const overwriteCloudWithLocal = useCallback(async () => {
    setPendingRestoreData(null);
    return backupNow();
  }, [backupNow]);

  const dismissRestorePrompt = useCallback(() => {
    setPendingRestoreData(null);
  }, []);

  const setAutoSyncEnabled = useCallback(
    async (enabled: boolean) => {
      setAutoSyncEnabledState(enabled);
      if (!auth.currentUser) return;
      try {
        const updated = await CloudBackupService.ensureUserProfile(auth.currentUser, {
          autoSyncEnabled: enabled,
        });
        setCloudProfile(updated);
        if (enabled) {
          await backupNow();
        }
      } catch (err) {
        setCloudError(formatCloudError(err));
        setSyncStatus('error');
      }
    },
    [backupNow, formatCloudError]
  );

  const clearCloudError = useCallback(() => {
    setCloudError(null);
    setQuotaUpgradeUrl(null);
  }, []);

  return (
    <CloudSyncContext.Provider
      value={{
        authReady,
        user,
        cloudProfile,
        snapshots,
        autoSyncEnabled,
        syncStatus,
        lastSyncedAtMs,
        cloudError,
        quotaUpgradeUrl,
        isSigningIn,
        pendingRestoreData,
        signInWithGoogle,
        signOutGoogle,
        backupNow,
        restoreFromCloud,
        overwriteCloudWithLocal,
        dismissRestorePrompt,
        setAutoSyncEnabled,
        clearCloudError,
      }}
    >
      {children}
    </CloudSyncContext.Provider>
  );
};

export const useCloudSync = () => {
  const ctx = useContext(CloudSyncContext);
  if (!ctx) {
    throw new Error('useCloudSync must be used within a CloudSyncProvider');
  }
  return ctx;
};
