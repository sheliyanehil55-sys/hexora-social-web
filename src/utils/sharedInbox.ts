const SHARED_DB_NAME = 'hexora_shared_inbox_db';
const SHARED_DB_VERSION = 1;
const SHARED_STORE = 'pending_files';

function openSharedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(SHARED_DB_NAME, SHARED_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARED_STORE)) {
        db.createObjectStore(SHARED_STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open shared inbox'));
  });
}

export async function consumeSharedFiles(): Promise<File[]> {
  try {
    const db = await openSharedDb();
    const rows = await new Promise<Array<{ file: File | Blob; name: string }>>((resolve, reject) => {
      const tx = db.transaction(SHARED_STORE, 'readonly');
      const req = tx.objectStore(SHARED_STORE).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });

    if (rows.length > 0) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(SHARED_STORE, 'readwrite');
        tx.objectStore(SHARED_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
    db.close();

    return rows.map((r) =>
      r.file instanceof File
        ? r.file
        : new File([r.file], r.name || 'instagram-export.zip', {
            type: r.file.type || 'application/zip',
          })
    );
  } catch {
    return [];
  }
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /android|iphone|ipad|ipod|mobile/i.test(ua);
}

export function isAndroidBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent || '');
}
