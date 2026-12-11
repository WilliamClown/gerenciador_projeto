import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { Task, TaskStatus } from '@gerenciador/shared';
import { Plus } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { TASK_STATUS_LABELS } from '@/shared/lib/labels';
import { Button } from '@/shared/ui/button';
import { columnDroppableId } from '../lib/board-order';
import { SortableTaskCard, type TaskActions } from './sortable-task-card';

const DOT_CLASS: Record<TaskStatus, string> = {
  todo: 'bg-muted-foreground',
  in_progress: 'bg-primary',
  done: 'bg-success',
};

export function BoardColumn({
  status,
  tasks,
  totalCount,
  today,
  actions,
  onAdd,
}: {
  status: TaskStatus;
  /** Tarefas visíveis (após filtros). */
  tasks: Task[];
  /** Total na coluna, inclusive as ocultas por filtro. */
  totalCount: number;
  today: string;
  actions: TaskActions;
  onAdd: (status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: columnDroppableId(status) });
  const label = TASK_STATUS_LABELS[status];
  const filtered = tasks.length !== totalCount;

  return (
    <section
      aria-labelledby={`coluna-${status}`}
      className={cn(
        'flex min-h-48 flex-col gap-3 rounded-2xl border bg-muted/50 p-3 transition-colors duration-200',
        isOver && 'border-primary/60 bg-accent/60',
      )}
    >
      <header className="flex items-center justify-between gap-2 px-1">
        <h2 id={`coluna-${status}`} className="flex items-center gap-2 text-sm font-semibold">
          <span aria-hidden className={cn('size-2.5 rounded-full', DOT_CLASS[status])} />
          {label}
          <span
            className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground tabular-nums"
            aria-label={
              filtered ? `${tasks.length} de ${totalCount} tarefas` : `${totalCount} tarefas`
            }
          >
            {filtered ? `${tasks.length}/${totalCount}` : totalCount}
          </span>
        </h2>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={`Adicionar tarefa em ${label}`}
          onClick={() => onAdd(status)}
        >
          <Plus aria-hidden />
        </Button>
      </header>
      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <ul
          ref={setNodeRef}
          className="flex flex-1 flex-col gap-2"
          aria-label={`Tarefas em ${label}`}
        >
          {tasks.map((task) => (
            <SortableTaskCard key={task.id} task={task} today={today} actions={actions} />
          ))}
          {tasks.length === 0 ? (
            <li className="flex flex-1 items-center justify-center rounded-xl border border-dashed px-3 py-8 text-center text-xs text-muted-foreground">
              {filtered ? 'Nenhuma tarefa corresponde aos filtros' : 'Nenhuma tarefa aqui'}
            </li>
          ) : null}
        </ul>
      </SortableContext>
    </section>
  );
}
