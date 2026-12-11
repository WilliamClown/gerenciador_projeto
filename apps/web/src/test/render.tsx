import { QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import type { Repositories } from '@/data/repositories';
import { RepositoriesProvider } from '@/data/repositories-provider';
import { ThemeProvider } from '@/features/theme';
import { MemoryStorage } from './memory-storage';
import { createTestServices, type TestServices } from './services';

export type RenderOptions = {
  route?: string;
  storage?: MemoryStorage;
  /** Substitui os repositórios (ex.: para simular falhas). */
  repositories?: Repositories;
};

/** Renderiza com QueryClient novo, repositórios em memória, tema e roteador em memória. */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/', storage = new MemoryStorage(), repositories }: RenderOptions = {},
): RenderResult & { services: TestServices; storage: MemoryStorage } {
  const services = createTestServices(storage);
  const result = render(
    <ThemeProvider storage={storage}>
      <QueryClientProvider client={services.queryClient}>
        <RepositoriesProvider repositories={repositories ?? services.repositories}>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </RepositoriesProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { ...result, services, storage };
}
