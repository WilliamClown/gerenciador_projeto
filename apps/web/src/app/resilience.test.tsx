import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalRepositories } from '@/data/local';
import { DATA_KEY } from '@/data/local/storage-schema';
import { MemoryStorage, quotaError } from '@/test/memory-storage';
import { seedBoard } from '@/test/seed';
import { App } from './app';
import { routes } from './router';
import { createAppServices } from './services';

function renderApp(route: string, storage: MemoryStorage) {
  const services = createAppServices(storage);
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(<App services={services} router={router} />);
  return services;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('App - resiliência do storage', () => {
  it('abre vazio e avisa quando o storage não pode ser lido', async () => {
    const warning = vi.spyOn(toast, 'warning');
    const storage = new MemoryStorage();
    storage.failReads = new Error('SecurityError');
    renderApp('/projects', storage);
    expect(await screen.findByText('Nenhum projeto ainda')).toBeInTheDocument();
    // Aviso de que nada será salvo não pode sumir sozinho; o id evita duplicação no StrictMode.
    expect(warning).toHaveBeenCalledWith(expect.stringMatching(/não serão salvas/), {
      duration: Infinity,
      id: 'load-report',
    });
  });

  it('não avisa quando os dados abrem sem problema', async () => {
    const warning = vi.spyOn(toast, 'warning');
    const info = vi.spyOn(toast, 'info');
    renderApp('/projects', new MemoryStorage());
    await screen.findByText('Nenhum projeto ainda');
    expect(warning).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
  });

  it('regressão #aviso-via-evento-storage: outra aba grava versão mais nova e o aviso aparece', async () => {
    const warning = vi.spyOn(toast, 'warning');
    const storage = new MemoryStorage();
    renderApp('/projects', storage);
    await screen.findByText('Nenhum projeto ainda');
    expect(warning).not.toHaveBeenCalled();

    storage.setItem(DATA_KEY, JSON.stringify({ schemaVersion: 99, projects: [], tasks: [] }));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    });

    await waitFor(() =>
      expect(warning).toHaveBeenCalledWith(expect.stringMatching(/versão mais nova/), {
        duration: Infinity,
        id: 'load-report',
      }),
    );
  });

  it('regressão #aviso-via-evento-storage: dados corrompidos pela outra aba avisam uma única vez', async () => {
    const warning = vi.spyOn(toast, 'warning');
    const storage = new MemoryStorage();
    renderApp('/projects', storage);
    await screen.findByText('Nenhum projeto ainda');

    storage.setItem(DATA_KEY, '{lixo');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    });
    await waitFor(() => expect(warning).toHaveBeenCalledTimes(1));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    });
    await screen.findByText('Nenhum projeto ainda');
    expect(warning).toHaveBeenCalledTimes(1);
  });

  it('cota cheia ao criar projeto mostra o erro, não cria e mantém o diálogo aberto', async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, 'error');
    const storage = new MemoryStorage();
    renderApp('/projects', storage);
    await user.click(await screen.findByRole('button', { name: /Criar primeiro projeto/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Novo projeto' });
    await user.type(within(dialog).getByLabelText('Nome'), 'Sem espaço');
    storage.failWith = quotaError();
    await user.click(within(dialog).getByRole('button', { name: 'Criar projeto' }));

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('O armazenamento do navegador está cheio.'),
    );
    expect(screen.getByRole('dialog', { name: 'Novo projeto' })).toBeInTheDocument();
    expect(storage.getItem(DATA_KEY)).toBeNull();
  });

  it('movimento otimista volta ao lugar e avisa quando a gravação falha por cota', async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, 'error');
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderApp(`/projects/${project.id}`, storage);
    const todo = await screen.findByRole('region', { name: /^A fazer/ });
    expect(within(todo).getByRole('button', { name: 'Criar protótipo' })).toBeInTheDocument();

    storage.failWith = quotaError();
    await user.click(screen.getByRole('button', { name: 'Ações da tarefa Criar protótipo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Em andamento' }));

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('O armazenamento do navegador está cheio.'),
    );
    await waitFor(() =>
      expect(
        within(screen.getByRole('region', { name: /^A fazer/ })).getByRole('button', {
          name: 'Criar protótipo',
        }),
      ).toBeInTheDocument(),
    );
    expect(
      within(screen.getByRole('region', { name: /^Em andamento/ })).queryByRole('button', {
        name: 'Criar protótipo',
      }),
    ).not.toBeInTheDocument();
  });
});

describe('App - múltiplas abas', () => {
  it('mostra um projeto criado em outra aba quando o evento storage chega, sem recarregar', async () => {
    const storage = new MemoryStorage();
    renderApp('/projects', storage);
    expect(await screen.findByText('Nenhum projeto ainda')).toBeInTheDocument();

    // "outra aba": instância independente sobre o mesmo storage.
    const otherTab = createLocalRepositories({ storage, createId: () => 'aba-b-1' });
    await otherTab.repositories.projects.create({ name: 'Criado na outra aba' });
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    });

    expect(await screen.findByRole('link', { name: 'Criado na outra aba' })).toBeInTheDocument();
  });

  it('a outra aba excluiu o projeto: o quadro aberto passa a mostrar "não encontrado"', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderApp(`/projects/${project.id}`, storage);
    await screen.findByRole('region', { name: /^A fazer/ });

    const otherTab = createLocalRepositories({ storage, createId: () => 'aba-b-1' });
    await otherTab.repositories.projects.remove(project.id);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    });

    expect(
      await screen.findByRole('heading', { name: 'Projeto não encontrado' }),
    ).toBeInTheDocument();
  });

  it('evento de outra chave do storage não recarrega os dados', async () => {
    const storage = new MemoryStorage();
    const services = renderApp('/projects', storage);
    await screen.findByText('Nenhum projeto ainda');
    const spy = vi.spyOn(services.queryClient, 'invalidateQueries');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'outra-coisa' }));
    });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('App - virada do dia', () => {
  it('a tarefa que vence hoje não é atrasada; no dia seguinte passa a ser', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 0));
    const storage = new MemoryStorage();
    const { repositories } = createAppServices(storage);
    const project = await repositories.projects.create({ name: 'Prazo' });
    await repositories.tasks.create({
      projectId: project.id,
      title: 'Entregar',
      dueDate: '2026-12-11',
    });

    const first = renderApp('/', storage);
    expect(
      await screen.findByText('Nenhuma tarefa atrasada', { exact: false }),
    ).toBeInTheDocument();
    first.queryClient.clear();
    document.body.innerHTML = '';

    vi.setSystemTime(new Date(2026, 11, 12, 0, 0, 1));
    renderApp('/', storage);
    expect(await screen.findByRole('link', { name: /Entregar/ })).toBeInTheDocument();
  });
});
