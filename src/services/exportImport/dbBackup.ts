import type { DatabaseBackupEnvelope } from '../../engine/schema/types';

export function parseDbBackup(data: unknown): DatabaseBackupEnvelope {
  if (!data || typeof data !== 'object') throw new Error('Invalid backup file');
  const env = data as any;
  if (env.kind !== 'db-backup') throw new Error('Not a db-backup file');
  if (!Array.isArray(env.responses)) throw new Error('Backup responses must be an array');
  return {
    kind: 'db-backup',
    exportVersion: 1,
    exportedAt: typeof env.exportedAt === 'string' ? env.exportedAt : new Date().toISOString(),
    storageKind: env.storageKind === 'localstorage' ? 'localstorage' : 'indexeddb',
    responses: env.responses,
  };
}
