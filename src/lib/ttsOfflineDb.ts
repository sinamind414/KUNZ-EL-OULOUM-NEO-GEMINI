// src/lib/ttsOfflineDb.ts
// Lightweight persistent IndexedDB cache for dynamically generated Arabic TTS clips.
// Complements the embedded pre-generated MP3 pack so any extra QCM/chat clip
// listened to once stays available 100% offline across reloads on that device.

const DB_NAME = 'kunz_tts_offline_v1';
const STORE_NAME = 'clips';
const DB_VERSION = 1;
const MAX_STORED_CLIPS = 150;

export interface CachedAudioClip {
  hash: string;
  bytes: ArrayBuffer;
  mimeType: string;
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'hash' });
          store.createIndex('savedAt', 'savedAt', { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // Ignore
          }
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

export async function readOfflineTtsClip(
  hash: string,
): Promise<CachedAudioClip | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(hash);
      req.onsuccess = () => {
        const res = req.result as CachedAudioClip | undefined;
        if (res && res.bytes instanceof ArrayBuffer && res.bytes.byteLength >= 64) {
          resolve(res);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeOfflineTtsClip(
  hash: string,
  bytes: ArrayBuffer,
  mimeType: string,
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        hash,
        bytes: bytes.slice(0),
        mimeType,
        savedAt: Date.now(),
      } satisfies CachedAudioClip);

      const countReq = store.count();
      countReq.onsuccess = () => {
        const excess = countReq.result - MAX_STORED_CLIPS;
        if (excess > 0) {
          const idx = store.index('savedAt');
          let removed = 0;
          const cursorReq = idx.openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (cursor && removed < excess) {
              cursor.delete();
              removed++;
              cursor.continue();
            }
          };
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
