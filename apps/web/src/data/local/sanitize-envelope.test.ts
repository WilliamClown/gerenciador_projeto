import { describe, expect, it } from 'vitest';
import { sanitizeEnvelope } from './sanitize-envelope';
import { validProject, validTask } from './test-helpers';

describe('sanitizeEnvelope', () => {
  it('mantém tudo que é válido, sem descartes', () => {
    const result = sanitizeEnvelope([validProject('p1')], [validTask('t1', 'p1')]);
    expect(result.envelope.projects.map((p) => p.id)).toEqual(['p1']);
    expect(result.envelope.tasks.map((t) => t.id)).toEqual(['t1']);
    expect(result).toMatchObject({ discardedProjects: 0, discardedTasks: 0, orphanTasks: 0 });
    expect(result.envelope.schemaVersion).toBe(1);
  });

  it('descarta projetos inválidos e duplicados', () => {
    const result = sanitizeEnvelope([validProject('p1'), { id: 'p2' }, validProject('p1')], []);
    expect(result.envelope.projects.map((p) => p.id)).toEqual(['p1']);
    expect(result.discardedProjects).toBe(2);
  });

  it('descarta tarefas inválidas e duplicadas', () => {
    const result = sanitizeEnvelope(
      [validProject('p1')],
      [validTask('t1', 'p1'), validTask('t2', 'p1', { status: 'blocked' }), validTask('t1', 'p1')],
    );
    expect(result.envelope.tasks.map((t) => t.id)).toEqual(['t1']);
    expect(result.discardedTasks).toBe(2);
    expect(result.orphanTasks).toBe(0);
  });

  it('conta separado as tarefas cujo projeto não existe', () => {
    const result = sanitizeEnvelope([validProject('p1')], [validTask('t1', 'fantasma')]);
    expect(result.envelope.tasks).toEqual([]);
    expect(result.orphanTasks).toBe(1);
    expect(result.discardedTasks).toBe(0);
  });

  it('tarefa de projeto descartado vira órfã', () => {
    const result = sanitizeEnvelope([{ id: 'p1' }], [validTask('t1', 'p1')]);
    expect(result).toMatchObject({ discardedProjects: 1, orphanTasks: 1 });
  });
});
