import { MemoryStorage } from '@/test/memory-storage';
import { describe, expect, it, vi } from 'vitest';
import { LocalStorageDatabase } from './local-storage-db';
import { BACKUP_KEY_PREFIX, DATA_KEY } from './storage-schema';

vi.mock('./migrations', () => ({
  migrateEnvelope: () => {
    throw new Error('migração quebrada');
  },
}));

describe('LocalStorageDatabase com migração que lança erro', () => {
  it('faz backup, começa vazio e reporta reset', () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify({ schemaVersion: 1, projects: [], tasks: [] });
    storage.setItem(DATA_KEY, raw);
    const db = new LocalStorageDatabase(storage, () => '2026-12-11T10:00:00.000Z');
    expect(db.read().projects).toEqual([]);
    expect(db.loadReport).toEqual({
      status: 'reset',
      backupKey: `${BACKUP_KEY_PREFIX}2026-12-11T10:00:00.000Z`,
    });
  });
});
