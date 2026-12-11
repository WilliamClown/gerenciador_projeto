import { MemoryStorage, quotaError } from '@/test/memory-storage';
import { describe, expect, it } from 'vitest';
import { StorageQuotaError, StorageUnavailableError } from '../errors';
import { LocalStorageDatabase } from './local-storage-db';
import { sanitizeEnvelope } from './sanitize-envelope';
import { BACKUP_KEY_PREFIX, DATA_KEY } from './storage-schema';
import { reload, saved, setup, validProject, validTask } from './test-helpers';

const now = () => '2026-12-11T10:00:00.000Z';
const make = (storage = new MemoryStorage()) => ({
  storage,
  db: new LocalStorageDatabase(storage, now),
});
/** Envelope válido e tipado, montado pelo mesmo caminho que valida dados lidos. */
const withProject = () => sanitizeEnvelope([validProject('p1')], []).envelope;
const backups = (storage: MemoryStorage) =>
  storage.keys().filter((key) => key.startsWith(BACKUP_KEY_PREFIX));

describe('LocalStorageDatabase - leitura', () => {
  it('chave ausente dá envelope vazio da versão atual', () => {
    const { db } = make();
    expect(db.read()).toEqual({ schemaVersion: 1, projects: [], tasks: [] });
    expect(db.loadReport).toEqual({ status: 'ok' });
  });

  it('lê dados válidos', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      DATA_KEY,
      JSON.stringify({
        schemaVersion: 1,
        projects: [validProject('p1')],
        tasks: [validTask('t1', 'p1')],
      }),
    );
    const { db } = make(storage);
    expect(db.read().projects).toHaveLength(1);
    expect(db.read().tasks).toHaveLength(1);
    expect(db.loadReport.status).toBe('ok');
  });

  it.each([
    ['JSON inválido', '{nao eh json'],
    ['sem schemaVersion', JSON.stringify({ projects: [], tasks: [] })],
    ['schemaVersion não numérico', JSON.stringify({ schemaVersion: 'x', projects: [], tasks: [] })],
    ['envelope fora do schema', JSON.stringify({ schemaVersion: 1, projects: 'oi', tasks: [] })],
    ['array no topo', '[]'],
  ])('%s: faz backup, começa vazio e reporta reset', (_name, raw) => {
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, raw);
    const { db } = make(storage);
    expect(db.read()).toEqual({ schemaVersion: 1, projects: [], tasks: [] });
    const report = db.loadReport;
    expect(report.status).toBe('reset');
    const [key] = backups(storage);
    expect(key).toBe(`${BACKUP_KEY_PREFIX}2026-12-11T10:00:00.000Z`);
    expect(storage.getItem(key as string)).toBe(raw);
    // Com a cópia garantida, o envelope vazio entra já na abertura (evita novo backup a cada abertura).
    expect(JSON.parse(storage.getItem(DATA_KEY) as string)).toEqual(db.read());
  });

  it('versão mais nova: começa vazio em memory-only, sem backup', () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify({ schemaVersion: 99, projects: [], tasks: [] });
    storage.setItem(DATA_KEY, raw);
    const { db } = make(storage);
    expect(db.read().projects).toEqual([]);
    expect(db.loadReport).toEqual({ status: 'future-version' });
    expect(db.isMemoryOnly).toBe(true);
    expect(backups(storage)).toEqual([]);
  });

  it('schemaVersion 0 (inválido) vira reset', () => {
    // Versão 0 é inválida pelo schema; usa envelope da versão 1 com falta de migração impossível:
    // aqui forçamos pela via de versão inexistente (schemaVersion 1 sem migrações pendentes não falha).
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, JSON.stringify({ schemaVersion: 0, projects: [], tasks: [] }));
    const { db } = make(storage);
    expect(db.loadReport.status).toBe('reset');
  });

  it('descarta itens inválidos, duplicados e tarefas órfãs e reporta repaired', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      DATA_KEY,
      JSON.stringify({
        schemaVersion: 1,
        projects: [validProject('p1'), { id: 'p2' }, validProject('p1')],
        tasks: [
          validTask('t1', 'p1'),
          validTask('t2', 'p1', { status: 'blocked' }),
          validTask('t3', 'fantasma'),
          validTask('t1', 'p1'),
        ],
      }),
    );
    const { db } = make(storage);
    expect(db.read().projects.map((p) => p.id)).toEqual(['p1']);
    expect(db.read().tasks.map((t) => t.id)).toEqual(['t1']);
    expect(db.loadReport).toEqual({
      status: 'repaired',
      backupKey: `${BACKUP_KEY_PREFIX}2026-12-11T10:00:00.000Z`,
      discardedProjects: 2,
      discardedTasks: 2,
      orphanTasks: 1,
    });
    expect(saved(storage).tasks).toHaveLength(1); // reparo regravado
    expect(backups(storage)).toHaveLength(1); // texto bruto guardado antes de regravar
  });

  it('reparo com backup guardado ainda abre o app se a regravação falhar', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      DATA_KEY,
      JSON.stringify({ schemaVersion: 1, projects: [{ id: 'ruim' }], tasks: [] }),
    );
    storage.failWith = quotaError();
    storage.failWhen = (key) => key === DATA_KEY;
    const { db } = make(storage);
    expect(db.read().projects).toEqual([]);
    expect(db.loadReport.status).toBe('repaired');
    expect(db.isMemoryOnly).toBe(false); // a cópia existe: tenta regravar na próxima mutação
  });

  it('storage que lança na leitura entra em memory-only com envelope vazio', () => {
    const storage = new MemoryStorage();
    storage.failReads = new Error('SecurityError');
    const { db } = make(storage);
    expect(db.read().projects).toEqual([]);
    expect(db.loadReport).toEqual({ status: 'memory-only', reason: 'storage-unavailable' });
    expect(db.isMemoryOnly).toBe(true);
  });

  it('regressão #leitura-sobrescreve: leitura que lança não sobrescreve os dados salvos', async () => {
    const storage = new MemoryStorage();
    storage.setItem(
      DATA_KEY,
      JSON.stringify({ schemaVersion: 1, projects: [validProject('p1')], tasks: [] }),
    );
    const original = storage.getItem(DATA_KEY);

    storage.failReads = new Error('falha transitória');
    const { repositories } = setup(storage);
    const created = await repositories.projects.create({ name: 'Novo' });
    storage.failReads = null;

    expect(storage.getItem(DATA_KEY)).toBe(original);
    // na sessão em memória o projeto novo continua visível.
    expect((await repositories.projects.list()).map((p) => p.id)).toContain(created.id);
    // e ao recarregar os dados bons ainda estão lá.
    expect((await reload(storage).repositories.projects.list()).map((p) => p.id)).toEqual(['p1']);
  });

  it('backup que falha por cota não impede o app', () => {
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, 'lixo');
    storage.failWith = quotaError();
    const { db } = make(storage);
    expect(db.loadReport).toEqual({ status: 'reset', backupKey: null });
    expect(db.isMemoryOnly).toBe(true);
  });
});

describe('LocalStorageDatabase - escrita', () => {
  it('grava e mantém o cache', () => {
    const { db, storage } = make();
    db.write(withProject());
    expect(saved(storage).projects).toHaveLength(1);
    expect(db.read().projects).toHaveLength(1);
  });

  it('cota excedida lança StorageQuotaError e não altera o cache', () => {
    const { db, storage } = make();
    db.read();
    storage.failWith = quotaError();
    expect(() => db.write(withProject())).toThrow(StorageQuotaError);
    expect(db.read().projects).toEqual([]);
  });

  it('outra falha lança StorageUnavailableError', () => {
    const { db, storage } = make();
    storage.failWith = new Error('SecurityError');
    expect(() => db.write({ schemaVersion: 1, projects: [], tasks: [] })).toThrow(
      StorageUnavailableError,
    );
  });

  it('invalidate volta a ler do storage', () => {
    const { db, storage } = make();
    db.read();
    storage.setItem(
      DATA_KEY,
      JSON.stringify({ schemaVersion: 1, projects: [validProject('p1')], tasks: [] }),
    );
    expect(db.read().projects).toHaveLength(0);
    db.invalidate();
    expect(db.read().projects).toHaveLength(1);
  });
});
