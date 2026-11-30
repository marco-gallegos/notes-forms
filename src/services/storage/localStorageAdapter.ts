import type { DatabaseBackupEnvelope, ImportMode, ImportResult, ResponseRecord } from '../../engine/schema/types';
import type { StorageAdapter } from './types';

const KEY = 'notes_forms.responses.v1';

function readAll(): ResponseRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(records: ResponseRecord[]) {
  localStorage.setItem(KEY, JSON.stringify(records));
}

export class LocalStorageAdapter implements StorageAdapter {
  kind: 'indexeddb' | 'localstorage' = 'localstorage';

  async init(): Promise<void> {
    // probe write
    const probe = '__notes_forms_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
  }

  async getResponses(formId?: string): Promise<ResponseRecord[]> {
    const all = readAll().sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    return formId ? all.filter(r => r.formId === formId) : all;
  }

  async getResponse(id: string): Promise<ResponseRecord | null> {
    return readAll().find(r => r.id === id) ?? null;
  }

  async saveResponse(record: ResponseRecord): Promise<void> {
    const all = readAll();
    const idx = all.findIndex(r => r.id === record.id);
    if (idx >= 0) all[idx] = record;
    else all.push(record);
    writeAll(all);
  }

  async deleteResponse(id: string): Promise<void> {
    writeAll(readAll().filter(r => r.id !== id));
  }

  async clearAll(): Promise<void> {
    localStorage.removeItem(KEY);
  }

  async exportDatabase(): Promise<DatabaseBackupEnvelope> {
    return {
      kind: 'db-backup',
      exportVersion: 1,
      exportedAt: new Date().toISOString(),
      storageKind: 'localstorage',
      responses: await this.getResponses(),
    };
  }

  async importDatabase(backup: DatabaseBackupEnvelope, mode: ImportMode): Promise<ImportResult> {
    const result: ImportResult = { added: 0, updated: 0, skipped: 0, invalid: 0, errors: [] };
    const incoming = Array.isArray(backup.responses) ? backup.responses : [];
    let all = mode === 'replace' ? [] : readAll();
    const byId = new Map(all.map(r => [r.id, r]));

    for (const rec of incoming) {
      if (!rec || typeof rec !== 'object' || typeof (rec as any).id !== 'string' || typeof (rec as any).formId !== 'string') {
        result.invalid++; continue;
      }
      const record = rec as ResponseRecord;
      const prev = byId.get(record.id);
      if (!prev) {
        all.push(record);
        byId.set(record.id, record);
        result.added++;
      } else if (mode === 'merge') {
        if ((record.updatedAt || '') > (prev.updatedAt || '')) {
          all = all.map(r => r.id === record.id ? record : r);
          byId.set(record.id, record);
          result.updated++;
        } else {
          result.skipped++;
        }
      }
    }
    writeAll(all);
    return result;
  }
}
