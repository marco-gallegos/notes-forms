import { IndexedDbAdapter } from './indexedDbAdapter';
import { LocalStorageAdapter } from './localStorageAdapter';
import type { StorageAdapter } from './types';

let cached: Promise<StorageAdapter> | null = null;

async function canUseIndexedDB(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  try {
    const name = '__notes_forms_probe__';
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore('p', { keyPath: 'k' }); };
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction('p', 'readwrite');
          tx.objectStore('p').put({ k: 1 });
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); reject(tx.error); };
        } catch (e) { db.close(); reject(e); }
      };
    });
    indexedDB.deleteDatabase(name);
    return true;
  } catch {
    return false;
  }
}

export function getStorage(): Promise<StorageAdapter> {
  if (!cached) {
    cached = (async () => {
      if (await canUseIndexedDB()) {
        const adapter = new IndexedDbAdapter();
        await adapter.init();
        return adapter;
      }
      const fallback = new LocalStorageAdapter();
      await fallback.init();
      return fallback;
    })();
  }
  return cached;
}
