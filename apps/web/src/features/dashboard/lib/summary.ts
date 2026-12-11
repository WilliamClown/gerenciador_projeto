import {
  countTasksByStatus,
  isTaskOverdue,
  projectProgress,
  type Project,
  type Task,
  type TaskStatus,
} from '@gerenciador/shared';

export type OverdueTask = { task: Task; project: Project };
export type ProjectProgress = {
  project: Project;
  total: number;
  done: number;
  progress: number;
};
export type DashboardSummary = {
  activeProjects: number;
  totalProjects: number;
  totalTasks: number;
  tasksByStatus: Record<TaskStatus, number>;
  overdue: OverdueTask[];
  progressByProject: ProjectProgress[];
};

/** Atrasadas ordenadas da mais antiga para a mais recente; `today` é data local 'YYYY-MM-DD'. */
export function buildDashboardSummary(
  projects: readonly Project[],
  tasks: readonly Task[],
  today: string,
): DashboardSummary {
  const byId = new Map(projects.map((project) => [project.id, project]));
  const known = tasks.filter((task) => byId.has(task.projectId));

  const overdue: OverdueTask[] = [];
  for (const task of known) {
    const project = byId.get(task.projectId);
    if (project && isTaskOverdue(task, today)) overdue.push({ task, project });
  }
  overdue.sort((a, b) => (a.task.dueDate ?? '').localeCompare(b.task.dueDate ?? ''));

  const progressByProject = projects.map((project) => {
    const own = known.filter((task) => task.projectId === project.id);
    return {
      project,
      total: own.length,
      done: own.filter((task) => task.status === 'done').length,
      progress: projectProgress(own),
    };
  });

  return {
    activeProjects: projects.filter((project) => project.status === 'active').length,
    totalProjects: projects.length,
    totalTasks: known.length,
    tasksByStatus: countTasksByStatus(known),
    overdue,
    progressByProject,
  };
}
