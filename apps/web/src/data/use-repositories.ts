import { use } from 'react';
import type { Repositories } from './repositories';
import { RepositoriesContext } from './repositories-context';

export function useRepositories(): Repositories {
  const repositories = use(RepositoriesContext);
  if (!repositories) {
    throw new Error('useRepositories deve ser usado dentro de <RepositoriesProvider>.');
  }
  return repositories;
}
