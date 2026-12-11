import { TASK_PRIORITIES, type Task, type TaskPriority } from '@gerenciador/shared';
import { normalizeText } from '@/shared/lib/text';

export type PriorityFilter = TaskPriority | 'all';
export type TaskFilters = { query: string; priority: PriorityFilter };

export function parsePriorityParam(value: string | null): PriorityFilter {
  return TASK_PRIORITIES.find((priority) => priority === value) ?? 'all';
}

export function hasActiveFilters(filters: TaskFilters): boolean {
  return filters.query.trim() !== '' || filters.priority !== 'all';
}

/** Busca em título e descrição, sem diferenciar caixa nem acentos; preserva a ordem de entrada. */
export function filterTasks(tasks: readonly Task[], filters: TaskFilters): Task[] {
  const query = normalizeText(filters.query);
  return tasks.filter((task) => {
    if (filters.priority !== 'all' && task.priority !== filters.priority) return false;
    if (query === '') return true;
    return normalizeText(`${task.title} ${task.description}`).includes(query);
  });
}
