import { describe, expect, it, vi } from 'vitest';
import { decodeEnvelope } from './decode-envelope';

const env = (extra: object = {}) =>
  JSON.stringify({ schemaVersion: 1, projects: [], tasks: [], ...extra });

describe('decodeEnvelope', () => {
  it('devolve os itens crus de um envelope atual, sem migrar', () => {
    const migrate = vi.fn((data: unknown) => data);
    expect(decodeEnvelope(env({ projects: [{ x: 1 }] }), { migrate })).toEqual({
      kind: 'decoded',
      migrated: false,
      projects: [{ x: 1 }],
      tasks: [],
    });
  });

  it.each([
    ['JSON inválido', '{nao eh json'],
    ['array no topo', '[]'],
    ['sem schemaVersion', JSON.stringify({ projects: [], tasks: [] })],
    ['schemaVersion 0', env({ schemaVersion: 0 })],
    ['schemaVersion não numérico', env({ schemaVersion: 'x' })],
    ['projects que não é lista', env({ projects: 'oi' })],
  ])('%s é inválido', (_name, raw) => {
    expect(decodeEnvelope(raw)).toEqual({ kind: 'invalid' });
  });

  it('versão maior que a atual é future-version, sem tentar migrar', () => {
    const migrate = vi.fn();
    expect(decodeEnvelope(env({ schemaVersion: 3 }), { migrate, currentVersion: 2 })).toEqual({
      kind: 'future-version',
    });
    expect(migrate).not.toHaveBeenCalled();
  });

  it('versão antiga passa pela migração e marca migrated', () => {
    const migrate = vi.fn((data: object) => ({ ...data, schemaVersion: 2 }));
    const result = decodeEnvelope(env(), { migrate, currentVersion: 2 });
    expect(migrate).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ kind: 'decoded', migrated: true });
  });

  it('migração que lança é inválido', () => {
    const migrate = () => {
      throw new Error('quebrada');
    };
    expect(decodeEnvelope(env(), { migrate, currentVersion: 2 })).toEqual({ kind: 'invalid' });
  });

  it('migração que devolve algo fora do schema é inválido', () => {
    expect(decodeEnvelope(env(), { migrate: () => 'lixo', currentVersion: 2 })).toEqual({
      kind: 'invalid',
    });
  });
});
