import { describe, expect, it } from 'vitest';
import { migrateEnvelope, migrations } from './migrations';

describe('migrateEnvelope', () => {
  it('não altera um envelope já na versão alvo', () => {
    const data = { schemaVersion: 1, projects: [], tasks: [] };
    expect(migrateEnvelope(data, {}, 1)).toBe(data);
  });
  it('aplica as migrações em sequência', () => {
    const table = {
      1: (d: unknown) => ({ ...(d as object), schemaVersion: 2, a: true }),
      2: (d: unknown) => ({ ...(d as object), schemaVersion: 3, b: true }),
    };
    expect(migrateEnvelope({ schemaVersion: 1 }, table, 3)).toEqual({
      schemaVersion: 3,
      a: true,
      b: true,
    });
  });
  it('lança quando falta uma migração', () => {
    expect(() => migrateEnvelope({ schemaVersion: 1 }, {}, 2)).toThrow(/Sem migração/);
  });
  it('a tabela real está vazia enquanto a versão atual é 1', () => {
    expect(Object.keys(migrations)).toHaveLength(0);
    const data = { schemaVersion: 1 };
    expect(migrateEnvelope(data)).toBe(data);
  });
});
