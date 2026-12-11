import { createId } from '@/shared/lib/id';
import type { Repositories } from '../repositories';
import { LocalProjectRepository } from './local-project-repository';
import { LocalStorageDatabase } from './local-storage-db';
import { LocalTaskRepository } from './local-task-repository';

export type LocalRepositoriesOptions = {
  storage: Storage;
  createId?: () => string;
  now?: () => string;
};

export function createLocalRepositories(options: LocalRepositoriesOptions): {
  repositories: Repositories;
  db: LocalStorageDatabase;
} {
  const now = options.now ?? (() => new Date().toISOString());
  const id = options.createId ?? createId;
  const db = new LocalStorageDatabase(options.storage, now);
  return {
    db,
    repositories: {
      projects: new LocalProjectRepository(db, id, now),
      tasks: new LocalTaskRepository(db, id, now),
    },
  };
}
