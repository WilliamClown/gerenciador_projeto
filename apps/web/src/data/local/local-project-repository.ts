import {
  createProjectInputSchema,
  updateProjectInputSchema,
  type CreateProjectInput,
  type Project,
  type ProjectId,
  type UpdateProjectInput,
} from '@gerenciador/shared';
import { NotFoundError } from '../errors';
import type { ProjectRepository } from '../repositories';
import type { LocalStorageDatabase } from './local-storage-db';
import { parseInput, stripUndefined } from './validation';

export class LocalProjectRepository implements ProjectRepository {
  constructor(
    private readonly db: LocalStorageDatabase,
    private readonly createId: () => string,
    private readonly now: () => string,
  ) {}

  async list(): Promise<Project[]> {
    return [...this.db.read().projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getById(id: ProjectId): Promise<Project | null> {
    return this.db.read().projects.find((project) => project.id === id) ?? null;
  }

  async create(input: CreateProjectInput): Promise<Project> {
    const data = parseInput(createProjectInputSchema, input);
    const timestamp = this.now();
    const project: Project = {
      id: this.createId(),
      name: data.name,
      description: data.description ?? '',
      color: data.color ?? 'blue',
      status: data.status ?? 'active',
      dueDate: data.dueDate ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const current = this.db.read();
    this.db.write({ ...current, projects: [...current.projects, project] });
    return project;
  }

  async update(id: ProjectId, patch: UpdateProjectInput): Promise<Project> {
    const data = stripUndefined(parseInput(updateProjectInputSchema, patch));
    const current = this.db.read();
    const existing = current.projects.find((project) => project.id === id);
    if (!existing) throw new NotFoundError('project', id);
    const updated: Project = { ...existing, ...data, updatedAt: this.now() };
    this.db.write({
      ...current,
      projects: current.projects.map((project) => (project.id === id ? updated : project)),
    });
    return updated;
  }

  async remove(id: ProjectId): Promise<void> {
    const current = this.db.read();
    if (!current.projects.some((project) => project.id === id))
      throw new NotFoundError('project', id);
    this.db.write({
      ...current,
      projects: current.projects.filter((project) => project.id !== id),
      tasks: current.tasks.filter((task) => task.projectId !== id),
    });
  }
}
