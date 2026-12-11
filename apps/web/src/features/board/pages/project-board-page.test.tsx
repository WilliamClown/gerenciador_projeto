import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Repositories } from '@/data/repositories';
import { MemoryStorage } from '@/test/memory-storage';
import { renderWithProviders } from '@/test/render';
import { createTestServices } from '@/test/services';
import { seedBoard } from '@/test/seed';
import { ProjectBoardPage } from './project-board-page';

function LocationProbe() {
  return <p data-testid="search">{useLocation().search}</p>;
}

function renderBoard(projectId: string, options: Parameters<typeof renderWithProviders>[1] = {}) {
  const { route = '', ...rest } = options;
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/projects/:projectId" element={<ProjectBoardPage />} />
      </Routes>
      <LocationProbe />
    </>,
    { route: `/projects/${projectId}${route}`, ...rest },
  );
}

const column = (name: string) => screen.getByRole('region', { name: new RegExp(`^${name}`) });
const titlesIn = (name: string) =>
  within(column(name))
    .queryAllByRole('listitem')
    .map((item) => within(item).queryByRole('button', { name: /^(?!Arrastar|Ações)/ })?.textContent)
    .filter(Boolean);

describe('ProjectBoardPage', () => {
  it('projeto inexistente mostra "não encontrado" com link de volta', async () => {
    renderBoard('nao-existe');
    expect(
      await screen.findByRole('heading', { name: 'Projeto não encontrado' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver projetos' })).toHaveAttribute('href', '/projects');
    expect(document.title).toMatch(/Projeto não encontrado/);
  });

  it('mostra carregamento, cabeçalho, colunas, contagens e destaques', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderBoard(project.id, { storage });
    expect(screen.getByRole('status', { name: 'Carregando quadro' })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { level: 1, name: 'Site novo' })).toBeInTheDocument();
    expect(screen.getByText('1 de 4 tarefas concluídas')).toBeInTheDocument();
    expect(titlesIn('A fazer')).toEqual(['Escrever textos', 'Criar protótipo']);
    expect(titlesIn('Em andamento')).toEqual(['Configurar deploy']);
    expect(titlesIn('Concluído')).toEqual(['Definir escopo']);
    expect(within(column('A fazer')).getByLabelText('2 tarefas')).toBeInTheDocument();
    // atrasada destacada; concluída vencida não
    expect(within(column('A fazer')).getByText(/Atrasada · /)).toBeInTheDocument();
    expect(within(column('Concluído')).queryByText(/Atrasada/)).not.toBeInTheDocument();
    expect(screen.getByText('Prioridade alta')).toBeInTheDocument();
    expect(document.title).toBe('Site novo · Gerenciador de Projetos');
  });

  it('alça de arrastar é um botão focável com instruções de teclado em português', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderBoard(project.id, { storage });
    const handle = await screen.findByRole('button', { name: 'Arrastar tarefa Criar protótipo' });
    expect(handle).toHaveAttribute('aria-roledescription');
    const instructions = document.getElementById(handle.getAttribute('aria-describedby') ?? '');
    expect(instructions).toHaveTextContent(/Para pegar a tarefa, pressione espaço/);
  });

  it('cria tarefa pelo cabeçalho, com título obrigatório', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    const { services } = renderBoard(project.id, { storage });
    await user.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nova tarefa' });

    await user.click(within(dialog).getByRole('button', { name: 'Criar tarefa' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('O título é obrigatório');

    await user.type(within(dialog).getByLabelText('Título'), 'Publicar site');
    await user.click(within(dialog).getByRole('combobox', { name: 'Prioridade' }));
    await user.click(await screen.findByRole('option', { name: 'Alta' }));
    await user.type(within(dialog).getByLabelText('Vencimento'), '2031-01-15');
    await user.click(within(dialog).getByRole('button', { name: 'Criar tarefa' }));

    await waitFor(() => expect(titlesIn('A fazer')).toContain('Publicar site'));
    const saved = (await services.repositories.tasks.list({ projectId: project.id })).find(
      (task) => task.title === 'Publicar site',
    );
    expect(saved).toMatchObject({ status: 'todo', priority: 'high', dueDate: '2031-01-15' });
  });

  it('cria tarefa direto em uma coluna', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderBoard(project.id, { storage });
    await user.click(await screen.findByRole('button', { name: 'Adicionar tarefa em Concluído' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Será criada na coluna Concluído');
    await user.type(within(dialog).getByLabelText('Título'), 'Entregar');
    await user.click(within(dialog).getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() => expect(titlesIn('Concluído')).toEqual(['Definir escopo', 'Entregar']));
  });

  it('edita a tarefa ao clicar no título', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { project, design } = await seedBoard(storage);
    const { services } = renderBoard(project.id, { storage });
    await user.click(await screen.findByRole('button', { name: 'Criar protótipo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar tarefa' });
    const title = within(dialog).getByLabelText('Título');
    expect(title).toHaveValue('Criar protótipo');
    await user.clear(title);
    await user.type(title, 'Prototipar telas');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(titlesIn('A fazer')).toContain('Prototipar telas'));
    expect((await services.repositories.tasks.getById(design.id))?.title).toBe('Prototipar telas');
  });

  it('exclui a tarefa com confirmação', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    const { services } = renderBoard(project.id, { storage });
    await user.click(
      await screen.findByRole('button', { name: 'Ações da tarefa Criar protótipo' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Excluir' }),
    );

    await waitFor(() => expect(titlesIn('A fazer')).toEqual(['Escrever textos']));
    expect(await services.repositories.tasks.list({ projectId: project.id })).toHaveLength(3);
  });

  it('move a tarefa pelo menu, atualiza contagens e persiste', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { project, design } = await seedBoard(storage);
    const { services } = renderBoard(project.id, { storage });
    await user.click(
      await screen.findByRole('button', { name: 'Ações da tarefa Criar protótipo' }),
    );
    const menu = await screen.findByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: 'A fazer' })).not.toBeInTheDocument();
    await user.click(within(menu).getByRole('menuitem', { name: 'Em andamento' }));

    await waitFor(() =>
      expect(titlesIn('Em andamento')).toEqual(['Configurar deploy', 'Criar protótipo']),
    );
    expect(within(column('A fazer')).getByLabelText('1 tarefas')).toBeInTheDocument();
    expect((await services.repositories.tasks.getById(design.id))?.status).toBe('in_progress');
  });

  it('busca ignora acento/caixa e grava ?q=; prioridade grava ?priority=', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderBoard(project.id, { storage });
    await screen.findByRole('heading', { level: 1, name: 'Site novo' });

    await user.type(screen.getByLabelText('Buscar tarefas'), 'PROTOTIPO');
    expect(titlesIn('A fazer')).toEqual(['Criar protótipo']);
    expect(titlesIn('Em andamento')).toEqual([]);
    expect(screen.getByText('1 de 4 tarefas')).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('?q=PROTOTIPO');
    expect(within(column('A fazer')).getByLabelText('1 de 2 tarefas')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByText('4 tarefas')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Prioridade' }));
    await user.click(await screen.findByRole('option', { name: 'Alta' }));
    expect(screen.getByTestId('search')).toHaveTextContent('?priority=high');
    expect(titlesIn('A fazer')).toEqual(['Escrever textos']);
  });

  it('lê filtros da URL e avisa quando nada corresponde', async () => {
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderBoard(project.id, { storage, route: '?q=zzz&priority=low' });
    expect(await screen.findAllByText('Nenhuma tarefa corresponde aos filtros')).toHaveLength(3);
    expect(screen.getByText('0 de 4 tarefas')).toBeInTheDocument();
  });

  it('edita o projeto pelo cabeçalho', async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { project } = await seedBoard(storage);
    renderBoard(project.id, { storage });
    await user.click(await screen.findByRole('button', { name: 'Editar projeto' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar projeto' });
    await user.clear(within(dialog).getByLabelText('Nome'));
    await user.type(within(dialog).getByLabelText('Nome'), 'Portal');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Portal' })).toBeInTheDocument();
  });

  it('erro ao ler as tarefas oferece nova tentativa; sem o projeto "x" a tentativa termina em "não encontrado"', async () => {
    const user = userEvent.setup();
    let fail = true;
    const base = createTestServices(new MemoryStorage()).repositories;
    const repositories: Repositories = {
      projects: base.projects,
      tasks: {
        ...base.tasks,
        list: () => (fail ? Promise.reject(new Error('falha')) : Promise.resolve([])),
      },
    };
    renderBoard('x', { repositories });
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(
      await screen.findByRole('heading', { name: 'Projeto não encontrado' }),
    ).toBeInTheDocument();
  });
});
