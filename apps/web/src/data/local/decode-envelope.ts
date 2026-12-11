import { migrateEnvelope } from './migrations';
import { CURRENT_SCHEMA_VERSION, rawEnvelopeSchema, versionedSchema } from './storage-schema';

export type DecodeResult =
  /** JSON inválido, fora do schema, sem versão ou migração que lança. */
  | { kind: 'invalid' }
  /** Dados gravados por uma versão do app mais nova que esta. */
  | { kind: 'future-version' }
  /** Casca válida e já migrada; os itens ainda não foram validados um a um. */
  | { kind: 'decoded'; migrated: boolean; projects: unknown[]; tasks: unknown[] };

export type DecodeOptions = {
  migrate?: typeof migrateEnvelope;
  currentVersion?: number;
};

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** Texto bruto do storage -> casca do envelope na versão atual. Pura: não lê nem grava nada. */
export function decodeEnvelope(
  raw: string,
  { migrate = migrateEnvelope, currentVersion = CURRENT_SCHEMA_VERSION }: DecodeOptions = {},
): DecodeResult {
  const version = versionedSchema.safeParse(parseJson(raw));
  if (!version.success) return { kind: 'invalid' };
  if (version.data.schemaVersion > currentVersion) return { kind: 'future-version' };

  let migrated: unknown;
  try {
    migrated = migrate(version.data);
  } catch {
    return { kind: 'invalid' };
  }
  const shape = rawEnvelopeSchema.safeParse(migrated);
  if (!shape.success) return { kind: 'invalid' };

  return {
    kind: 'decoded',
    migrated: version.data.schemaVersion !== currentVersion,
    projects: shape.data.projects,
    tasks: shape.data.tasks,
  };
}
