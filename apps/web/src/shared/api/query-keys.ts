import type { ProjectId } from '@gerenciador/shared';

/** Única definição de query keys do app: nenhuma outra parte escreve keys como literais. */
export const projectKeys = {
  all: ['projects'] as const,
  detail: (id: ProjectId) => ['projects', id] as const,
};

export const taskKeys = {
  all: ['tasks'] as const,
  list: (projectId?: ProjectId) => ['tasks', { projectId }] as const,
};
