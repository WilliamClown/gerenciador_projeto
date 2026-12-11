import type { Project, Task } from '@gerenciador/shared';
import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1;
export const DATA_KEY = 'gerenciador-projeto:data';
export const BACKUP_KEY_PREFIX = 'gerenciador-projeto:backup:';

/** Só a casca é validada aqui; cada item é validado depois, um a um, para descartar só os ruins. */
export const rawEnvelopeSchema = z.object({
  schemaVersion: z.number().int().min(1),
  projects: z.array(z.unknown()),
  tasks: z.array(z.unknown()),
});

export const versionedSchema = z.object({ schemaVersion: z.number().int().min(1) }).loose();

export type Envelope = {
  schemaVersion: number;
  projects: Project[];
  tasks: Task[];
};

export const emptyEnvelope = (): Envelope => ({
  schemaVersion: CURRENT_SCHEMA_VERSION,
  projects: [],
  tasks: [],
});
