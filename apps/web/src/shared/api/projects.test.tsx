import { act, renderHook, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHooksHarness } from '@/test/hooks-harness';
import { MemoryStorage } from '@/test/memory-storage';
import { seedBoard } from '@/test/seed';
import {
  useCreateProject,
  useDeleteProject,
  useProject,
  useProjects,
  useUpdateProject,
} from './projects';
import { projectKeys, taskKeys } from './query-keys';
import { useTasks } from './tasks';

const setup = createHooksHarness;

afterEach(() => vi.restoreAllMocks());

describe('consultas de projeto', () => {
  it('useProjects lista e useProject busca por id', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    const { wrapper } = setup(storage);

    const list = renderHook(() => useProjects(), { wrapper });
    const detail = renderHook(() => useProject(project.id), { wrapper });

    await waitFor(() => expect(list.result.current.data?.map((p) => p.id)).toEqual([project.id]));
    await waitFor(() => expect(detail.result.current.data?.name).toBe('Site novo'));
  });

  it('useProject sem id não consulta', () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useProject(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('mutações de projeto', () => {
  it('criar e atualizar invalidam a lista', async () => {
    const { wrapper } = setup();
    const list = renderHook(() => useProjects(), { wrapper });
    await waitFor(() => expect(list.result.current.data).toEqual([]));

    const create = renderHook(() => useCreateProject(), { wrapper });
    const created = await act(() => create.result.current.mutateAsync({ name: 'Novo' }));
    await waitFor(() => expect(list.result.current.data).toHaveLength(1));

    const update = renderHook(() => useUpdateProject(), { wrapper });
    await act(() =>
      update.result.current.mutateAsync({ id: created.id, patch: { name: 'Renomeado' } }),
    );
    await waitFor(() => expect(list.result.current.data?.[0]?.name).toBe('Renomeado'));
  });

  it('regressão #cascata-keys: excluir invalida as chaves de projeto e de tarefa pelas fábricas', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    const { queryClient, wrapper } = setup(storage);
    const tasks = renderHook(() => useTasks(), { wrapper });
    await waitFor(() => expect(tasks.result.current.data).toHaveLength(4));
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const remove = renderHook(() => useDeleteProject(), { wrapper });
    await act(() => remove.result.current.mutateAsync(project.id));

    expect(invalidate).toHaveBeenCalledWith({ queryKey: projectKeys.all });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: taskKeys.all });
    await waitFor(() => expect(tasks.result.current.data).toEqual([]));
  });

  it('criar com erro inesperado mostra a mensagem padrão em toast', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const { wrapper } = setup(new MemoryStorage(), (base) => {
      const real = base.projects;
      const failing = {
        list: real.list.bind(real),
        getById: real.getById.bind(real),
        create: () => Promise.reject(new Error('x')),
        update: real.update.bind(real),
        remove: real.remove.bind(real),
      };
      return { ...base, projects: failing };
    });
    const { result } = renderHook(() => useCreateProject(), { wrapper });

    await act(() => result.current.mutateAsync({ name: 'Novo' }).catch(() => undefined));

    expect(error).toHaveBeenCalledWith('Não foi possível criar o projeto.');
  });

  it('atualizar projeto inexistente mostra o erro do repositório em toast', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const { wrapper } = setup();
    const { result } = renderHook(() => useUpdateProject(), { wrapper });

    await act(() =>
      result.current
        .mutateAsync({ id: 'inexistente', patch: { name: 'x' } })
        .catch(() => undefined),
    );

    expect(error).toHaveBeenCalledWith('Projeto não encontrado.');
  });

  it('excluir projeto inexistente mostra o erro do repositório em toast', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const { wrapper } = setup();
    const { result } = renderHook(() => useDeleteProject(), { wrapper });

    await act(() => result.current.mutateAsync('inexistente').catch(() => undefined));

    expect(error).toHaveBeenCalledWith('Projeto não encontrado.');
  });
});
