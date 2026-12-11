import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/features/theme';
import { createAppServices } from './services';

function blockLocalStorage() {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Access is denied for this document.', 'SecurityError');
  });
}

// Navegadores com armazenamento bloqueado lançam SecurityError só de ler `window.localStorage`.
// Os padrões usam safeLocalStorage(): o app abre em memória e avisa, em vez de tela em branco.
describe('storage do navegador bloqueado', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('regressão #storage-bloqueado: createAppServices não lança quando window.localStorage dá SecurityError', () => {
    blockLocalStorage();
    expect(() => createAppServices()).not.toThrow();
  });

  it('regressão #storage-bloqueado-tema: ThemeProvider renderiza quando window.localStorage dá SecurityError', () => {
    blockLocalStorage();
    render(
      <ThemeProvider>
        <p>conteúdo</p>
      </ThemeProvider>,
    );
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
  });
});

describe('createAppServices com storage bloqueado', () => {
  afterEach(() => vi.restoreAllMocks());

  it('trabalha em memória e reporta que os dados não serão salvos', async () => {
    blockLocalStorage();
    const { db, repositories } = createAppServices();
    expect(db.loadReport).toEqual({ status: 'memory-only', reason: 'storage-unavailable' });
    const project = await repositories.projects.create({ name: 'Temporário' });
    expect((await repositories.projects.list()).map((p) => p.id)).toEqual([project.id]);
  });
});
