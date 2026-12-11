import { render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Repositories } from './repositories';
import { RepositoriesProvider } from './repositories-provider';
import { useRepositories } from './use-repositories';

describe('useRepositories', () => {
  it('entrega os repositórios injetados', () => {
    const repositories = { projects: {}, tasks: {} } as Repositories;
    const { result } = renderHook(() => useRepositories(), {
      wrapper: ({ children }) => (
        <RepositoriesProvider repositories={repositories}>{children}</RepositoriesProvider>
      ),
    });
    expect(result.current).toBe(repositories);
  });

  it('falha com mensagem clara fora do provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useRepositories())).toThrow(/RepositoriesProvider/);
    spy.mockRestore();
  });

  it('renderiza os filhos', () => {
    render(
      <RepositoriesProvider repositories={{} as Repositories}>
        <p>filho</p>
      </RepositoriesProvider>,
    );
    expect(screen.getByText('filho')).toBeInTheDocument();
  });
});
