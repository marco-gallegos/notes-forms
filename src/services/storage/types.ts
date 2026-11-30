import type { DatabaseBackupEnvelope, ImportMode, ImportResult, ResponseRecord } from '../../engine/schema/types';

export interface StorageAdapter {
  kind: 'indexeddb' | 'localstorage';
  init(): Promise<void>;
  getResponses(formId?: string): Promise<ResponseRecord[]>;
  getResponse(id: string): Promise<ResponseRecord | null>;
  saveResponse(record: ResponseRecord): Promise<void>;
  deleteResponse(id: string): Promise<void>;
  clearAll(): Promise<void>;
  exportDatabase(): Promise<DatabaseBackupEnvelope>;
  importDatabase(backup: DatabaseBackupEnvelope, mode: ImportMode): Promise<ImportResult>;
}
