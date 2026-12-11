import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createLocalRepositories } from '@/data/local';
import type { Repositories } from '@/data/repositories';
import { RepositoriesProvider } from '@/data/repositories-provider';
import { createQueryClient } from '@/shared/api/query-client';
import { MemoryStorage } from './memory-storage';

/**
 * Providers mínimos para testar hooks de dados (QueryClient + repositórios em memória), sem
 * depender de `app/`. `override` troca os repositórios para simular falhas.
 */
export function createHooksHarness(
  storage = new MemoryStorage(),
  override?: (base: Repositories) => Repositories,
) {
  const { repositories: base } = createLocalRepositories({ storage });
  const repositories = override ? override(base) : base;
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <RepositoriesProvider repositories={repositories}>{children}</RepositoriesProvider>
    </QueryClientProvider>
  );
  return { queryClient, repositories: base, wrapper };
}
