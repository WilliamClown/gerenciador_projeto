import { describe, expect, it } from 'vitest';
import { MemoryStorage, quotaError } from '@/test/memory-storage';
import { NotFoundError, StorageQuotaError, StorageUnavailableError } from '../errors';
import { createLocalRepositories } from './index';
import { reload, saved, setup } from './test-helpers';

const tabWithPrefix = (storage: MemoryStorage, prefix: string) => {
  let n = 0;
  return createLocalRepositories({ storage, createId: () => `${prefix}-${++n}` });
};

describe('repositórios - casos de borda', () => {
  it('lista vazia quando não há nada salvo', async () => {
    const { repositories } = setup();
    expect(await repositories.projects.list()).toEqual([]);
    expect(await repositories.tasks.list()).toEqual([]);
    expect(await repositories.tasks.list({ projectId: 'nao-existe' })).toEqual([]);
  });

  it('criações simultâneas não perdem dados nem repetem posição', async () => {
    const { repositories } = setup();
    const project = await repositories.projects.create({ name: 'P' });
    await Promise.all(
      ['a', 'b', 'c', 'd'].map((title) =>
        repositories.tasks.create({ projectId: project.id, title }),
      ),
    );
    const tasks = await repositories.tasks.list({ projectId: project.id });
    expect(tasks.map((t) => t.title)).toEqual(['a', 'b', 'c', 'd']);
    expect(new Set(tasks.map((t) => t.position)).size).toBe(4);
  });

  it('excluir um projeto em cascata não toca em projetos nem tarefas de outros', async () => {
    const { repositories, storage } = setup();
    const a = await repositories.projects.create({ name: 'A' });
    const b = await repositories.projects.create({ name: 'B' });
    await repositories.tasks.create({ projectId: a.id, title: 'a1' });
    await repositories.tasks.create({ projectId: a.id, title: 'a2', status: 'done' });
    await repositories.tasks.create({ projectId: b.id, title: 'b1' });

    await repositories.projects.remove(a.id);

    expect(saved(storage).tasks).toHaveLength(1);
    expect((await repositories.tasks.list()).map((t) => t.title)).toEqual(['b1']);
    expect(await repositories.tasks.list({ projectId: a.id })).toEqual([]);
    expect((await reload(storage).repositories.projects.list()).map((p) => p.name)).toEqual(['B']);
  });

  it('depois de excluir o projeto, criar tarefa nele falha com NotFoundError', async () => {
    const { repositories } = setup();
    const project = await repositories.projects.create({ name: 'P' });
    await repositories.projects.remove(project.id);
    await expect(
      repositories.tasks.create({ projectId: project.id, title: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('excluir a mesma tarefa duas vezes: a segunda lança NotFoundError', async () => {
    const { repositories } = setup();
    const project = await repositories.projects.create({ name: 'P' });
    const task = await repositories.tasks.create({ projectId: project.id, title: 'x' });
    await repositories.tasks.remove(task.id);
    await expect(repositories.tasks.remove(task.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('cota excedida em update, remove e create de tarefa não altera o que já estava salvo', async () => {
    const { repositories, storage } = setup();
    const project = await repositories.projects.create({ name: 'P' });
    const task = await repositories.tasks.create({ projectId: project.id, title: 'x' });
    const before = storage.getItem('gerenciador-projeto:data');

    storage.failWith = quotaError();
    await expect(repositories.tasks.update(task.id, { title: 'y' })).rejects.toBeInstanceOf(
      StorageQuotaError,
    );
    await expect(repositories.tasks.remove(task.id)).rejects.toBeInstanceOf(StorageQuotaError);
    await expect(repositories.projects.remove(project.id)).rejects.toBeInstanceOf(
      StorageQuotaError,
    );
    await expect(
      repositories.tasks.create({ projectId: project.id, title: 'z' }),
    ).rejects.toBeInstanceOf(StorageQuotaError);

    expect(storage.getItem('gerenciador-projeto:data')).toBe(before);
    expect((await repositories.tasks.getById(task.id))?.title).toBe('x');
    expect(await repositories.projects.getById(project.id)).not.toBeNull();
  });

  it('storage indisponível na gravação lança StorageUnavailableError e mantém os dados em memória', async () => {
    const { repositories, storage } = setup();
    const project = await repositories.projects.create({ name: 'P' });
    storage.failWith = new Error('SecurityError');
    await expect(repositories.projects.update(project.id, { name: 'Q' })).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
    expect((await repositories.projects.getById(project.id))?.name).toBe('P');
  });

  it('depois que a cota volta, a mesma operação funciona', async () => {
    const { repositories, storage } = setup();
    const project = await repositories.projects.create({ name: 'P' });
    storage.failWith = quotaError();
    await expect(repositories.projects.update(project.id, { name: 'Q' })).rejects.toBeDefined();
    storage.failWith = null;
    await repositories.projects.update(project.id, { name: 'Q' });
    expect((await reload(storage).repositories.projects.getById(project.id))?.name).toBe('Q');
  });

  describe('múltiplas abas', () => {
    it('após invalidate, o banco enxerga a escrita da outra aba e a próxima escrita a preserva', async () => {
      const storage = new MemoryStorage();
      const tabA = tabWithPrefix(storage, 'a');
      const tabB = tabWithPrefix(storage, 'b');
      await tabA.repositories.projects.create({ name: 'da aba A' });
      await tabB.repositories.projects.list(); // B já carregou o cache

      await tabA.repositories.projects.create({ name: 'outra da A' });
      tabB.db.invalidate(); // o que o evento `storage` dispara
      await tabB.repositories.projects.create({ name: 'da aba B' });

      const names = (await reload(storage).repositories.projects.list()).map((p) => p.name).sort();
      expect(names).toEqual(['da aba A', 'da aba B', 'outra da A']);
    });

    it('sem invalidate o cache fica velho: documenta por que o listener de `storage` existe', async () => {
      const storage = new MemoryStorage();
      const tabA = tabWithPrefix(storage, 'a');
      const tabB = tabWithPrefix(storage, 'b');
      await tabB.repositories.projects.list();
      await tabA.repositories.projects.create({ name: 'da aba A' });
      expect(await tabB.repositories.projects.list()).toEqual([]);
    });

    it('a outra aba apagou tudo (storage.clear): invalidate leva a lista a vazio', async () => {
      const storage = new MemoryStorage();
      const tab = setup(storage);
      await tab.repositories.projects.create({ name: 'P' });
      storage.clear();
      tab.db.invalidate();
      expect(await tab.repositories.projects.list()).toEqual([]);
    });
  });

  describe('move - bordas', () => {
    it('mover a única tarefa da coluna para outra deixa a origem vazia', async () => {
      const { repositories } = setup();
      const p = await repositories.projects.create({ name: 'P' });
      const t = await repositories.tasks.create({ projectId: p.id, title: 'x' });
      await repositories.tasks.move(t.id, { status: 'done', index: 0 });
      const tasks = await repositories.tasks.list({ projectId: p.id });
      expect(tasks.map((x) => x.status)).toEqual(['done']);
    });

    it('índice enorme vai para o fim sem lançar', async () => {
      const { repositories } = setup();
      const p = await repositories.projects.create({ name: 'P' });
      const a = await repositories.tasks.create({ projectId: p.id, title: 'a' });
      await repositories.tasks.create({ projectId: p.id, title: 'b' });
      await repositories.tasks.move(a.id, { status: 'todo', index: 9999 });
      expect((await repositories.tasks.list()).map((t) => t.title)).toEqual(['b', 'a']);
    });

    it('cota excedida em move não altera a posição salva', async () => {
      const { repositories, storage } = setup();
      const p = await repositories.projects.create({ name: 'P' });
      const a = await repositories.tasks.create({ projectId: p.id, title: 'a' });
      storage.failWith = quotaError();
      await expect(
        repositories.tasks.move(a.id, { status: 'done', index: 0 }),
      ).rejects.toBeInstanceOf(StorageQuotaError);
      expect((await repositories.tasks.getById(a.id))?.status).toBe('todo');
    });
  });
});
