import type { DatabaseBackupEnvelope, ImportMode, ImportResult, ResponseRecord } from '../../engine/schema/types';
import type { StorageAdapter } from './types';

const DB_NAME = 'notes_forms_db';
const DB_VERSION = 1;
const STORE = 'responses';

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export class IndexedDbAdapter implements StorageAdapter {
  kind: 'indexeddb' | 'localstorage' = 'indexeddb';
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    if (this.db) return;
    this.db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('by_formId', 'formId', { unique: false });
          store.createIndex('by_updatedAt', 'updatedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
  }

  private getDb(): IDBDatabase {
    if (!this.db) throw new Error('IndexedDB not initialized');
    return this.db;
  }

  async getResponses(formId?: string): Promise<ResponseRecord[]> {
    await this.init();
    const db = this.getDb();
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    let records: ResponseRecord[];
    if (formId) {
      const idx = store.index('by_formId');
      records = await reqToPromise(idx.getAll(formId));
    } else {
      records = await reqToPromise(store.getAll());
    }
    await txDone(tx);
    return records.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }

  async getResponse(id: string): Promise<ResponseRecord | null> {
    await this.init();
    const tx = this.getDb().transaction(STORE, 'readonly');
    const rec = await reqToPromise(tx.objectStore(STORE).get(id));
    await txDone(tx);
    return rec ?? null;
  }

  async saveResponse(record: ResponseRecord): Promise<void> {
    await this.init();
    const tx = this.getDb().transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    await txDone(tx);
  }

  async deleteResponse(id: string): Promise<void> {
    await this.init();
    const tx = this.getDb().transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    await txDone(tx);
  }

  async clearAll(): Promise<void> {
    await this.init();
    const tx = this.getDb().transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    await txDone(tx);
  }

  async exportDatabase(): Promise<DatabaseBackupEnvelope> {
    const responses = await this.getResponses();
    return {
      kind: 'db-backup',
      exportVersion: 1,
      exportedAt: new Date().toISOString(),
      storageKind: this.kind,
      responses,
    };
  }

  async importDatabase(backup: DatabaseBackupEnvelope, mode: ImportMode): Promise<ImportResult> {
    await this.init();
    const result: ImportResult = { added: 0, updated: 0, skipped: 0, invalid: 0, errors: [] };
    const incoming = Array.isArray(backup.responses) ? backup.responses : [];
    if (mode === 'replace') {
      await this.clearAll();
    }
    const existing = mode === 'merge' ? await this.getResponses() : [];
    const byId = new Map(existing.map(r => [r.id, r]));

    const db = this.getDb();
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    for (const rec of incoming) {
      if (!rec || typeof rec !== 'object' || typeof (rec as any).id !== 'string' || typeof (rec as any).formId !== 'string') {
        result.invalid++;
        continue;
      }
      const record = rec as ResponseRecord;
      const prev = byId.get(record.id);
      if (!prev) {
        store.put(record);
        result.added++;
      } else if (mode === 'merge') {
        if ((record.updatedAt || '') > (prev.updatedAt || '')) {
          store.put(record);
          result.updated++;
        } else {
          result.skipped++;
        }
      }
    }
    await txDone(tx);
    return result;
  }
}
