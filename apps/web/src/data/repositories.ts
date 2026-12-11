import type {
  CreateProjectInput,
  CreateTaskInput,
  MoveTaskInput,
  Project,
  ProjectId,
  Task,
  TaskId,
  UpdateProjectInput,
  UpdateTaskInput,
} from '@gerenciador/shared';

export interface ProjectRepository {
  /** Ordenado por updatedAt desc. */
  list(): Promise<Project[]>;
  getById(id: ProjectId): Promise<Project | null>;
  create(input: CreateProjectInput): Promise<Project>;
  update(id: ProjectId, patch: UpdateProjectInput): Promise<Project>;
  /** Remove também as tarefas do projeto. */
  remove(id: ProjectId): Promise<void>;
}

export interface TaskRepository {
  /** Ordenado por status (todo, in_progress, done) e depois por position. */
  list(filter?: { projectId?: ProjectId }): Promise<Task[]>;
  getById(id: TaskId): Promise<Task | null>;
  /** Entra no fim da coluna. */
  create(input: CreateTaskInput): Promise<Task>;
  update(id: TaskId, patch: UpdateTaskInput): Promise<Task>;
  /** Muda coluna e/ou ordem. */
  move(id: TaskId, input: MoveTaskInput): Promise<Task>;
  remove(id: TaskId): Promise<void>;
}

export type Repositories = { projects: ProjectRepository; tasks: TaskRepository };
