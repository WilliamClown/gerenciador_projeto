import type { QueryClient } from '@tanstack/react-query';
import { createLocalRepositories } from '@/data/local';
import type { LocalStorageDatabase } from '@/data/local/local-storage-db';
import type { Repositories } from '@/data/repositories';
import { createQueryClient } from '@/shared/api/query-client';
import type { MemoryStorage } from './memory-storage';

export type TestServices = {
  queryClient: QueryClient;
  repositories: Repositories;
  db: LocalStorageDatabase;
};

/** Mesmos serviços que `app/` monta, mas sobre um storage de teste e sem depender de `app/`. */
export function createTestServices(storage: MemoryStorage): TestServices {
  const { repositories, db } = createLocalRepositories({ storage });
  return { queryClient: createQueryClient(), repositories, db };
}
