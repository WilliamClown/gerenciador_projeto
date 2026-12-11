import { MemoryStorage, quotaError } from '@/test/memory-storage';
import type { Repositories } from '../repositories';
import { describe, expect, it } from 'vitest';
import { NotFoundError, StorageQuotaError, ValidationError } from '../errors';
import { DATA_KEY } from './storage-schema';
import { reload, setup, validProject, validTask } from './test-helpers';

async function titles(
  repos: Repositories,
  projectId: string,
  status: 'todo' | 'in_progress' | 'done',
) {
  const tasks = await repos.tasks.list({ projectId });
  return tasks.filter((t) => t.status === status).map((t) => t.title);
}

describe('ProjectRepository', () => {
  it('cria com padrões, gera id e datas', async () => {
    const { repositories } = setup();
    const project = await repositories.projects.create({ name: '  Site  ' });
    expect(project).toMatchObject({
      id: 'id-1',
      name: 'Site',
      description: '',
      color: 'blue',
      status: 'active',
      dueDate: null,
    });
    expect(project.createdAt).toBe(project.updatedAt);
  });

  it('valida a entrada com ValidationError', async () => {
    const { repositories } = setup();
    await expect(repositories.projects.create({ name: '  ' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    const project = await repositories.projects.create({ name: 'ok' });
    await expect(
      // @ts-expect-error cor fora da paleta: entrada inválida de propósito.
      repositories.projects.update(project.id, { color: 'neon' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('sobrevive à recriação dos repositórios (reload)', async () => {
    const first = setup();
    await first.repositories.projects.create({ name: 'Persistente', color: 'teal' });
    const second = reload(first.storage);
    const list = await second.repositories.projects.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: 'Persistente', color: 'teal' });
  });

  it('lista por updatedAt desc e getById retorna null se inexistente', async () => {
    const { repositories } = setup();
    const a = await repositories.projects.create({ name: 'A' });
    const b = await repositories.projects.create({ name: 'B' });
    await repositories.projects.update(a.id, { name: 'A2' });
    expect((await repositories.projects.list()).map((p) => p.name)).toEqual(['A2', 'B']);
    expect(await repositories.projects.getById(b.id)).toMatchObject({ name: 'B' });
    expect(await repositories.projects.getById('nada')).toBeNull();
  });

  it('update aplica patch, ignora undefined e atualiza updatedAt', async () => {
    const { repositories } = setup();
    const p = await repositories.projects.create({ name: 'A', description: 'd' });
    const updated = await repositories.projects.update(p.id, {
      name: 'B',
      description: undefined,
      dueDate: '2026-12-31',
    });
    expect(updated).toMatchObject({ name: 'B', description: 'd', dueDate: '2026-12-31' });
    expect(updated.updatedAt > p.updatedAt).toBe(true);
    expect(updated.createdAt).toBe(p.createdAt);
  });

  it('update e remove de id inexistente lançam NotFoundError', async () => {
    const { repositories } = setup();
    await expect(repositories.projects.update('x', { name: 'a' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(repositories.projects.remove('x')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('remove apaga o projeto e suas tarefas, preservando as de outros projetos', async () => {
    const { repositories, storage } = setup();
    const a = await repositories.projects.create({ name: 'A' });
    const b = await repositories.projects.create({ name: 'B' });
    await repositories.tasks.create({ projectId: a.id, title: 'a1' });
    await repositories.tasks.create({ projectId: b.id, title: 'b1' });
    await repositories.projects.remove(a.id);
    const after = reload(storage).repositories;
    expect((await after.projects.list()).map((p) => p.id)).toEqual([b.id]);
    expect((await after.tasks.list()).map((t) => t.title)).toEqual(['b1']);
  });

  it('cota excedida na criação lança StorageQuotaError e não altera dados', async () => {
    const { repositories, storage } = setup();
    storage.failWith = quotaError();
    await expect(repositories.projects.create({ name: 'A' })).rejects.toBeInstanceOf(
      StorageQuotaError,
    );
    expect(await repositories.projects.list()).toEqual([]);
  });
});

describe('TaskRepository', () => {
  async function withProject() {
    const ctx = setup();
    const project = await ctx.repositories.projects.create({ name: 'P' });
    return { ...ctx, project, tasks: ctx.repositories.tasks };
  }

  it('cria no fim da coluna com padrões', async () => {
    const { tasks, project } = await withProject();
    const a = await tasks.create({ projectId: project.id, title: 'a' });
    const b = await tasks.create({ projectId: project.id, title: 'b' });
    expect(a).toMatchObject({ status: 'todo', priority: 'medium', dueDate: null, description: '' });
    expect(a.position).toBe(0);
    expect(b.position).toBe(1);
    const c = await tasks.create({ projectId: project.id, title: 'c', status: 'done' });
    expect(c.position).toBe(0);
  });

  it('exige projeto existente e título válido', async () => {
    const { tasks } = await withProject();
    await expect(tasks.create({ projectId: 'nada', title: 'a' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(tasks.create({ projectId: 'nada', title: '' })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('list filtra por projeto e ordena por status e position', async () => {
    const { tasks, project, repositories } = await withProject();
    const other = await repositories.projects.create({ name: 'Q' });
    await tasks.create({ projectId: project.id, title: 'done1', status: 'done' });
    await tasks.create({ projectId: project.id, title: 'todo1' });
    await tasks.create({ projectId: project.id, title: 'doing1', status: 'in_progress' });
    await tasks.create({ projectId: other.id, title: 'outro' });
    expect((await tasks.list({ projectId: project.id })).map((t) => t.title)).toEqual([
      'todo1',
      'doing1',
      'done1',
    ]);
    expect(await tasks.list()).toHaveLength(4);
  });

  it('getById, update e remove', async () => {
    const { tasks, project } = await withProject();
    const t = await tasks.create({ projectId: project.id, title: 'a' });
    expect(await tasks.getById(t.id)).toMatchObject({ title: 'a' });
    expect(await tasks.getById('x')).toBeNull();
    const updated = await tasks.update(t.id, {
      title: 'b',
      priority: 'high',
      dueDate: '2026-12-20',
    });
    expect(updated).toMatchObject({ title: 'b', priority: 'high', dueDate: '2026-12-20' });
    await tasks.remove(t.id);
    expect(await tasks.list()).toEqual([]);
  });

  it('update não muda status nem position', async () => {
    const { tasks, project } = await withProject();
    const t = await tasks.create({ projectId: project.id, title: 'a' });
    // @ts-expect-error status e position não fazem parte de UpdateTaskInput: o repositório os ignora.
    const updated = await tasks.update(t.id, { status: 'done', position: 9 });
    expect(updated).toMatchObject({ status: 'todo', position: 0 });
  });

  it('update, move e remove inexistentes lançam NotFoundError', async () => {
    const { tasks } = await withProject();
    await expect(tasks.update('x', { title: 'a' })).rejects.toBeInstanceOf(NotFoundError);
    await expect(tasks.move('x', { status: 'done', index: 0 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(tasks.remove('x')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('persiste entre recargas', async () => {
    const { tasks, project, storage } = await withProject();
    await tasks.create({ projectId: project.id, title: 'a' });
    expect((await reload(storage).repositories.tasks.list()).map((t) => t.title)).toEqual(['a']);
  });

  describe('move', () => {
    async function board() {
      const ctx = await withProject();
      const [a, b, c] = [
        await ctx.tasks.create({ projectId: ctx.project.id, title: 'a' }),
        await ctx.tasks.create({ projectId: ctx.project.id, title: 'b' }),
        await ctx.tasks.create({ projectId: ctx.project.id, title: 'c' }),
      ] as const;
      return { ...ctx, a, b, c };
    }

    it('reordena para o início, meio e fim da mesma coluna', async () => {
      const { repositories, project, tasks, a, b, c } = await board();
      await tasks.move(c.id, { status: 'todo', index: 0 });
      expect(await titles(repositories, project.id, 'todo')).toEqual(['c', 'a', 'b']);
      await tasks.move(c.id, { status: 'todo', index: 1 });
      expect(await titles(repositories, project.id, 'todo')).toEqual(['a', 'c', 'b']);
      await tasks.move(a.id, { status: 'todo', index: 2 });
      expect(await titles(repositories, project.id, 'todo')).toEqual(['c', 'b', 'a']);
      await tasks.move(b.id, { status: 'todo', index: 99 });
      expect(await titles(repositories, project.id, 'todo')).toEqual(['c', 'a', 'b']);
    });

    it('move para coluna vazia e para outra coluna com posição', async () => {
      const { repositories, project, tasks, a, b, c } = await board();
      const moved = await tasks.move(a.id, { status: 'in_progress', index: 0 });
      expect(moved).toMatchObject({ status: 'in_progress', position: 0 });
      await tasks.move(b.id, { status: 'in_progress', index: 0 });
      await tasks.move(c.id, { status: 'in_progress', index: 1 });
      expect(await titles(repositories, project.id, 'in_progress')).toEqual(['b', 'c', 'a']);
      expect(await titles(repositories, project.id, 'todo')).toEqual([]);
    });

    it('mover para o mesmo lugar mantém a ordem', async () => {
      const { repositories, project, tasks, b } = await board();
      await tasks.move(b.id, { status: 'todo', index: 1 });
      expect(await titles(repositories, project.id, 'todo')).toEqual(['a', 'b', 'c']);
    });

    it('não mexe em tarefas de outro projeto', async () => {
      const { repositories, tasks, a } = await board();
      const other = await repositories.projects.create({ name: 'Outro' });
      const x = await tasks.create({ projectId: other.id, title: 'x' });
      await tasks.move(a.id, { status: 'done', index: 0 });
      expect(await tasks.getById(x.id)).toMatchObject({ status: 'todo', position: 0 });
    });

    it('renumera a coluna quando os vizinhos ficam a menos de 1e-6', async () => {
      const { repositories, project, tasks, a, b, c } = await board();
      // Insere repetidamente entre as duas primeiras até esgotar a precisão.
      for (let i = 0; i < 25; i += 1) {
        await tasks.move(c.id, { status: 'todo', index: 1 });
        await tasks.move(b.id, { status: 'todo', index: 1 });
      }
      const column = (await repositories.tasks.list({ projectId: project.id })).filter(
        (t) => t.status === 'todo',
      );
      const positions = column.map((t) => t.position);
      expect(positions).toEqual([...positions].sort((x, y) => x - y));
      expect(
        Math.min(...positions.slice(1).map((p, i) => p - (positions[i] as number))),
      ).toBeGreaterThanOrEqual(1e-6);
      expect(column[0]?.id).toBe(a.id);
    });

    it('renumera 0, 1, 2... quando os vizinhos já estão colados', async () => {
      const storage = new MemoryStorage();
      storage.setItem(
        DATA_KEY,
        JSON.stringify({
          schemaVersion: 1,
          projects: [validProject('p1')],
          tasks: [
            validTask('a', 'p1', { position: 0 }),
            validTask('b', 'p1', { position: 1e-7 }),
            validTask('c', 'p1', { position: 5 }),
          ],
        }),
      );
      const { repositories } = setup(storage);
      await repositories.tasks.move('c', { status: 'todo', index: 1 });
      const list = await repositories.tasks.list();
      expect(list.map((t) => [t.id, t.position])).toEqual([
        ['a', 0],
        ['c', 1],
        ['b', 2],
      ]);
    });

    it('valida o índice', async () => {
      const { tasks, a } = await board();
      await expect(tasks.move(a.id, { status: 'done', index: -1 })).rejects.toBeInstanceOf(
        ValidationError,
      );
    });

    it('persiste a nova ordem após recarregar', async () => {
      const { storage, project, tasks, c } = await board();
      await tasks.move(c.id, { status: 'done', index: 0 });
      const after = reload(storage).repositories;
      expect(await titles(after, project.id, 'done')).toEqual(['c']);
    });
  });
});

describe('StorageQuota em tarefas', () => {
  it('propaga StorageQuotaError em move', async () => {
    const storage = new MemoryStorage();
    const { repositories } = setup(storage);
    const p = await repositories.projects.create({ name: 'P' });
    const t = await repositories.tasks.create({ projectId: p.id, title: 't' });
    storage.failWith = quotaError();
    await expect(
      repositories.tasks.move(t.id, { status: 'done', index: 0 }),
    ).rejects.toBeInstanceOf(StorageQuotaError);
  });
});
