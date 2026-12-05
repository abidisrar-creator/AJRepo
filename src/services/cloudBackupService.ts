import {
  User,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  Account,
  AppSettings,
  Budget,
  Category,
  Debt,
  RecurringTransaction,
  SavingsGoal,
  Transaction,
} from '../types';

const DEVICE_ID_STORAGE_KEY = 'aj_moneypro_device_id_v1';
const LAST_CLOUD_SYNC_MS_KEY = 'aj_moneypro_last_cloud_sync_ms_v1';

export interface CloudProfileDoc {
  uid: string;
  email?: string;
  displayName?: string;
  photoUrl?: string;
  autoSyncEnabled: boolean;
  lastDeviceId: string;
  lastDeviceName?: string;
  lastBackupLabel?: string;
  serverCreatedAt?: Timestamp | unknown;
  serverUpdatedAt?: Timestamp | unknown;
}

export interface CloudSnapshotSummary {
  id: string;
  ownerId: string;
  deviceName: string;
  transactionCount: number;
  accountCount: number;
  totalBalance: number;
  currencySymbol: string;
  serverCreatedAt?: Timestamp | unknown;
}

export interface LocalFinancialPayload {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  debts: Debt[];
  recurring: RecurringTransaction[];
  settings: AppSettings;
}

export interface CloudBackupData {
  profile: CloudProfileDoc | null;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  debts: Debt[];
  recurring: RecurringTransaction[];
  settings: Partial<AppSettings> | null;
  snapshots: CloudSnapshotSummary[];
  hasCloudData: boolean;
  lastUpdatedMs: number;
}

export function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

function clip(value: string | undefined, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.slice(0, maxLen);
}

function getOrCreateDeviceId(): string {
  if (typeof localStorage === 'undefined') return 'web_device';
  const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_\-]+$/.test(existing)) {
    return existing;
  }
  const generated = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
  return generated;
}

function detectDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android Device';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Macintosh/i.test(ua)) return 'Mac Browser';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Linux/i.test(ua)) return 'Linux Browser';
  return 'Web Browser';
}

export function getLastLocalSyncMs(): number {
  if (typeof localStorage === 'undefined') return 0;
  const raw = localStorage.getItem(LAST_CLOUD_SYNC_MS_KEY);
  return raw ? Number(raw) || 0 : 0;
}

export function setLastLocalSyncMs(ms: number): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LAST_CLOUD_SYNC_MS_KEY, String(ms));
  }
}

export function extractTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

// --- Payload Sanitizers (strictly aligned with firebase-blueprint.json & firestore.rules) ---

function toFirestoreAccount(acc: Account, uid: string) {
  const docObj: Record<string, unknown> = {
    id: sanitizeId(acc.id, 'acc'),
    ownerId: uid,
    name: (acc.name || 'Account').slice(0, 100),
    type: ['cash', 'bank', 'mobile_wallet', 'savings', 'credit_card', 'other'].includes(acc.type)
      ? acc.type
      : 'other',
    openingBalance: Number(acc.openingBalance) || 0,
    balance: Number(acc.balance) || 0,
    color: (acc.color || '#2563eb').slice(0, 32),
    icon: (acc.icon || 'Wallet').slice(0, 48),
    serverUpdatedAt: serverTimestamp(),
  };
  if (acc.accountNumber) {
    docObj.accountNumber = clip(acc.accountNumber, 64);
  }
  return docObj;
}

function toFirestoreCategory(cat: Category, uid: string) {
  const docObj: Record<string, unknown> = {
    id: sanitizeId(cat.id, 'cat'),
    ownerId: uid,
    name: (cat.name || 'Category').slice(0, 80),
    type: cat.type === 'income' ? 'income' : 'expense',
    icon: (cat.icon || 'Tag').slice(0, 48),
    color: (cat.color || '#64748b').slice(0, 32),
    serverUpdatedAt: serverTimestamp(),
  };
  if (typeof cat.isCustom === 'boolean') {
    docObj.isCustom = cat.isCustom;
  }
  return docObj;
}

function toFirestoreTransaction(tx: Transaction, uid: string) {
  const today = new Date().toISOString().split('T')[0];
  const docObj: Record<string, unknown> = {
    id: sanitizeId(tx.id, 'tx'),
    ownerId: uid,
    type: ['expense', 'income', 'transfer'].includes(tx.type) ? tx.type : 'expense',
    title: (tx.title || 'Transaction').slice(0, 160),
    amount: Math.max(0, Number(tx.amount) || 0),
    categoryId: clip(tx.categoryId ?? '', 128) ?? '',
    accountId: sanitizeId(tx.accountId || 'acc_cash', 'acc'),
    date: (tx.date && tx.date.length >= 8 ? tx.date : today).slice(0, 20),
    time: (tx.time || '00:00').slice(0, 16),
    paymentMethod: (tx.paymentMethod || 'Cash').slice(0, 40),
    createdAt: Number(tx.createdAt) || Date.now(),
    updatedAt: Number(tx.updatedAt) || Date.now(),
    serverUpdatedAt: serverTimestamp(),
  };
  if (tx.toAccountId) docObj.toAccountId = sanitizeId(tx.toAccountId, 'acc');
  if (tx.description) docObj.description = clip(tx.description, 500);
  if (tx.notes) docObj.notes = clip(tx.notes, 500);
  if (typeof tx.isRecurring === 'boolean') docObj.isRecurring = tx.isRecurring;
  if (tx.recurringScheduleId) docObj.recurringScheduleId = sanitizeId(tx.recurringScheduleId, 'rec');
  return docObj;
}

function toFirestoreBudget(budget: Budget, uid: string) {
  const docObj: Record<string, unknown> = {
    id: sanitizeId(budget.id, 'b'),
    ownerId: uid,
    name: (budget.name || 'Budget').slice(0, 100),
    amount: Math.max(0, Number(budget.amount) || 0),
    period: ['monthly', 'weekly', 'custom'].includes(budget.period) ? budget.period : 'monthly',
    serverUpdatedAt: serverTimestamp(),
  };
  if (budget.categoryId !== undefined) docObj.categoryId = clip(budget.categoryId, 128);
  if (budget.startDate) docObj.startDate = clip(budget.startDate, 20);
  if (budget.endDate) docObj.endDate = clip(budget.endDate, 20);
  return docObj;
}

function toFirestoreSavingsGoal(goal: SavingsGoal, uid: string) {
  const contributions = Array.isArray(goal.contributions)
    ? goal.contributions.slice(0, 200).map((c) => ({
        id: sanitizeId(c.id || `c_${Date.now()}`, 'c'),
        amount: Math.max(0, Number(c.amount) || 0),
        date: (c.date || new Date().toISOString().split('T')[0]).slice(0, 20),
        ...(c.note ? { note: clip(c.note, 200) } : {}),
        ...(c.accountId ? { accountId: sanitizeId(c.accountId, 'acc') } : {}),
      }))
    : [];

  const docObj: Record<string, unknown> = {
    id: sanitizeId(goal.id, 'sg'),
    ownerId: uid,
    name: (goal.name || 'Savings Goal').slice(0, 100),
    targetAmount: Math.max(0, Number(goal.targetAmount) || 0),
    currentAmount: Math.max(0, Number(goal.currentAmount) || 0),
    targetDate: (goal.targetDate || '').slice(0, 20),
    color: (goal.color || '#10b981').slice(0, 32),
    icon: (goal.icon || 'Target').slice(0, 48),
    contributions,
    serverUpdatedAt: serverTimestamp(),
  };
  if (goal.category) docObj.category = clip(goal.category, 60);
  return docObj;
}

function toFirestoreDebt(debt: Debt, uid: string) {
  const repayments = Array.isArray(debt.repayments)
    ? debt.repayments.slice(0, 200).map((r) => ({
        id: sanitizeId(r.id || `r_${Date.now()}`, 'r'),
        amount: Math.max(0, Number(r.amount) || 0),
        date: (r.date || new Date().toISOString().split('T')[0]).slice(0, 20),
        ...(r.note ? { note: clip(r.note, 200) } : {}),
        ...(r.accountId ? { accountId: sanitizeId(r.accountId, 'acc') } : {}),
      }))
    : [];

  const docObj: Record<string, unknown> = {
    id: sanitizeId(debt.id, 'debt'),
    ownerId: uid,
    type: debt.type === 'lent' ? 'lent' : 'borrowed',
    personName: (debt.personName || 'Contact').slice(0, 100),
    principalAmount: Math.max(0, Number(debt.principalAmount) || 0),
    date: (debt.date || '').slice(0, 20),
    dueDate: (debt.dueDate || '').slice(0, 20),
    status: debt.status === 'settled' ? 'settled' : 'active',
    repayments,
    serverUpdatedAt: serverTimestamp(),
  };
  if (debt.notes) docObj.notes = clip(debt.notes, 500);
  return docObj;
}

function toFirestoreRecurring(rec: RecurringTransaction, uid: string) {
  const docObj: Record<string, unknown> = {
    id: sanitizeId(rec.id, 'rec'),
    ownerId: uid,
    title: (rec.title || 'Recurring').slice(0, 140),
    amount: Math.max(0, Number(rec.amount) || 0),
    type: rec.type === 'income' ? 'income' : 'expense',
    categoryId: clip(rec.categoryId ?? '', 128) ?? '',
    accountId: sanitizeId(rec.accountId || 'acc_cash', 'acc'),
    frequency: ['daily', 'weekly', 'monthly', 'yearly'].includes(rec.frequency)
      ? rec.frequency
      : 'monthly',
    startDate: (rec.startDate || '').slice(0, 20),
    nextDueDate: (rec.nextDueDate || '').slice(0, 20),
    isActive: Boolean(rec.isActive),
    autoProcess: Boolean(rec.autoProcess),
    serverUpdatedAt: serverTimestamp(),
  };
  if (rec.lastProcessedDate) docObj.lastProcessedDate = clip(rec.lastProcessedDate, 20);
  return docObj;
}

function toFirestoreSettings(settings: AppSettings, uid: string) {
  const docObj: Record<string, unknown> = {
    id: 'settings',
    ownerId: uid,
    currency: (settings.currency || 'PKR').slice(0, 12),
    currencySymbol: (settings.currencySymbol || 'Rs.').slice(0, 12),
    theme: ['dark', 'light', 'system'].includes(settings.theme) ? settings.theme : 'dark',
    privacyHideBalance: Boolean(settings.privacyHideBalance),
    defaultAccountId: (settings.defaultAccountId || '').slice(0, 128),
    dailyReminderEnabled: Boolean(settings.dailyReminderEnabled),
    dailyReminderTime: (settings.dailyReminderTime || '21:00').slice(0, 10),
    budgetAlertsEnabled: Boolean(settings.budgetAlertsEnabled),
    serverUpdatedAt: serverTimestamp(),
  };
  if (settings.accentColor) docObj.accentColor = clip(settings.accentColor, 40);
  return docObj;
}

function stripServerMeta<T extends Record<string, unknown>>(raw: T): Omit<T, 'ownerId' | 'serverUpdatedAt' | 'serverCreatedAt'> {
  const copy = { ...raw };
  delete copy.ownerId;
  delete copy.serverUpdatedAt;
  delete copy.serverCreatedAt;
  return copy;
}

type BatchOp =
  | { type: 'set'; path: [string, ...string[]]; data: Record<string, unknown> }
  | { type: 'delete'; path: [string, ...string[]] };

async function commitBatchChunks(ops: BatchOp[]): Promise<void> {
  const CHUNK_SIZE = 420;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, ...op.path);
      if (op.type === 'set') {
        batch.set(ref, op.data);
      } else {
        batch.delete(ref);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      const firstPath = chunk[0]?.path.join('/') || null;
      handleFirestoreError(error, OperationType.WRITE, firstPath);
    }
  }
}

export class CloudBackupService {
  static getDeviceId(): string {
    return getOrCreateDeviceId();
  }

  static getDeviceName(): string {
    return detectDeviceName();
  }

  static async signInWithGoogle(): Promise<User> {
    const credential = await signInWithPopup(auth, googleProvider);
    return credential.user;
  }

  static async signOutGoogle(): Promise<void> {
    await signOut(auth);
  }

  static async getUserProfile(uid: string): Promise<CloudProfileDoc | null> {
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      return snap.exists() ? (snap.data() as CloudProfileDoc) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  static async ensureUserProfile(
    user: User,
    options?: { autoSyncEnabled?: boolean; lastBackupLabel?: string }
  ): Promise<CloudProfileDoc> {
    const uid = user.uid;
    const path = `users/${uid}`;
    const existing = await this.getUserProfile(uid);

    const profileData: Record<string, unknown> = {
      uid,
      autoSyncEnabled:
        options?.autoSyncEnabled !== undefined
          ? options.autoSyncEnabled
          : existing?.autoSyncEnabled ?? true,
      lastDeviceId: getOrCreateDeviceId(),
      lastDeviceName: detectDeviceName(),
      serverCreatedAt: existing?.serverCreatedAt ?? serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    };

    if (user.email) profileData.email = clip(user.email, 254);
    if (user.displayName) profileData.displayName = clip(user.displayName, 120);
    if (user.photoURL) profileData.photoUrl = clip(user.photoURL, 1000);
    if (options?.lastBackupLabel) {
      profileData.lastBackupLabel = clip(options.lastBackupLabel, 120);
    } else if (existing?.lastBackupLabel) {
      profileData.lastBackupLabel = clip(existing.lastBackupLabel, 120);
    }

    try {
      await setDoc(doc(db, 'users', uid), profileData);
      const refreshed = await getDoc(doc(db, 'users', uid));
      return (refreshed.exists() ? refreshed.data() : profileData) as CloudProfileDoc;
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  }

  static async fetchCloudBackup(uid: string): Promise<CloudBackupData> {
    const readCollection = async <T>(subcollection: string): Promise<T[]> => {
      const path = `users/${uid}/${subcollection}`;
      try {
        const q = query(
          collection(db, 'users', uid, subcollection),
          where('ownerId', '==', uid),
          limit(500)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => stripServerMeta(d.data()) as T);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    };

    const readSnapshots = async (): Promise<CloudSnapshotSummary[]> => {
      const path = `users/${uid}/snapshots`;
      try {
        const q = query(
          collection(db, 'users', uid, 'snapshots'),
          where('ownerId', '==', uid),
          limit(25)
        );
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => d.data() as CloudSnapshotSummary)
          .sort(
            (a, b) =>
              extractTimestampMs(b.serverCreatedAt) - extractTimestampMs(a.serverCreatedAt)
          )
          .slice(0, 10);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    };

    const readSettings = async (): Promise<Partial<AppSettings> | null> => {
      const path = `users/${uid}/appConfig/settings`;
      try {
        const snap = await getDoc(doc(db, 'users', uid, 'appConfig', 'settings'));
        if (!snap.exists()) return null;
        return stripServerMeta(snap.data()) as Partial<AppSettings>;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    };

    const [
      profile,
      accounts,
      categories,
      transactions,
      budgets,
      savingsGoals,
      debts,
      recurring,
      settings,
      snapshots,
    ] = await Promise.all([
      this.getUserProfile(uid),
      readCollection<Account>('accounts'),
      readCollection<Category>('categories'),
      readCollection<Transaction>('transactions'),
      readCollection<Budget>('budgets'),
      readCollection<SavingsGoal>('savingsGoals'),
      readCollection<Debt>('debts'),
      readCollection<RecurringTransaction>('recurring'),
      readSettings(),
      readSnapshots(),
    ]);

    const hasCloudData =
      accounts.length > 0 ||
      transactions.length > 0 ||
      budgets.length > 0 ||
      savingsGoals.length > 0 ||
      debts.length > 0 ||
      recurring.length > 0 ||
      settings !== null;

    const lastUpdatedMs = extractTimestampMs(profile?.serverUpdatedAt);

    return {
      profile,
      accounts,
      categories,
      transactions,
      budgets,
      savingsGoals,
      debts,
      recurring,
      settings,
      snapshots,
      hasCloudData,
      lastUpdatedMs,
    };
  }

  static async backupAllToCloud(
    user: User,
    payload: LocalFinancialPayload,
    options?: {
      createSnapshotEntry?: boolean;
      autoSyncEnabled?: boolean;
      pruneMissingDocs?: boolean;
    }
  ): Promise<{ syncedAtMs: number; snapshot?: CloudSnapshotSummary }> {
    const uid = user.uid;
    const deviceId = getOrCreateDeviceId();
    const deviceName = detectDeviceName();

    const existingProfile = await this.getUserProfile(uid);
    const ops: BatchOp[] = [];

    // Optionally prune deleted records from cloud when pushing full snapshot
    if (options?.pruneMissingDocs) {
      const pruneSubcollection = async (sub: string, localIds: Set<string>) => {
        const path = `users/${uid}/${sub}`;
        try {
          const snap = await getDocs(
            query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(500))
          );
          snap.docs.forEach((d) => {
            if (!localIds.has(d.id)) {
              ops.push({ type: 'delete', path: ['users', uid, sub, d.id] });
            }
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      };

      await Promise.all([
        pruneSubcollection('accounts', new Set(payload.accounts.map((a) => sanitizeId(a.id, 'acc')))),
        pruneSubcollection('categories', new Set(payload.categories.map((c) => sanitizeId(c.id, 'cat')))),
        pruneSubcollection('transactions', new Set(payload.transactions.map((t) => sanitizeId(t.id, 'tx')))),
        pruneSubcollection('budgets', new Set(payload.budgets.map((b) => sanitizeId(b.id, 'b')))),
        pruneSubcollection('savingsGoals', new Set(payload.savingsGoals.map((g) => sanitizeId(g.id, 'sg')))),
        pruneSubcollection('debts', new Set(payload.debts.map((d) => sanitizeId(d.id, 'debt')))),
        pruneSubcollection('recurring', new Set(payload.recurring.map((r) => sanitizeId(r.id, 'rec')))),
      ]);
    }

    // Write settings
    ops.push({
      type: 'set',
      path: ['users', uid, 'appConfig', 'settings'],
      data: toFirestoreSettings(payload.settings, uid),
    });

    // Write entities
    for (const acc of payload.accounts) {
      const id = sanitizeId(acc.id, 'acc');
      ops.push({
        type: 'set',
        path: ['users', uid, 'accounts', id],
        data: toFirestoreAccount({ ...acc, id }, uid),
      });
    }

    for (const cat of payload.categories) {
      const id = sanitizeId(cat.id, 'cat');
      ops.push({
        type: 'set',
        path: ['users', uid, 'categories', id],
        data: toFirestoreCategory({ ...cat, id }, uid),
      });
    }

    for (const tx of payload.transactions) {
      const id = sanitizeId(tx.id, 'tx');
      ops.push({
        type: 'set',
        path: ['users', uid, 'transactions', id],
        data: toFirestoreTransaction({ ...tx, id }, uid),
      });
    }

    for (const budget of payload.budgets) {
      const id = sanitizeId(budget.id, 'b');
      ops.push({
        type: 'set',
        path: ['users', uid, 'budgets', id],
        data: toFirestoreBudget({ ...budget, id }, uid),
      });
    }

    for (const goal of payload.savingsGoals) {
      const id = sanitizeId(goal.id, 'sg');
      ops.push({
        type: 'set',
        path: ['users', uid, 'savingsGoals', id],
        data: toFirestoreSavingsGoal({ ...goal, id }, uid),
      });
    }

    for (const debt of payload.debts) {
      const id = sanitizeId(debt.id, 'debt');
      ops.push({
        type: 'set',
        path: ['users', uid, 'debts', id],
        data: toFirestoreDebt({ ...debt, id }, uid),
      });
    }

    for (const rec of payload.recurring) {
      const id = sanitizeId(rec.id, 'rec');
      ops.push({
        type: 'set',
        path: ['users', uid, 'recurring', id],
        data: toFirestoreRecurring({ ...rec, id }, uid),
      });
    }

    const totalBalance = payload.accounts.reduce(
      (sum, a) => sum + (Number(a.balance) || 0),
      0
    );

    let createdSnapshot: CloudSnapshotSummary | undefined;
    if (options?.createSnapshotEntry) {
      const snapId = `snap_${Date.now()}`;
      const snapshotPayload: Record<string, unknown> = {
        id: snapId,
        ownerId: uid,
        deviceName,
        transactionCount: payload.transactions.length,
        accountCount: payload.accounts.length,
        totalBalance: Math.round(totalBalance * 100) / 100,
        currencySymbol: (payload.settings.currencySymbol || 'Rs.').slice(0, 12),
        serverCreatedAt: serverTimestamp(),
      };
      ops.push({
        type: 'set',
        path: ['users', uid, 'snapshots', snapId],
        data: snapshotPayload,
      });
      createdSnapshot = {
        id: snapId,
        ownerId: uid,
        deviceName,
        transactionCount: payload.transactions.length,
        accountCount: payload.accounts.length,
        totalBalance: Math.round(totalBalance * 100) / 100,
        currencySymbol: payload.settings.currencySymbol || 'Rs.',
        serverCreatedAt: Date.now(),
      };
    }

    const label = `${payload.transactions.length} txns · ${payload.accounts.length} accounts (${deviceName})`;
    const profilePayload: Record<string, unknown> = {
      uid,
      autoSyncEnabled:
        options?.autoSyncEnabled !== undefined
          ? options.autoSyncEnabled
          : existingProfile?.autoSyncEnabled ?? true,
      lastDeviceId: deviceId,
      lastDeviceName: deviceName,
      lastBackupLabel: clip(label, 120),
      serverCreatedAt: existingProfile?.serverCreatedAt ?? serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    };
    if (user.email) profilePayload.email = clip(user.email, 254);
    if (user.displayName) profilePayload.displayName = clip(user.displayName, 120);
    if (user.photoURL) profilePayload.photoUrl = clip(user.photoURL, 1000);

    ops.push({
      type: 'set',
      path: ['users', uid],
      data: profilePayload,
    });

    await commitBatchChunks(ops);

    const syncedAtMs = Date.now();
    setLastLocalSyncMs(syncedAtMs);
    return { syncedAtMs, snapshot: createdSnapshot };
  }

  static async pushDiffToCloud(
    user: User,
    current: LocalFinancialPayload,
    previousHashes: Map<string, string>
  ): Promise<{ syncedAtMs: number; nextHashes: Map<string, string>; changeCount: number }> {
    const uid = user.uid;
    const ops: BatchOp[] = [];
    const nextHashes = new Map<string, string>();

    const diffCollection = <T extends { id: string }>(
      sub: string,
      items: T[],
      prefix: string,
      toDoc: (item: T, ownerUid: string) => Record<string, unknown>
    ) => {
      const seenKeys = new Set<string>();
      for (const item of items) {
        const id = sanitizeId(item.id, prefix);
        const key = `${sub}/${id}`;
        seenKeys.add(key);
        const hash = JSON.stringify(item);
        nextHashes.set(key, hash);
        if (previousHashes.get(key) !== hash) {
          ops.push({
            type: 'set',
            path: ['users', uid, sub, id],
            data: toDoc({ ...item, id }, uid),
          });
        }
      }

      for (const prevKey of previousHashes.keys()) {
        if (prevKey.startsWith(`${sub}/`) && !seenKeys.has(prevKey)) {
          const oldId = prevKey.slice(sub.length + 1);
          ops.push({
            type: 'delete',
            path: ['users', uid, sub, oldId],
          });
        }
      }
    };

    diffCollection('accounts', current.accounts, 'acc', toFirestoreAccount);
    diffCollection('categories', current.categories, 'cat', toFirestoreCategory);
    diffCollection('transactions', current.transactions, 'tx', toFirestoreTransaction);
    diffCollection('budgets', current.budgets, 'b', toFirestoreBudget);
    diffCollection('savingsGoals', current.savingsGoals, 'sg', toFirestoreSavingsGoal);
    diffCollection('debts', current.debts, 'debt', toFirestoreDebt);
    diffCollection('recurring', current.recurring, 'rec', toFirestoreRecurring);

    // Sync non-secret app settings
    const syncableSettings = {
      currency: current.settings.currency,
      currencySymbol: current.settings.currencySymbol,
      theme: current.settings.theme,
      accentColor: current.settings.accentColor,
      privacyHideBalance: current.settings.privacyHideBalance,
      defaultAccountId: current.settings.defaultAccountId,
      dailyReminderEnabled: current.settings.dailyReminderEnabled,
      dailyReminderTime: current.settings.dailyReminderTime,
      budgetAlertsEnabled: current.settings.budgetAlertsEnabled,
    };
    const settingsKey = 'appConfig/settings';
    const settingsHash = JSON.stringify(syncableSettings);
    nextHashes.set(settingsKey, settingsHash);
    if (previousHashes.get(settingsKey) !== settingsHash) {
      ops.push({
        type: 'set',
        path: ['users', uid, 'appConfig', 'settings'],
        data: toFirestoreSettings(current.settings, uid),
      });
    }

    if (ops.length === 0) {
      return { syncedAtMs: getLastLocalSyncMs(), nextHashes, changeCount: 0 };
    }

    const deviceName = detectDeviceName();
    const existingProfile = await this.getUserProfile(uid);
    const label = `${current.transactions.length} txns · ${current.accounts.length} accounts (${deviceName})`;
    const profilePayload: Record<string, unknown> = {
      uid,
      autoSyncEnabled: existingProfile?.autoSyncEnabled ?? true,
      lastDeviceId: getOrCreateDeviceId(),
      lastDeviceName: deviceName,
      lastBackupLabel: clip(label, 120),
      serverCreatedAt: existingProfile?.serverCreatedAt ?? serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    };
    if (user.email) profilePayload.email = clip(user.email, 254);
    if (user.displayName) profilePayload.displayName = clip(user.displayName, 120);
    if (user.photoURL) profilePayload.photoUrl = clip(user.photoURL, 1000);

    ops.push({
      type: 'set',
      path: ['users', uid],
      data: profilePayload,
    });

    const changeCount = ops.length - 1;
    await commitBatchChunks(ops);

    const syncedAtMs = Date.now();
    setLastLocalSyncMs(syncedAtMs);
    return { syncedAtMs, nextHashes, changeCount };
  }

  static buildHashMap(payload: LocalFinancialPayload): Map<string, string> {
    const map = new Map<string, string>();
    for (const acc of payload.accounts) map.set(`accounts/${sanitizeId(acc.id, 'acc')}`, JSON.stringify(acc));
    for (const cat of payload.categories) map.set(`categories/${sanitizeId(cat.id, 'cat')}`, JSON.stringify(cat));
    for (const tx of payload.transactions) map.set(`transactions/${sanitizeId(tx.id, 'tx')}`, JSON.stringify(tx));
    for (const b of payload.budgets) map.set(`budgets/${sanitizeId(b.id, 'b')}`, JSON.stringify(b));
    for (const g of payload.savingsGoals) map.set(`savingsGoals/${sanitizeId(g.id, 'sg')}`, JSON.stringify(g));
    for (const d of payload.debts) map.set(`debts/${sanitizeId(d.id, 'debt')}`, JSON.stringify(d));
    for (const r of payload.recurring) map.set(`recurring/${sanitizeId(r.id, 'rec')}`, JSON.stringify(r));
    map.set(
      'appConfig/settings',
      JSON.stringify({
        currency: payload.settings.currency,
        currencySymbol: payload.settings.currencySymbol,
        theme: payload.settings.theme,
        accentColor: payload.settings.accentColor,
        privacyHideBalance: payload.settings.privacyHideBalance,
        defaultAccountId: payload.settings.defaultAccountId,
        dailyReminderEnabled: payload.settings.dailyReminderEnabled,
        dailyReminderTime: payload.settings.dailyReminderTime,
        budgetAlertsEnabled: payload.settings.budgetAlertsEnabled,
      })
    );
    return map;
  }

  static subscribeToCloudProfile(
    uid: string,
    onProfileChange: (profile: CloudProfileDoc) => void
  ): Unsubscribe {
    const path = `users/${uid}`;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          onProfileChange(snap.data() as CloudProfileDoc);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  }
}
