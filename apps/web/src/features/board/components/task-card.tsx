import { isTaskOverdue, type Task, type TaskPriority } from '@gerenciador/shared';
import { CalendarDays, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatDate } from '@/shared/lib/format';
import { TASK_PRIORITY_LABELS } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';

const PRIORITY_VARIANT = { low: 'secondary', medium: 'warning', high: 'destructive' } as const;

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <Badge variant={PRIORITY_VARIANT[priority]}>
      Prioridade {TASK_PRIORITY_LABELS[priority].toLowerCase()}
    </Badge>
  );
}

/** Apresentação pura do cartão; arrastar e menu entram por `handle` e `menu`. */
export function TaskCardView({
  task,
  today,
  handle,
  menu,
  onOpen,
  isDragging = false,
  isOverlay = false,
}: {
  task: Task;
  today: string;
  handle?: ReactNode;
  menu?: ReactNode;
  onOpen?: () => void;
  isDragging?: boolean;
  isOverlay?: boolean;
}) {
  const overdue = isTaskOverdue(task, today);
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-xl border bg-card p-3 shadow-soft transition-all duration-200 hover:border-primary/40 hover:shadow-md',
        overdue && 'border-destructive/50 bg-destructive/5',
        isDragging && 'opacity-40',
        isOverlay && 'rotate-1 cursor-grabbing border-primary shadow-xl',
      )}
    >
      <div className="flex items-start gap-1">
        {handle}
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            className="min-w-0 flex-1 rounded-sm py-1 text-left text-sm leading-snug font-medium break-words"
          >
            {task.title}
          </button>
        ) : (
          <p className="min-w-0 flex-1 py-1 text-sm leading-snug font-medium break-words">
            {task.title}
          </p>
        )}
        {menu}
      </div>
      {task.description ? (
        <p className="line-clamp-2 pl-8 text-xs text-muted-foreground">{task.description}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 pl-8">
        <PriorityBadge priority={task.priority} />
        {task.dueDate ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 text-xs',
              overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
            )}
          >
            {overdue ? (
              <TriangleAlert aria-hidden className="size-3.5" />
            ) : (
              <CalendarDays aria-hidden className="size-3.5" />
            )}
            {overdue ? 'Atrasada · ' : 'Vence em '}
            {formatDate(task.dueDate)}
          </span>
        ) : null}
      </div>
    </div>
  );
}
