import type { QueryClient } from '@tanstack/react-query';
import { createLocalRepositories } from '@/data/local';
import type { LocalStorageDatabase } from '@/data/local/local-storage-db';
import type { Repositories } from '@/data/repositories';
import { createQueryClient } from '@/shared/api/query-client';
import { safeLocalStorage } from '@/shared/lib/safe-storage';

export type AppServices = {
  queryClient: QueryClient;
  repositories: Repositories;
  db: LocalStorageDatabase;
};

export function createAppServices(storage: Storage = safeLocalStorage()): AppServices {
  const { repositories, db } = createLocalRepositories({ storage });
  return { queryClient: createQueryClient(), repositories, db };
}
