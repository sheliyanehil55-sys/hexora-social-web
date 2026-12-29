// Hexora Social local-only Service Worker.
// Intercepts PWA share_target POSTs on-device and stores files directly in
// IndexedDB so ZERO bytes of your Instagram export ever leave your device.

const SHARED_DB_NAME = 'hexora_shared_inbox_db';
const SHARED_DB_VERSION = 1;
const SHARED_STORE = 'pending_files';

function openSharedDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARED_DB_NAME, SHARED_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARED_STORE)) {
        db.createObjectStore(SHARED_STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveSharedFiles(files) {
  const db = await openSharedDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SHARED_STORE, 'readwrite');
    const store = tx.objectStore(SHARED_STORE);
    store.clear();
    for (const file of files) {
      store.add({
        file,
        name: file.name || 'instagram-export.zip',
        size: file.size || 0,
        savedAt: Date.now(),
      });
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const incoming = formData
            .getAll('files')
            .filter((item) => item && typeof item === 'object' && 'size' in item);
          if (incoming.length > 0) {
            await saveSharedFiles(incoming);
            return Response.redirect('/import?shared=1', 303);
          }
          return Response.redirect('/import?shared=empty', 303);
        } catch {
          return Response.redirect('/import?shared=error', 303);
        }
      })()
    );
  }
});
