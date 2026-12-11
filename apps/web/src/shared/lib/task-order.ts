import type { Task, TaskId, TaskStatus } from '@gerenciador/shared';

/** Destino de um movimento: coluna e índice 0-based na coluna sem a própria tarefa. */
export type Destination = { status: TaskStatus; index: number };

/** Aplica o movimento em memória (atualização otimista); a fonte da verdade continua sendo o repositório. */
export function applyMove(tasks: readonly Task[], id: TaskId, destination: Destination): Task[] {
  const active = tasks.find((task) => task.id === id);
  if (!active) return [...tasks];

  const column = tasks
    .filter(
      (task) =>
        task.projectId === active.projectId && task.status === destination.status && task.id !== id,
    )
    .sort((a, b) => a.position - b.position);
  const at = Math.min(destination.index, column.length);
  const ordered = [
    ...column.slice(0, at),
    { ...active, status: destination.status },
    ...column.slice(at),
  ];
  const positions = new Map(ordered.map((task, index) => [task.id, index]));

  return tasks.map((task) => {
    const position = positions.get(task.id);
    if (position === undefined) return task;
    return task.id === id
      ? { ...task, status: destination.status, position }
      : { ...task, position };
  });
}
