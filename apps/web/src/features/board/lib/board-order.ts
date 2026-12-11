import { TASK_STATUSES, type Task, type TaskId, type TaskStatus } from '@gerenciador/shared';
import type { Destination } from '@/shared/lib/task-order';

export type Columns = Record<TaskStatus, Task[]>;

const COLUMN_PREFIX = 'column:';

export const columnDroppableId = (status: TaskStatus): string => `${COLUMN_PREFIX}${status}`;

export function parseColumnId(id: string | number): TaskStatus | null {
  const raw = String(id);
  if (!raw.startsWith(COLUMN_PREFIX)) return null;
  return TASK_STATUSES.find((status) => status === raw.slice(COLUMN_PREFIX.length)) ?? null;
}

export function groupTasksByStatus(tasks: readonly Task[]): Columns {
  const columns: Columns = { todo: [], in_progress: [], done: [] };
  for (const task of tasks) columns[task.status].push(task);
  for (const status of TASK_STATUSES) columns[status].sort((a, b) => a.position - b.position);
  return columns;
}

function locate(columns: Columns, id: string): { status: TaskStatus; index: number } | null {
  for (const status of TASK_STATUSES) {
    const index = columns[status].findIndex((task) => task.id === id);
    if (index !== -1) return { status, index };
  }
  return null;
}

/**
 * Traduz "soltei `activeId` sobre `overId`" em coluna e índice de destino.
 * `columns` deve conter TODAS as tarefas (inclusive as ocultas por filtro): o índice é da coluna
 * completa, então as tarefas ocultas mantêm a ordem relativa. O índice segue a semântica de
 * `TaskRepository.move`: posição na coluna de destino sem a própria tarefa.
 * Retorna null quando nada muda (soltou em si mesma, fora de alvo válido ou na mesma posição).
 */
export function resolveDrop(
  columns: Columns,
  activeId: TaskId,
  overId: string | null,
  overIsBelow = false,
): Destination | null {
  if (overId === null || overId === activeId) return null;
  const source = locate(columns, activeId);
  if (!source) return null;

  let destination: Destination;
  const overColumn = parseColumnId(overId);
  if (overColumn) {
    const others = columns[overColumn].filter((task) => task.id !== activeId);
    destination = { status: overColumn, index: others.length };
  } else {
    const over = locate(columns, overId);
    if (!over) return null;
    const index = over.status === source.status ? over.index : over.index + (overIsBelow ? 1 : 0);
    destination = { status: over.status, index };
  }

  const unchanged = destination.status === source.status && destination.index === source.index;
  return unchanged ? null : destination;
}
