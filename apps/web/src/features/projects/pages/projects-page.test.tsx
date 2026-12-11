import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Repositories } from '@/data/repositories';
import { MemoryStorage } from '@/test/memory-storage';
import { renderWithProviders } from '@/test/render';
import { createTestServices } from '@/test/services';
import { seedBoard } from '@/test/seed';
import { ProjectsPage } from './projects-page';

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="search">{location.search}</p>;
}

function renderPage(options: Parameters<typeof renderWithProviders>[1] = {}) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
      </Routes>
      <LocationProbe />
    </>,
    { route: '/projects', ...options },
  );
}

describe('ProjectsPage', () => {
  it('mostra estado vazio com chamada para criar o primeiro projeto', async () => {
    renderPage();
    expect(await screen.findByText('Nenhum projeto ainda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Criar primeiro projeto/ })).toBeInTheDocument();
  });

  it('mostra carregamento e depois os cards com progresso e contagem', async () => {
    const storage = new MemoryStorage();
    await seedBoard(storage);
    renderPage({ storage });
    expect(screen.getByRole('status', { name: 'Carregando projetos' })).toBeInTheDocument();

    const link = await screen.findByRole('link', { name: 'Site novo' });
    expect(link).toHaveAttribute('href', expect.stringMatching(/^\/projects\/.+/));
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    expect(screen.getByText('1 de 4 tarefas')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText(/Entrega em 30 de jun/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Progresso de Site novo' })).toBeInTheDocument();
  });

  it('cria um projeto pelo diálogo e ele persiste', async () => {
    const user = userEvent.setup();
    const { services } = renderPage();
    await user.click(await screen.findByRole('button', { name: /Criar primeiro projeto/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Novo projeto' });
    await user.type(within(dialog).getByLabelText('Nome'), 'Meu app');
    await user.type(within(dialog).getByLabelText('Descrição'), 'Aplicativo móvel');
    await user.click(within(dialog).getByRole('radio', { name: 'Verde' }));
    await user.click(within(dialog).getByRole('button', { name: 'Criar projeto' }));

    expect(await screen.findByRole('link', { name: 'Meu app' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const saved = await services.repositories.projects.list();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: 'Meu app', color: 'green', status: 'active' });
  });

  it('valida nome obrigatório com mensagem em português e não cria', async () => {
    const user = userEvent.setup();
    const { services } = renderPage();
    await user.click(await screen.findByRole('button', { name: /Criar primeiro projeto/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Criar projeto' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('O nome é obrigatório');
    expect(within(dialog).getByLabelText('Nome')).toBeInvalid();
    expect(await services.repositories.projects.list()).toHaveLength(0);
  });

  it('edita um projeto', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    await seedBoard(storage);
    const { services } = renderPage({ storage });
    await user.click(await screen.findByRole('button', { name: 'Ações do projeto Site novo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Editar' }));

    const dialog = await screen.findByRole('dialog', { name: 'Editar projeto' });
    const name = within(dialog).getByLabelText('Nome');
    expect(name).toHaveValue('Site novo');
    await user.clear(name);
    await user.type(name, 'Site reformulado');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('link', { name: 'Site reformulado' })).toBeInTheDocument();
    expect((await services.repositories.projects.list())[0]?.name).toBe('Site reformulado');
  });

  it('exclui com confirmação e apaga também as tarefas', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    await seedBoard(storage);
    const { services } = renderPage({ storage });
    await user.click(await screen.findByRole('button', { name: 'Ações do projeto Site novo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }));

    const alert = await screen.findByRole('alertdialog');
    expect(alert).toHaveTextContent('Isso também exclui 4 tarefas');
    await user.click(within(alert).getByRole('button', { name: 'Excluir' }));

    expect(await screen.findByText('Nenhum projeto ainda')).toBeInTheDocument();
    expect(await services.repositories.projects.list()).toHaveLength(0);
    expect(await services.repositories.tasks.list()).toHaveLength(0);
  });

  it('cancelar a exclusão mantém o projeto', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    await seedBoard(storage);
    renderPage({ storage });
    await user.click(await screen.findByRole('button', { name: 'Ações do projeto Site novo' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }),
    );
    expect(screen.getByRole('link', { name: 'Site novo' })).toBeInTheDocument();
  });

  it('busca por nome (sem acento/caixa), grava ?q= na URL e mostra vazio com limpar', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { repositories } = await seedBoard(storage);
    await repositories.projects.create({ name: 'Migração de dados' });
    renderPage({ storage });
    await screen.findByRole('link', { name: 'Site novo' });

    await user.type(screen.getByLabelText('Buscar projetos'), 'MIGRACAO');
    expect(screen.queryByRole('link', { name: 'Site novo' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Migração de dados' })).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('?q=MIGRACAO');

    await user.clear(screen.getByLabelText('Buscar projetos'));
    await user.type(screen.getByLabelText('Buscar projetos'), 'zzz');
    expect(screen.getByText('Nenhum projeto encontrado')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByRole('link', { name: 'Site novo' })).toBeInTheDocument();
    expect(screen.getByTestId('search')).toBeEmptyDOMElement();
  });

  it('lê ?status= da URL e filtra', async () => {
    const storage = new MemoryStorage();
    const { repositories } = await seedBoard(storage);
    await repositories.projects.create({ name: 'Parado', status: 'paused' });
    renderPage({ storage, route: '/projects?status=paused' });
    expect(await screen.findByRole('link', { name: 'Parado' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Site novo' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Pausado');
  });

  it('muda o filtro de status pelo seletor e grava na URL', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    await seedBoard(storage);
    renderPage({ storage });
    await screen.findByRole('link', { name: 'Site novo' });
    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Concluído' }));
    expect(screen.getByTestId('search')).toHaveTextContent('?status=completed');
    expect(screen.getByText('Nenhum projeto encontrado')).toBeInTheDocument();
  });

  it('mostra erro com opção de tentar novamente', async () => {
    const user = userEvent.setup();
    let fail = true;
    const base = createTestServices(new MemoryStorage()).repositories;
    const repositories: Repositories = {
      tasks: base.tasks,
      projects: {
        ...base.projects,
        list: () => (fail ? Promise.reject(new Error('falha')) : Promise.resolve([])),
      },
    };
    renderPage({ repositories });
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Nenhum projeto ainda')).toBeInTheDocument();
  });
});
