import { MemoryStorage } from '@/test/memory-storage';
import { createLocalRepositories } from './index';
import { DATA_KEY } from './storage-schema';

export function setup(storage: MemoryStorage = new MemoryStorage()) {
  let n = 0;
  let tick = 0;
  const created = createLocalRepositories({
    storage,
    createId: () => `id-${++n}`,
    now: () => new Date(Date.UTC(2026, 11, 11, 10, 0, tick++)).toISOString(),
  });
  return { storage, ...created };
}

/** Simula recarregar a página: novo banco/repositórios sobre o mesmo storage. */
export function reload(storage: MemoryStorage) {
  return setup(storage);
}

export function saved(storage: MemoryStorage): { projects: unknown[]; tasks: unknown[] } {
  return JSON.parse(storage.getItem(DATA_KEY) ?? 'null') as {
    projects: unknown[];
    tasks: unknown[];
  };
}

export const validProject = (id: string, extra: object = {}) => ({
  id,
  name: `Projeto ${id}`,
  description: '',
  color: 'blue',
  status: 'active',
  dueDate: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...extra,
});

export const validTask = (id: string, projectId: string, extra: object = {}) => ({
  id,
  projectId,
  title: `Tarefa ${id}`,
  description: '',
  status: 'todo',
  priority: 'medium',
  dueDate: null,
  position: 0,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...extra,
});
