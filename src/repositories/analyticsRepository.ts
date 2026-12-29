import type {
  AccountRecord,
  ActivityRecord,
  ConversationRecord,
  DataCategory,
  FollowRecord,
  ImportRecord,
  LoginEventRecord,
  MediaPublishedRecord,
  MessageRecord,
  ParsedDataset,
} from '@/types/models';

export interface LoadedAccountDataset {
  account: AccountRecord;
  imports: ImportRecord[];
  latestImport: ImportRecord | null;
  availableCategories: DataCategory[];
  followRecords: FollowRecord[];
  activityRecords: ActivityRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  mediaPublished: MediaPublishedRecord[];
  loginEvents: LoginEventRecord[];
}

const DB_NAME = 'hexora_social_web_db';
const DB_VERSION = 1;
const STORE_ACCOUNTS = 'accounts';
const STORE_DATASETS = 'datasets';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ACCOUNTS)) {
        db.createObjectStore(STORE_ACCOUNTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DATASETS)) {
        db.createObjectStore(STORE_DATASETS, { keyPath: 'accountId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function txPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB error'));
  });
}

export async function listAccounts(): Promise<AccountRecord[]> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_ACCOUNTS, 'readonly');
    const all = await txPromise<AccountRecord[]>(tx.objectStore(STORE_ACCOUNTS).getAll());
    return all
      .filter((a) => !a.isDemo)
      .sort((a, b) => (b.lastImportedAt ?? 0) - (a.lastImportedAt ?? 0));
  } catch {
    return [];
  }
}

export async function renameAccount(accountId: string, newDisplayName: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_ACCOUNTS, STORE_DATASETS], 'readwrite');
  const accStore = tx.objectStore(STORE_ACCOUNTS);
  const acc = await txPromise<AccountRecord | undefined>(accStore.get(accountId));
  if (acc) {
    acc.displayName = newDisplayName.trim();
    accStore.put(acc);
  }
  const dsStore = tx.objectStore(STORE_DATASETS);
  const ds = await txPromise<{ accountId: string; data: LoadedAccountDataset } | undefined>(
    dsStore.get(accountId)
  );
  if (ds) {
    ds.data.account.displayName = newDisplayName.trim();
    dsStore.put(ds);
  }
}

export async function deleteAccount(accountId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_ACCOUNTS, STORE_DATASETS], 'readwrite');
  tx.objectStore(STORE_ACCOUNTS).delete(accountId);
  tx.objectStore(STORE_DATASETS).delete(accountId);
}

export async function saveImportedDataset(params: {
  account: AccountRecord;
  importRecord: ImportRecord;
  dataset: ParsedDataset;
  mode: 'replace' | 'merge';
}): Promise<void> {
  const { account, importRecord, dataset, mode } = params;
  const db = await openDb();
  const existing = await loadAccountDataset(account.id);

  let merged: LoadedAccountDataset;
  if (mode === 'merge' && existing) {
    const catSet = new Set<DataCategory>([
      ...existing.availableCategories,
      ...dataset.availableCategories,
    ]);
    const folMap = new Map<string, FollowRecord>();
    const refreshedTypes = new Set(dataset.followRecords.map((f) => f.listType));
    for (const f of existing.followRecords) {
      if (!refreshedTypes.has(f.listType)) folMap.set(`${f.listType}:${f.username}`, f);
    }
    for (const f of dataset.followRecords) folMap.set(`${f.listType}:${f.username}`, f);

    const actMap = new Map<string, ActivityRecord>();
    for (const a of existing.activityRecords) actMap.set(a.id, a);
    for (const a of dataset.activityRecords) actMap.set(a.id, a);

    const convMap = new Map<string, ConversationRecord>();
    for (const c of existing.conversations) convMap.set(c.id, c);
    for (const c of dataset.conversations) convMap.set(c.id, c);

    const msgMap = new Map<string, MessageRecord>();
    for (const m of existing.messages) msgMap.set(m.id, m);
    for (const m of dataset.messages) msgMap.set(m.id, m);

    const mediaMap = new Map<string, MediaPublishedRecord>();
    for (const mp of existing.mediaPublished) mediaMap.set(mp.id, mp);
    for (const mp of dataset.mediaPublished) mediaMap.set(mp.id, mp);

    const loginMap = new Map<string, LoginEventRecord>();
    for (const le of existing.loginEvents) loginMap.set(le.id, le);
    for (const le of dataset.loginEvents) loginMap.set(le.id, le);

    const imports = [importRecord, ...existing.imports];
    merged = {
      account,
      imports,
      latestImport: importRecord,
      availableCategories: Array.from(catSet),
      followRecords: Array.from(folMap.values()),
      activityRecords: Array.from(actMap.values()).sort((a, b) => b.timestampMs - a.timestampMs),
      conversations: Array.from(convMap.values()).sort((a, b) => b.messageCount - a.messageCount),
      messages: Array.from(msgMap.values()).sort((a, b) => b.timestampMs - a.timestampMs),
      mediaPublished: Array.from(mediaMap.values()).sort((a, b) => b.timestampMs - a.timestampMs),
      loginEvents: Array.from(loginMap.values()).sort((a, b) => b.timestampMs - a.timestampMs),
    };
  } else {
    const prevImports = existing?.imports ?? [];
    merged = {
      account,
      imports: [importRecord, ...prevImports],
      latestImport: importRecord,
      availableCategories: dataset.availableCategories,
      followRecords: dataset.followRecords,
      activityRecords: dataset.activityRecords.sort((a, b) => b.timestampMs - a.timestampMs),
      conversations: dataset.conversations,
      messages: dataset.messages.sort((a, b) => b.timestampMs - a.timestampMs),
      mediaPublished: dataset.mediaPublished.sort((a, b) => b.timestampMs - a.timestampMs),
      loginEvents: dataset.loginEvents,
    };
  }

  const tx = db.transaction([STORE_ACCOUNTS, STORE_DATASETS], 'readwrite');
  tx.objectStore(STORE_ACCOUNTS).put(account);
  tx.objectStore(STORE_DATASETS).put({ accountId: account.id, data: merged });
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to persist dataset'));
  });
}

export async function loadAccountDataset(accountId: string): Promise<LoadedAccountDataset | null> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_DATASETS, 'readonly');
    const row = await txPromise<{ accountId: string; data: LoadedAccountDataset } | undefined>(
      tx.objectStore(STORE_DATASETS).get(accountId)
    );
    return row?.data ?? null;
  } catch {
    return null;
  }
}

export async function resetAllWebData(): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction([STORE_ACCOUNTS, STORE_DATASETS], 'readwrite');
    tx.objectStore(STORE_ACCOUNTS).clear();
    tx.objectStore(STORE_DATASETS).clear();
  } catch {
    // ignore
  }
}

export async function getStorageSummary(): Promise<{
  accounts: number;
  imports: number;
  totalRows: number;
  estimatedBytes: number;
}> {
  const accounts = await listAccounts();
  let imports = 0;
  let totalRows = 0;
  for (const a of accounts) {
    const ds = await loadAccountDataset(a.id);
    if (!ds) continue;
    imports += ds.imports.length;
    totalRows +=
      ds.followRecords.length +
      ds.activityRecords.length +
      ds.messages.length +
      ds.mediaPublished.length;
  }
  return {
    accounts: accounts.length,
    imports,
    totalRows,
    estimatedBytes: totalRows * 220 + imports * 4096,
  };
}
