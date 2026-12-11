import { DndContext, DragOverlay } from '@dnd-kit/core';
import { TASK_STATUSES, type ProjectId, type Task, type TaskStatus } from '@gerenciador/shared';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDeleteTask, useMoveTask } from '@/shared/api';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { TASK_STATUS_LABELS } from '@/shared/lib/labels';
import { useBoardDnd, collisionDetection } from '../hooks/use-board-dnd';
import { SCREEN_READER_INSTRUCTIONS } from '../lib/announcements';
import { groupTasksByStatus } from '../lib/board-order';
import { BoardColumn } from './board-column';
import type { TaskActions } from './sortable-task-card';
import { TaskCardView } from './task-card';
import { TaskFormDialog } from './task-form-dialog';

/** Alvo do diálogo de tarefa: `null` fechado; sem `task` é criação na coluna `status`. */
export type TaskFormTarget = { task?: Task; status: TaskStatus } | null;

export function Board({
  projectId,
  tasks,
  visibleTasks,
  today,
  formTarget,
  onFormTargetChange,
}: {
  projectId: ProjectId;
  tasks: Task[];
  /** `tasks` já filtradas; as ocultas continuam em `tasks` para manter a ordem relativa. */
  visibleTasks: Task[];
  today: string;
  formTarget: TaskFormTarget;
  onFormTargetChange: (target: TaskFormTarget) => void;
}) {
  const move = useMoveTask(projectId);
  const remove = useDeleteTask();
  const [deleting, setDeleting] = useState<Task | null>(null);

  const allColumns = useMemo(() => groupTasksByStatus(tasks), [tasks]);
  const visibleColumns = useMemo(() => groupTasksByStatus(visibleTasks), [visibleTasks]);

  const dnd = useBoardDnd({
    columns: allColumns,
    tasks,
    onMove: (id, destination) => move.mutate({ id, ...destination }),
  });

  const actions: TaskActions = {
    onEdit: (task) => onFormTargetChange({ task, status: task.status }),
    onDelete: setDeleting,
    // Em outra coluna, `index` = tamanho da coluna de destino: vai para o fim.
    onMove: (task, status) =>
      move.mutate(
        { id: task.id, status, index: allColumns[status].length },
        { onSuccess: () => toast.success(`Tarefa movida para ${TASK_STATUS_LABELS[status]}.`) },
      ),
  };

  return (
    <>
      <DndContext
        sensors={dnd.sensors}
        collisionDetection={collisionDetection}
        accessibility={{
          announcements: dnd.announcements,
          screenReaderInstructions: SCREEN_READER_INSTRUCTIONS,
          restoreFocus: true,
        }}
        onDragStart={dnd.onDragStart}
        onDragEnd={dnd.onDragEnd}
        onDragCancel={dnd.onDragCancel}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          {TASK_STATUSES.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              tasks={visibleColumns[status]}
              totalCount={allColumns[status].length}
              today={today}
              actions={actions}
              onAdd={(columnStatus) => onFormTargetChange({ status: columnStatus })}
            />
          ))}
        </div>
        <DragOverlay>
          {dnd.activeTask ? <TaskCardView task={dnd.activeTask} today={today} isOverlay /> : null}
        </DragOverlay>
      </DndContext>

      {formTarget ? (
        <TaskFormDialog
          open
          projectId={projectId}
          task={formTarget.task}
          status={formTarget.status}
          onOpenChange={(open) => !open && onFormTargetChange(null)}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Excluir "${deleting?.title ?? ''}"?`}
        description="Essa ação não pode ser desfeita."
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, { onSuccess: () => toast.success('Tarefa excluída.') });
          setDeleting(null);
        }}
      />
    </>
  );
}
