import {
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type Active,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type Over,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { Task, TaskId } from '@gerenciador/shared';
import { useMemo, useState } from 'react';
import type { Destination } from '@/shared/lib/task-order';
import { createAnnouncements } from '../lib/announcements';
import { parseColumnId, resolveDrop, type Columns } from '../lib/board-order';

/** Prefere o cartão sob o ponteiro (precisão de índice); cai para a coluna e depois para a mais próxima. */
export const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const card = hits.find((hit) => parseColumnId(hit.id) === null);
  if (card) return [card];
  if (hits.length > 0) return hits;
  return closestCorners(args);
};

function isBelow(active: Active, over: Over): boolean {
  const rect = active.rect.current.translated;
  return rect ? rect.top > over.rect.top + over.rect.height / 2 : false;
}

export function useBoardDnd({
  columns,
  tasks,
  onMove,
}: {
  /** Colunas completas, inclusive tarefas ocultas por filtro. */
  columns: Columns;
  tasks: readonly Task[];
  onMove: (id: TaskId, destination: Destination) => void;
}) {
  const [activeId, setActiveId] = useState<TaskId | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const announcements = useMemo(
    () =>
      createAnnouncements({
        titleOf: (id) => tasks.find((task) => task.id === id)?.title ?? 'sem título',
        locate: (id) => {
          const task = tasks.find((item) => item.id === id);
          if (!task) return null;
          const position = columns[task.status].findIndex((item) => item.id === id) + 1;
          return { status: task.status, position };
        },
      }),
    [columns, tasks],
  );

  function handleDragStart({ active }: DragStartEvent) {
    setActiveId(String(active.id));
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (!over) return;
    const destination = resolveDrop(
      columns,
      String(active.id),
      String(over.id),
      isBelow(active, over),
    );
    if (destination) onMove(String(active.id), destination);
  }

  return {
    sensors,
    announcements,
    activeTask: tasks.find((task) => task.id === activeId) ?? null,
    onDragStart: handleDragStart,
    onDragEnd: handleDragEnd,
    onDragCancel: () => setActiveId(null),
  };
}
