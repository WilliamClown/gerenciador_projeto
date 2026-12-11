import {
  createTaskInputSchema,
  type ProjectId,
  type Task,
  type TaskPriority,
} from '@gerenciador/shared';

export type TaskFormValues = {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
};

export type TaskFormErrors = Partial<Record<keyof TaskFormValues, string>>;

export const EMPTY_TASK_FORM: TaskFormValues = {
  title: '',
  description: '',
  priority: 'medium',
  dueDate: '',
};

export function formValuesFromTask(task: Task): TaskFormValues {
  return {
    title: task.title,
    description: task.description,
    priority: task.priority,
    dueDate: task.dueDate ?? '',
  };
}

export type TaskFormData = {
  title: string;
  description?: string;
  priority?: TaskPriority;
  dueDate?: string | null;
};
export type TaskFormResult =
  { ok: true; data: TaskFormData } | { ok: false; errors: TaskFormErrors };

export function parseTaskForm(values: TaskFormValues, projectId: ProjectId): TaskFormResult {
  const result = createTaskInputSchema.safeParse({
    ...values,
    projectId,
    dueDate: values.dueDate === '' ? null : values.dueDate,
  });
  if (result.success) {
    const { title, description, priority, dueDate } = result.data;
    return { ok: true, data: { title, description, priority, dueDate } };
  }
  const errors: TaskFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && field in EMPTY_TASK_FORM) {
      errors[field as keyof TaskFormValues] ??= issue.message;
    }
  }
  return { ok: false, errors };
}
