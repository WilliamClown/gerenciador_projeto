import {
  createProjectInputSchema,
  type CreateProjectInput,
  type Project,
  type ProjectColor,
  type ProjectStatus,
} from '@gerenciador/shared';

export type ProjectFormValues = {
  name: string;
  description: string;
  color: ProjectColor;
  status: ProjectStatus;
  dueDate: string;
};

export type ProjectFormErrors = Partial<Record<keyof ProjectFormValues, string>>;

export const EMPTY_PROJECT_FORM: ProjectFormValues = {
  name: '',
  description: '',
  color: 'blue',
  status: 'active',
  dueDate: '',
};

export function formValuesFromProject(project: Project): ProjectFormValues {
  return {
    name: project.name,
    description: project.description,
    color: project.color,
    status: project.status,
    dueDate: project.dueDate ?? '',
  };
}

export type ProjectFormResult =
  { ok: true; data: CreateProjectInput } | { ok: false; errors: ProjectFormErrors };

export function parseProjectForm(values: ProjectFormValues): ProjectFormResult {
  const result = createProjectInputSchema.safeParse({
    ...values,
    dueDate: values.dueDate === '' ? null : values.dueDate,
  });
  if (result.success) return { ok: true, data: result.data };
  const errors: ProjectFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof ProjectFormValues | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors };
}
