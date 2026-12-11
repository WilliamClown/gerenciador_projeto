import type { Task, TaskStatus } from './task';

type TaskLike = Pick<Task, 'dueDate' | 'status'>;

/** `today` é data local 'YYYY-MM-DD'; nunca lemos o relógio aqui para manter a função pura. */
export function isTaskOverdue(task: TaskLike, today: string): boolean {
  return task.dueDate !== null && task.dueDate < today && task.status !== 'done';
}

export function projectProgress(tasks: readonly Pick<Task, 'status'>[]): number {
  if (tasks.length === 0) return 0;
  const done = tasks.filter((task) => task.status === 'done').length;
  return done / tasks.length;
}

export function countTasksByStatus(
  tasks: readonly Pick<Task, 'status'>[],
): Record<TaskStatus, number> {
  const counts: Record<TaskStatus, number> = { todo: 0, in_progress: 0, done: 0 };
  for (const task of tasks) counts[task.status] += 1;
  return counts;
}
