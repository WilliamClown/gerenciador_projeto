import { z } from 'zod';
import { dateOnlySchema } from './project';

export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;

export const taskStatusSchema = z.enum(TASK_STATUSES);
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);

const taskTitleSchema = z
  .string()
  .trim()
  .min(1, 'O título é obrigatório')
  .max(200, 'O título deve ter no máximo 200 caracteres');
const taskDescriptionSchema = z
  .string()
  .max(5000, 'A descrição deve ter no máximo 5000 caracteres');

export const taskSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  title: taskTitleSchema,
  description: taskDescriptionSchema,
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueDate: dateOnlySchema.nullable(),
  position: z.number().finite(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const createTaskInputSchema = z.object({
  projectId: z.string().min(1),
  title: taskTitleSchema,
  description: taskDescriptionSchema.optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: dateOnlySchema.nullable().optional(),
});

// status e position só mudam por move, para a regra de ordenação ficar em um lugar só.
export const updateTaskInputSchema = z.object({
  title: taskTitleSchema.optional(),
  description: taskDescriptionSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: dateOnlySchema.nullable().optional(),
});

export const moveTaskInputSchema = z.object({
  status: taskStatusSchema,
  index: z.number().int().min(0),
});

export type TaskId = string;
export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type TaskPriority = z.infer<typeof taskPrioritySchema>;
export type Task = z.infer<typeof taskSchema>;
export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskInputSchema>;
