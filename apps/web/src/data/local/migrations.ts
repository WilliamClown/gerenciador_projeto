import { CURRENT_SCHEMA_VERSION } from './storage-schema';

/** migrations[n] converte um envelope da versão n para n+1. Funções puras. */
export const migrations: Record<number, (data: unknown) => unknown> = {};

export function migrateEnvelope(
  data: { schemaVersion: number },
  table: Record<number, (data: unknown) => unknown> = migrations,
  target: number = CURRENT_SCHEMA_VERSION,
): unknown {
  let current: unknown = data;
  for (let version = data.schemaVersion; version < target; version += 1) {
    const step = table[version];
    if (!step) throw new Error(`Sem migração da versão ${version} para ${version + 1}`);
    current = step(current);
  }
  return current;
}
