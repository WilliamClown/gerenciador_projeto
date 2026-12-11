import type { MemoryStorage } from './memory-storage';
import { createTestServices } from './services';

/** Cria dados de exemplo pelos repositórios reais (o mesmo caminho que a UI usa). */
export async function seedBoard(storage: MemoryStorage) {
  const { repositories } = createTestServices(storage);
  const project = await repositories.projects.create({
    name: 'Site novo',
    description: 'Redesign do site institucional',
    color: 'blue',
    dueDate: '2030-06-30',
  });
  const overdue = await repositories.tasks.create({
    projectId: project.id,
    title: 'Escrever textos',
    description: 'Revisão de conteúdo',
    priority: 'high',
    dueDate: '2000-01-01',
  });
  const design = await repositories.tasks.create({
    projectId: project.id,
    title: 'Criar protótipo',
    priority: 'medium',
  });
  const doing = await repositories.tasks.create({
    projectId: project.id,
    title: 'Configurar deploy',
    priority: 'low',
    status: 'in_progress',
  });
  const done = await repositories.tasks.create({
    projectId: project.id,
    title: 'Definir escopo',
    status: 'done',
    dueDate: '2000-01-01',
  });
  return { repositories, project, overdue, design, doing, done };
}
