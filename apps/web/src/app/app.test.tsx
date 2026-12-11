import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { DATA_KEY } from '@/data/local/storage-schema';
import { MemoryStorage } from '@/test/memory-storage';
import { App } from './app';
import { routes } from './router';
import { createAppServices } from './services';

function renderApp(route = '/', storage = new MemoryStorage()) {
  const services = createAppServices(storage);
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(<App services={services} router={router} />);
  return { services, storage };
}

describe('App', () => {
  it('renderiza a casca com navegação e o painel', async () => {
    renderApp();
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Painel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Alterar tema' })).toBeInTheDocument();
    expect(document.title).toBe('Painel · Gerenciador de Projetos');
  });

  it('navega pelo menu e marca o link ativo', async () => {
    const user = userEvent.setup();
    renderApp();
    expect(screen.getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('link', { name: 'Projetos' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Projetos' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Projetos' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Painel' })).not.toHaveAttribute('aria-current');
  });

  it('rota de projeto inexistente mostra "não encontrado"', async () => {
    renderApp('/projects/abc');
    expect(
      await screen.findByRole('heading', { name: 'Projeto não encontrado' }),
    ).toBeInTheDocument();
  });

  it('rota desconhecida mostra 404 com link de volta', async () => {
    const user = userEvent.setup();
    renderApp('/nada/aqui');
    expect(
      await screen.findByRole('heading', { name: 'Página não encontrada' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Voltar ao painel' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Painel' })).toBeInTheDocument();
  });

  it('tem link para pular ao conteúdo', () => {
    renderApp();
    expect(screen.getByRole('link', { name: 'Ir para o conteúdo' })).toHaveAttribute(
      'href',
      '#conteudo',
    );
  });

  it('avisa por toast quando os dados salvos estavam corrompidos', () => {
    const warning = vi.spyOn(toast, 'warning');
    const storage = new MemoryStorage();
    storage.setItem(DATA_KEY, '{quebrado');
    renderApp('/', storage);
    expect(warning).toHaveBeenCalledWith(expect.stringMatching(/corrompidos/), {
      duration: Infinity,
      id: 'load-report',
    });
    warning.mockRestore();
  });

  it('avisa por toast informativo quando reparou dados', () => {
    const info = vi.spyOn(toast, 'info');
    const storage = new MemoryStorage();
    storage.setItem(
      DATA_KEY,
      JSON.stringify({ schemaVersion: 1, projects: [{ id: 'x' }], tasks: [] }),
    );
    renderApp('/', storage);
    expect(info).toHaveBeenCalledWith(expect.stringMatching(/reparados/));
    info.mockRestore();
  });

  it('invalida as queries quando outra aba altera os dados', () => {
    const { services } = renderApp();
    const spy = vi.spyOn(services.queryClient, 'invalidateQueries');
    window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    expect(spy).toHaveBeenCalled();
  });
});
