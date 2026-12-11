import { z } from 'zod';

export const PROJECT_COLORS = [
  'slate',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
] as const;
export const PROJECT_STATUSES = ['active', 'paused', 'completed'] as const;

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, 'Data inválida');

const isoDateTimeSchema = z.iso.datetime();

export const projectColorSchema = z.enum(PROJECT_COLORS);
export const projectStatusSchema = z.enum(PROJECT_STATUSES);

export const projectNameSchema = z
  .string()
  .trim()
  .min(1, 'O nome é obrigatório')
  .max(80, 'O nome deve ter no máximo 80 caracteres');
const projectDescriptionSchema = z
  .string()
  .max(2000, 'A descrição deve ter no máximo 2000 caracteres');

export const projectSchema = z.object({
  id: z.string().min(1),
  name: projectNameSchema,
  description: projectDescriptionSchema,
  color: projectColorSchema,
  status: projectStatusSchema,
  dueDate: dateOnlySchema.nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});

export const createProjectInputSchema = z.object({
  name: projectNameSchema,
  description: projectDescriptionSchema.optional(),
  color: projectColorSchema.optional(),
  status: projectStatusSchema.optional(),
  dueDate: dateOnlySchema.nullable().optional(),
});

export const updateProjectInputSchema = createProjectInputSchema.partial();

export type ProjectId = string;
export type ProjectColor = z.infer<typeof projectColorSchema>;
export type ProjectStatus = z.infer<typeof projectStatusSchema>;
export type Project = z.infer<typeof projectSchema>;
export type CreateProjectInput = z.infer<typeof createProjectInputSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectInputSchema>;
