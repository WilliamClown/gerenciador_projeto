import { projectSchema, taskSchema, type Project, type Task } from '@gerenciador/shared';
import { CURRENT_SCHEMA_VERSION, type Envelope } from './storage-schema';

export type SanitizeResult = {
  envelope: Envelope;
  discardedProjects: number;
  discardedTasks: number;
  orphanTasks: number;
};

/** Valida item a item e descarta só os ruins: inválidos, duplicados e tarefas sem projeto. */
export function sanitizeEnvelope(rawProjects: unknown[], rawTasks: unknown[]): SanitizeResult {
  const projects: Project[] = [];
  const projectIds = new Set<string>();
  for (const item of rawProjects) {
    const result = projectSchema.safeParse(item);
    if (result.success && !projectIds.has(result.data.id)) {
      projectIds.add(result.data.id);
      projects.push(result.data);
    }
  }

  const tasks: Task[] = [];
  const taskIds = new Set<string>();
  let orphanTasks = 0;
  let discardedTasks = 0;
  for (const item of rawTasks) {
    const result = taskSchema.safeParse(item);
    if (!result.success || taskIds.has(result.data.id)) {
      discardedTasks += 1;
    } else if (!projectIds.has(result.data.projectId)) {
      orphanTasks += 1;
    } else {
      taskIds.add(result.data.id);
      tasks.push(result.data);
    }
  }

  return {
    envelope: { schemaVersion: CURRENT_SCHEMA_VERSION, projects, tasks },
    discardedProjects: rawProjects.length - projects.length,
    discardedTasks,
    orphanTasks,
  };
}
