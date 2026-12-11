import { MemoryStorage, quotaError } from '@/test/memory-storage';
import { describe, expect, it, vi } from 'vitest';
import { BACKUP_KEY_PREFIX, DATA_KEY } from './storage-schema';
import { setup, validProject, validTask } from './test-helpers';

// Simula a v2 do schema: o envelope v1 salvo precisa ser migrado ao abrir.
vi.mock('./storage-schema', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  CURRENT_SCHEMA_VERSION: 2,
}));
vi.mock('./migrations', () => ({
  migrateEnvelope: (data: object) => ({ ...data, schemaVersion: 2 }),
}));

const raw = JSON.stringify({ schemaVersion: 1, projects: [validProject('p1')], tasks: [] });
const backups = (storage: MemoryStorage) =>
  storage.keys().filter((key) => key.startsWith(BACKUP_KEY_PREFIX));

describe('migração de versão antiga', () => {
  it('regressão #revisao-v1-migracao: guarda o texto bruto antes de regravar e não gera aviso', () => {
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, raw);
    const { db } = setup(storage);

    expect(db.loadReport).toEqual({ status: 'ok' });
    expect(db.isMemoryOnly).toBe(false);
    const [key] = backups(storage);
    expect(storage.getItem(key as string)).toBe(raw);
    expect(JSON.parse(storage.getItem(DATA_KEY) ?? '{}')).toMatchObject({ schemaVersion: 2 });
  });

  it('regressão #revisao-v1-migracao: backup que falha mantém memory-only e preserva a chave de dados', async () => {
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, raw);
    storage.failWith = quotaError();
    storage.failWhen = (key) => key.startsWith(BACKUP_KEY_PREFIX);
    const { db, repositories } = setup(storage);

    await repositories.projects.create({ name: 'Novo' });

    expect(db.loadReport).toEqual({ status: 'memory-only', reason: 'migration-backup-failed' });
    expect(db.isMemoryOnly).toBe(true);
    expect(storage.getItem(DATA_KEY)).toBe(raw);
    expect((await repositories.projects.list()).map((p) => p.id)).toContain('p1');
  });

  it('regressão #revisao-v1-migracao: migração com descartes gera um único backup, com o texto v1 original', () => {
    const v1 = JSON.stringify({
      schemaVersion: 1,
      projects: [validProject('p1'), { id: 'ruim' }],
      tasks: [validTask('t1', 'p1')],
    });
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, v1);
    const { db } = setup(storage);

    expect(db.loadReport).toMatchObject({ status: 'repaired', discardedProjects: 1 });
    expect(backups(storage)).toHaveLength(1);
    expect(storage.getItem(backups(storage)[0] as string)).toBe(v1);
    expect(JSON.parse(storage.getItem(DATA_KEY) ?? '{}')).toMatchObject({ schemaVersion: 2 });
  });

  it('regressão #revisao-v1-memory-only: migration-backup-failed continua memory-only após invalidate', async () => {
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, raw);
    storage.failWith = quotaError();
    storage.failWhen = (key) => key.startsWith(BACKUP_KEY_PREFIX);
    const { db, repositories } = setup(storage);
    void db.loadReport; // força a leitura com o backup falhando

    storage.failWith = null;
    storage.failWhen = null;
    db.invalidate();
    await repositories.projects.create({ name: 'Novo' });

    expect(db.loadReport).toEqual({ status: 'memory-only', reason: 'migration-backup-failed' });
    expect(storage.getItem(DATA_KEY)).toBe(raw);
    expect(backups(storage)).toEqual([]);
  });
});
