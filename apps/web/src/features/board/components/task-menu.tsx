import { TASK_STATUSES, type Task, type TaskStatus } from '@gerenciador/shared';
import { MoreHorizontal, MoveRight, Pencil, Trash2 } from 'lucide-react';
import { TASK_STATUS_LABELS } from '@/shared/lib/labels';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';

export function TaskMenu({
  task,
  onEdit,
  onDelete,
  onMove,
}: {
  task: Task;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (status: TaskStatus) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          aria-label={`Ações da tarefa ${task.title}`}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden /> Editar
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Mover para</DropdownMenuLabel>
        {TASK_STATUSES.filter((status) => status !== task.status).map((status) => (
          <DropdownMenuItem key={status} onSelect={() => onMove(status)}>
            <MoveRight aria-hidden /> {TASK_STATUS_LABELS[status]}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={onDelete}
          className="text-destructive data-[highlighted]:text-destructive"
        >
          <Trash2 aria-hidden /> Excluir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
