import { describe, expect, it } from 'vitest';
import { createAppRouter, routes } from './router';

describe('router', () => {
  it('declara as rotas do ADR', () => {
    const paths = routes[0]?.children?.map((route) => route.path ?? 'index');
    expect(paths).toEqual(['index', 'projects', 'projects/:projectId', '*']);
  });
  it('createAppRouter cria um roteador de navegador', () => {
    const router = createAppRouter();
    expect(router.state.location.pathname).toBe('/');
    router.dispose();
  });
});
