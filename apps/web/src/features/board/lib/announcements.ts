import type { Announcements } from '@dnd-kit/core';
import type { TaskId, TaskStatus } from '@gerenciador/shared';
import { TASK_STATUS_LABELS } from '@/shared/lib/labels';
import { parseColumnId } from './board-order';

export type AnnouncementLookup = {
  titleOf: (id: TaskId) => string;
  /** Coluna e posição (1-based) atuais da tarefa ou do alvo, quando for um cartão. */
  locate: (id: string) => { status: TaskStatus; position: number } | null;
};

export const SCREEN_READER_INSTRUCTIONS = {
  draggable:
    'Para pegar a tarefa, pressione espaço ou Enter. Use as setas para movê-la entre colunas e posições, ' +
    'espaço ou Enter para soltar, e Esc para cancelar.',
};

function describeTarget(lookup: AnnouncementLookup, overId: string): string {
  const column = parseColumnId(overId);
  if (column) return `na coluna ${TASK_STATUS_LABELS[column]}`;
  const target = lookup.locate(overId);
  if (!target) return 'em uma nova posição';
  return `na coluna ${TASK_STATUS_LABELS[target.status]}, posição ${target.position}`;
}

export function createAnnouncements(lookup: AnnouncementLookup): Announcements {
  const title = (id: string | number) => lookup.titleOf(String(id));
  return {
    onDragStart: ({ active }) => `Tarefa "${title(active.id)}" pega.`,
    onDragOver: ({ active, over }) =>
      over
        ? `Tarefa "${title(active.id)}" está ${describeTarget(lookup, String(over.id))}.`
        : `Tarefa "${title(active.id)}" não está sobre nenhuma coluna.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `Tarefa "${title(active.id)}" solta ${describeTarget(lookup, String(over.id))}.`
        : `Tarefa "${title(active.id)}" solta fora de uma coluna; nada foi alterado.`,
    onDragCancel: ({ active }) =>
      `Movimento cancelado. Tarefa "${title(active.id)}" voltou à posição original.`,
  };
}
