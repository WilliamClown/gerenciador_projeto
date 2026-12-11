import { act, renderHook, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StorageQuotaError } from '@/data/errors';
import type { Repositories } from '@/data/repositories';
import { createHooksHarness } from '@/test/hooks-harness';
import { MemoryStorage } from '@/test/memory-storage';
import { seedBoard } from '@/test/seed';
import { taskKeys } from './query-keys';
import { useCreateTask, useDeleteTask, useMoveTask, useTasks, useUpdateTask } from './tasks';

/** Repositório de tarefas com métodos soltos (spread de classe perderia os métodos do protótipo). */
function tasksWith(base: Repositories, overrides: Partial<Repositories['tasks']>) {
  const t = base.tasks;
  return {
    list: t.list.bind(t),
    getById: t.getById.bind(t),
    create: t.create.bind(t),
    update: t.update.bind(t),
    move: t.move.bind(t),
    remove: t.remove.bind(t),
    ...overrides,
  };
}

const setup = createHooksHarness;

afterEach(() => vi.restoreAllMocks());

describe('useMoveTask', () => {
  it('atualiza o cache na hora (otimista) e confirma com o repositório', async () => {
    const storage = new MemoryStorage();
    const { project, design } = await seedBoard(storage);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { repositories, wrapper } = setup(storage, (base) => ({
      ...base,
      tasks: tasksWith(base, {
        move: async (id, input) => {
          await gate;
          return base.tasks.move(id, input);
        },
      }),
    }));
    const list = renderHook(() => useTasks(project.id), { wrapper });
    await waitFor(() => expect(list.result.current.data).toHaveLength(4));
    const move = renderHook(() => useMoveTask(project.id), { wrapper });

    act(() => move.result.current.mutate({ id: design.id, status: 'done', index: 0 }));
    await waitFor(() =>
      expect(list.result.current.data?.find((t) => t.id === design.id)?.status).toBe('done'),
    );
    release();
    await waitFor(() => expect(move.result.current.isSuccess).toBe(true));
    expect((await repositories.tasks.getById(design.id))?.status).toBe('done');
  });

  it('sem lista em cache, move não cria cache otimista e o erro não tenta restaurar nada', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const storage = new MemoryStorage();
    const { project, design } = await seedBoard(storage);
    const { queryClient, wrapper } = setup(storage, (base) => ({
      ...base,
      tasks: tasksWith(base, { move: () => Promise.reject(new StorageQuotaError()) }),
    }));
    const move = renderHook(() => useMoveTask(project.id), { wrapper });

    act(() => move.result.current.mutate({ id: design.id, status: 'done', index: 0 }));
    await waitFor(() => expect(move.result.current.isError).toBe(true));

    expect(queryClient.getQueryData(taskKeys.list(project.id))).toBeUndefined();
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/cheio/));
  });

  it('sem lista em cache, move bem-sucedido persiste a mudança', async () => {
    const storage = new MemoryStorage();
    const { project, design } = await seedBoard(storage);
    const { repositories, wrapper } = setup(storage);
    const move = renderHook(() => useMoveTask(project.id), { wrapper });

    act(() => move.result.current.mutate({ id: design.id, status: 'done', index: 0 }));
    await waitFor(() => expect(move.result.current.isSuccess).toBe(true));

    expect((await repositories.tasks.getById(design.id))?.status).toBe('done');
  });

  it('regressão #rollback: volta ao estado anterior e avisa quando o repositório falha', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const storage = new MemoryStorage();
    const { project, design } = await seedBoard(storage);
    const { queryClient, wrapper } = setup(storage, (base) => ({
      ...base,
      tasks: tasksWith(base, { move: () => Promise.reject(new StorageQuotaError()) }),
    }));
    const list = renderHook(() => useTasks(project.id), { wrapper });
    await waitFor(() => expect(list.result.current.data).toHaveLength(4));
    const before = queryClient.getQueryData(taskKeys.list(project.id));
    const move = renderHook(() => useMoveTask(project.id), { wrapper });

    act(() => move.result.current.mutate({ id: design.id, status: 'done', index: 0 }));
    await waitFor(() => expect(move.result.current.isError).toBe(true));

    await waitFor(() =>
      expect(list.result.current.data?.find((t) => t.id === design.id)?.status).toBe('todo'),
    );
    expect(list.result.current.data).toEqual(before);
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/cheio/));
  });
});

describe('mutações de tarefa', () => {
  it('criar, atualizar e excluir invalidam a lista', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    const { wrapper } = setup(storage);
    const list = renderHook(() => useTasks(project.id), { wrapper });
    await waitFor(() => expect(list.result.current.data).toHaveLength(4));

    const create = renderHook(() => useCreateTask(), { wrapper });
    await act(() => create.result.current.mutateAsync({ projectId: project.id, title: 'Nova' }));
    await waitFor(() => expect(list.result.current.data).toHaveLength(5));
    const created = list.result.current.data?.find((t) => t.title === 'Nova');

    const update = renderHook(() => useUpdateTask(), { wrapper });
    await act(() =>
      update.result.current.mutateAsync({ id: created!.id, patch: { title: 'Outra' } }),
    );
    await waitFor(() =>
      expect(list.result.current.data?.some((t) => t.title === 'Outra')).toBe(true),
    );

    const remove = renderHook(() => useDeleteTask(), { wrapper });
    await act(() => remove.result.current.mutateAsync(created!.id));
    await waitFor(() => expect(list.result.current.data).toHaveLength(4));
  });

  it('erros viram toast com mensagem em português', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const { wrapper } = setup(new MemoryStorage());
    const create = renderHook(() => useCreateTask(), { wrapper });
    await act(async () => {
      await create.result.current
        .mutateAsync({ projectId: 'inexistente', title: 'x' })
        .catch(() => undefined);
    });
    expect(error).toHaveBeenCalledWith('Projeto não encontrado.');
  });

  it('atualizar tarefa inexistente mostra o erro do repositório em toast', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const { wrapper } = setup(new MemoryStorage());
    const update = renderHook(() => useUpdateTask(), { wrapper });
    await act(() =>
      update.result.current
        .mutateAsync({ id: 'inexistente', patch: { title: 'x' } })
        .catch(() => undefined),
    );
    expect(error).toHaveBeenCalledWith('Tarefa não encontrada.');
  });

  it('excluir tarefa inexistente mostra o erro do repositório em toast', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const { wrapper } = setup(new MemoryStorage());
    const remove = renderHook(() => useDeleteTask(), { wrapper });
    await act(() => remove.result.current.mutateAsync('inexistente').catch(() => undefined));
    expect(error).toHaveBeenCalledWith('Tarefa não encontrada.');
  });
});
