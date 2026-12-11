import { projectProgress, type ProjectId, type Task } from '@gerenciador/shared';

export type ProjectStats = { total: number; done: number; progress: number };

const EMPTY: ProjectStats = { total: 0, done: 0, progress: 0 };

export function statsByProject(tasks: readonly Task[]): ReadonlyMap<ProjectId, ProjectStats> {
  const groups = new Map<ProjectId, Task[]>();
  for (const task of tasks) {
    const group = groups.get(task.projectId);
    if (group) group.push(task);
    else groups.set(task.projectId, [task]);
  }
  return new Map(
    [...groups].map(([id, list]) => [
      id,
      {
        total: list.length,
        done: list.filter((task) => task.status === 'done').length,
        progress: projectProgress(list),
      },
    ]),
  );
}

export function statsFor(stats: ReadonlyMap<ProjectId, ProjectStats>, id: ProjectId): ProjectStats {
  return stats.get(id) ?? EMPTY;
}
