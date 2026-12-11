import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task, TaskStatus } from '@gerenciador/shared';
import { GripVertical } from 'lucide-react';
import { TaskCardView } from './task-card';
import { TaskMenu } from './task-menu';

export type TaskActions = {
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
};

export function SortableTaskCard({
  task,
  today,
  actions,
}: {
  task: Task;
  today: string;
  actions: TaskActions;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <TaskCardView
        task={task}
        today={today}
        isDragging={isDragging}
        onOpen={() => actions.onEdit(task)}
        handle={
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Arrastar tarefa ${task.title}`}
            className="mt-0.5 flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:cursor-grabbing"
          >
            <GripVertical aria-hidden className="size-4" />
          </button>
        }
        menu={
          <TaskMenu
            task={task}
            onEdit={() => actions.onEdit(task)}
            onDelete={() => actions.onDelete(task)}
            onMove={(status) => actions.onMove(task, status)}
          />
        }
      />
    </li>
  );
}
