import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Repositories } from '@/data/repositories';
import { MemoryStorage } from '@/test/memory-storage';
import { renderWithProviders } from '@/test/render';
import { createTestServices } from '@/test/services';
import { seedBoard } from '@/test/seed';
import { DashboardPage } from './dashboard-page';

const card = (label: string) =>
  screen.getByRole('heading', { name: label }).closest('div')!.parentElement!;

describe('DashboardPage', () => {
  it('sem projetos mostra boas-vindas com link para criar', async () => {
    renderWithProviders(<DashboardPage />);
    expect(screen.getByRole('status', { name: 'Carregando painel' })).toBeInTheDocument();
    expect(await screen.findByText('Bem-vindo ao Gerenciador')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Criar projeto/ })).toHaveAttribute(
      'href',
      '/projects',
    );
  });

  it('mostra os números, as atrasadas com link e o progresso por projeto', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderWithProviders(<DashboardPage />, { storage });

    expect(await screen.findByRole('heading', { name: 'Projetos ativos' })).toBeInTheDocument();
    expect(within(card('Projetos ativos')).getByText('1')).toBeInTheDocument();
    expect(within(card('A fazer')).getByText('2')).toBeInTheDocument();
    expect(within(card('Em andamento')).getByText('1')).toBeInTheDocument();
    expect(within(card('Concluído')).getByText('1')).toBeInTheDocument();
    expect(within(card('Atrasadas')).getByText('1')).toBeInTheDocument();

    const overdue = screen.getByRole('link', { name: /Escrever textos/ });
    expect(overdue).toHaveAttribute('href', `/projects/${project.id}`);
    expect(overdue).toHaveTextContent('Site novo');

    expect(screen.getByRole('progressbar', { name: 'Progresso de Site novo' })).toBeInTheDocument();
    expect(screen.getByText('1/4 · 25%')).toBeInTheDocument();
  });

  it('sem atrasadas, mostra mensagem positiva', async () => {
    const storage = new MemoryStorage();
    const { repositories, project } = await seedBoard(storage);
    await repositories.tasks.remove(
      (await repositories.tasks.list({ projectId: project.id }))[0]!.id,
    );
    const all = await repositories.tasks.list();
    for (const task of all)
      if (task.dueDate) await repositories.tasks.update(task.id, { dueDate: null });
    renderWithProviders(<DashboardPage />, { storage });
    expect(await screen.findByText(/Nenhuma tarefa atrasada/)).toBeInTheDocument();
  });

  it('atualiza os números quando as tarefas mudam', async () => {
    const storage = new MemoryStorage();
    const { design } = await seedBoard(storage);
    const { services } = renderWithProviders(<DashboardPage />, { storage });
    await screen.findByRole('heading', { name: 'Projetos ativos' });
    expect(within(card('Concluído')).getByText('1')).toBeInTheDocument();

    await act(async () => {
      await services.repositories.tasks.move(design.id, { status: 'done', index: 0 });
      await services.queryClient.invalidateQueries();
    });
    await waitFor(() => expect(within(card('Concluído')).getByText('2')).toBeInTheDocument());
    expect(screen.getByText('2/4 · 50%')).toBeInTheDocument();
  });

  it('mostra erro com nova tentativa', async () => {
    const user = userEvent.setup();
    let fail = true;
    const base = createTestServices(new MemoryStorage()).repositories;
    const repositories: Repositories = {
      tasks: base.tasks,
      projects: {
        list: () => (fail ? Promise.reject(new Error('falha')) : Promise.resolve([])),
        getById: (id) => base.projects.getById(id),
        create: (input) => base.projects.create(input),
        update: (id, patch) => base.projects.update(id, patch),
        remove: (id) => base.projects.remove(id),
      },
    };
    renderWithProviders(<DashboardPage />, { repositories });
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Bem-vindo ao Gerenciador')).toBeInTheDocument();
  });
});
