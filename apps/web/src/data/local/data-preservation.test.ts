import { MemoryStorage, quotaError } from '@/test/memory-storage';
import { describe, expect, it } from 'vitest';
import { watchStorage } from './watch-storage';
import { BACKUP_KEY_PREFIX, DATA_KEY } from './storage-schema';
import { createLocalRepositories } from './index';
import { setup, validProject, validTask } from './test-helpers';

const backups = (storage: MemoryStorage) =>
  storage.keys().filter((key) => key.startsWith(BACKUP_KEY_PREFIX));

/** Só as chaves de backup passam a falhar por cota; a chave de dados continua gravável. */
function failBackups(storage: MemoryStorage) {
  storage.failWith = quotaError();
  storage.failWhen = (key) => key.startsWith(BACKUP_KEY_PREFIX);
}

const corruptedCases: [string, string][] = [
  ['JSON inválido', '{nao eh json'],
  ['sem schemaVersion', JSON.stringify({ projects: [], tasks: [] })],
  ['envelope fora do schema', JSON.stringify({ schemaVersion: 1, projects: 'oi', tasks: [] })],
  ['array no topo', '[]'],
  ['schemaVersion 0', JSON.stringify({ schemaVersion: 0, projects: [], tasks: [] })],
];

const repairableRaw = JSON.stringify({
  schemaVersion: 1,
  projects: [validProject('p1'), { id: 'ruim' }],
  tasks: [validTask('t1', 'p1'), validTask('t2', 'fantasma')],
});

function open(raw: string) {
  const storage = new MemoryStorage();
  storage.setItem(DATA_KEY, raw);
  return setup(storage);
}

describe('política de dados: nunca gravar por cima do que não tem cópia', () => {
  it.each(corruptedCases)(
    'regressão #revisao-v1-backup: %s com backup que falha fica em memory-only e preserva a chave de dados',
    async (_name, raw) => {
      const { storage, db, repositories } = open(raw);
      failBackups(storage);

      const created = await repositories.projects.create({ name: 'Novo' });

      expect(storage.getItem(DATA_KEY)).toBe(raw);
      expect(db.loadReport).toEqual({ status: 'reset', backupKey: null });
      expect(db.isMemoryOnly).toBe(true);
      expect((await repositories.projects.list()).map((p) => p.id)).toEqual([created.id]);
    },
  );

  it('reset com backup confirmado grava normalmente', async () => {
    const raw = '{lixo';
    const { storage, db, repositories } = open(raw);

    await repositories.projects.create({ name: 'Novo' });

    expect(db.isMemoryOnly).toBe(false);
    const [key] = backups(storage);
    expect(storage.getItem(key as string)).toBe(raw);
    expect(storage.getItem(DATA_KEY)).not.toBe(raw);
  });

  it('regressão #reset-backup-repetido: abrir duas vezes dados corrompidos gera um único backup', () => {
    const raw = '{lixo';
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, raw);

    void setup(storage).db.loadReport;
    // Relógio diferente: com a mesma chave o segundo backup só sobrescreveria o primeiro.
    const second = createLocalRepositories({ storage, now: () => '2030-01-01T00:00:00.000Z' }).db;

    expect(second.loadReport).toEqual({ status: 'ok' });
    expect(backups(storage)).toHaveLength(1);
    expect(storage.getItem(backups(storage)[0] as string)).toBe(raw);
  });

  it('regressão #revisao-v1-future-version: nunca faz backup nem grava, mesmo com storage saudável', async () => {
    const raw = JSON.stringify({ schemaVersion: 99, projects: [], tasks: [] });
    const { storage, db, repositories } = open(raw);

    await repositories.projects.create({ name: 'Novo' });

    expect(storage.getItem(DATA_KEY)).toBe(raw);
    expect(backups(storage)).toEqual([]);
    expect(db.loadReport).toEqual({ status: 'future-version' });
    expect(db.isMemoryOnly).toBe(true);
  });

  it('regressão #revisao-v1-reparo: backup que falha mantém o envelope reparado só em memória', async () => {
    const { storage, db, repositories } = open(repairableRaw);
    failBackups(storage);

    await repositories.projects.create({ name: 'Novo' });

    expect(storage.getItem(DATA_KEY)).toBe(repairableRaw);
    expect(db.loadReport).toEqual({
      status: 'repaired',
      backupKey: null,
      discardedProjects: 1,
      discardedTasks: 0,
      orphanTasks: 1,
    });
    expect(db.isMemoryOnly).toBe(true);
    expect((await repositories.projects.list()).map((p) => p.name)).toContain('Projeto p1');
  });

  it('regressão #revisao-v1-reparo: guarda o texto bruto antes de regravar o envelope reparado', () => {
    const { storage, db } = open(repairableRaw);

    const report = db.loadReport;

    expect(report.status === 'repaired' && report.backupKey).toBe(
      `${BACKUP_KEY_PREFIX}2026-12-11T10:00:00.000Z`,
    );
    expect(db.isMemoryOnly).toBe(false);
    const [key] = backups(storage);
    expect(storage.getItem(key as string)).toBe(repairableRaw);
    expect(storage.getItem(DATA_KEY)).not.toBe(repairableRaw);
  });
});

describe('memory-only é permanente na instância', () => {
  const cases: [string, (storage: MemoryStorage) => void, string][] = [
    [
      'leitura que lança',
      (storage) => {
        storage.failReads = new Error('SecurityError');
      },
      JSON.stringify({ schemaVersion: 1, projects: [validProject('p1')], tasks: [] }),
    ],
    ['reset sem backup', failBackups, '{lixo'],
    ['reparo sem backup', failBackups, repairableRaw],
    [
      'future-version',
      () => undefined,
      JSON.stringify({ schemaVersion: 9, projects: [], tasks: [] }),
    ],
  ];

  it.each(cases)(
    'regressão #revisao-v1-memory-only: %s, invalidate com o storage já funcionando não faz a próxima mutação gravar',
    async (_name, breakStorage, raw) => {
      const { storage, db, repositories } = open(raw);
      breakStorage(storage);
      // O relatório é carregado sob demanda: ler aqui força a leitura com o storage ainda quebrado.
      // Sem isso, invalidate() chegaria antes do primeiro load e a falha nunca aconteceria.
      void db.loadReport;

      storage.failReads = null;
      storage.failWith = null;
      storage.failWhen = null;
      db.invalidate();
      await repositories.projects.create({ name: 'Novo' });

      expect(storage.getItem(DATA_KEY)).toBe(raw);
      expect(backups(storage)).toEqual([]);
      expect(db.isMemoryOnly).toBe(true);
    },
  );

  it('regressão #revisao-v1-memory-only: o evento storage de outra aba também não reativa a gravação', async () => {
    const raw = JSON.stringify({ schemaVersion: 1, projects: [validProject('p1')], tasks: [] });
    const { storage, db, repositories } = open(raw);
    storage.failReads = new Error('SecurityError');
    void db.loadReport; // força a leitura com o storage quebrado
    storage.failReads = null;

    const stop = watchStorage(db, () => undefined);
    window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    await repositories.projects.create({ name: 'Novo' });
    stop();

    expect(storage.getItem(DATA_KEY)).toBe(raw);
  });
});
