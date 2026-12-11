import {
  createTaskInputSchema,
  moveTaskInputSchema,
  updateTaskInputSchema,
  TASK_STATUSES,
  type CreateTaskInput,
  type MoveTaskInput,
  type ProjectId,
  type Task,
  type TaskId,
  type UpdateTaskInput,
} from '@gerenciador/shared';
import { NotFoundError } from '../errors';
import type { TaskRepository } from '../repositories';
import type { LocalStorageDatabase } from './local-storage-db';
import { needsRenumber, positionForIndex } from './position';
import { parseInput, stripUndefined } from './validation';

const byPosition = (a: Task, b: Task) => a.position - b.position;
const statusOrder = (task: Task) => TASK_STATUSES.indexOf(task.status);

export class LocalTaskRepository implements TaskRepository {
  constructor(
    private readonly db: LocalStorageDatabase,
    private readonly createId: () => string,
    private readonly now: () => string,
  ) {}

  async list(filter?: { projectId?: ProjectId }): Promise<Task[]> {
    const projectId = filter?.projectId;
    return this.db
      .read()
      .tasks.filter((task) => projectId === undefined || task.projectId === projectId)
      .sort((a, b) => statusOrder(a) - statusOrder(b) || byPosition(a, b));
  }

  async getById(id: TaskId): Promise<Task | null> {
    return this.db.read().tasks.find((task) => task.id === id) ?? null;
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const data = parseInput(createTaskInputSchema, input);
    const current = this.db.read();
    if (!current.projects.some((project) => project.id === data.projectId)) {
      throw new NotFoundError('project', data.projectId);
    }
    const status = data.status ?? 'todo';
    const column = current.tasks.filter(
      (task) => task.projectId === data.projectId && task.status === status,
    );
    const timestamp = this.now();
    const task: Task = {
      id: this.createId(),
      projectId: data.projectId,
      title: data.title,
      description: data.description ?? '',
      status,
      priority: data.priority ?? 'medium',
      dueDate: data.dueDate ?? null,
      position: positionForIndex(
        column.sort(byPosition).map((t) => t.position),
        column.length,
      ),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.db.write({ ...current, tasks: [...current.tasks, task] });
    return task;
  }

  async update(id: TaskId, patch: UpdateTaskInput): Promise<Task> {
    const data = stripUndefined(parseInput(updateTaskInputSchema, patch));
    const current = this.db.read();
    const existing = current.tasks.find((task) => task.id === id);
    if (!existing) throw new NotFoundError('task', id);
    const updated: Task = { ...existing, ...data, updatedAt: this.now() };
    this.db.write({
      ...current,
      tasks: current.tasks.map((task) => (task.id === id ? updated : task)),
    });
    return updated;
  }

  async move(id: TaskId, input: MoveTaskInput): Promise<Task> {
    const { status, index } = parseInput(moveTaskInputSchema, input);
    const current = this.db.read();
    const existing = current.tasks.find((task) => task.id === id);
    if (!existing) throw new NotFoundError('task', id);

    const destination = current.tasks
      .filter((t) => t.projectId === existing.projectId && t.status === status && t.id !== id)
      .sort(byPosition);
    const at = Math.min(index, destination.length);
    const position = positionForIndex(
      destination.map((t) => t.position),
      at,
    );
    const moved: Task = { ...existing, status, position, updatedAt: this.now() };

    const ordered = [...destination.slice(0, at), moved, ...destination.slice(at)];
    const renumber = needsRenumber(ordered.map((t) => t.position));
    const newPositions = new Map(ordered.map((t, i) => [t.id, renumber ? i : t.position]));

    const tasks = current.tasks.map((task) => {
      if (task.id === id) return { ...moved, position: newPositions.get(id) ?? position };
      const renumbered = renumber ? newPositions.get(task.id) : undefined;
      return renumbered === undefined ? task : { ...task, position: renumbered };
    });
    this.db.write({ ...current, tasks });
    return tasks.find((task) => task.id === id) as Task;
  }

  async remove(id: TaskId): Promise<void> {
    const current = this.db.read();
    if (!current.tasks.some((task) => task.id === id)) throw new NotFoundError('task', id);
    this.db.write({ ...current, tasks: current.tasks.filter((task) => task.id !== id) });
  }
}
