import type { Task, TaskStatus } from '@gerenciador/shared';
import { describe, expect, it } from 'vitest';
import { applyMove } from './task-order';

const task = (id: string, status: TaskStatus, position: number, projectId = 'p'): Task => ({
  id,
  projectId,
  title: id,
  description: '',
  status,
  priority: 'medium',
  dueDate: null,
  position,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
});

const tasks = [
  task('c', 'todo', 2),
  task('a', 'todo', 0),
  task('b', 'todo', 1),
  task('x', 'in_progress', 0),
  task('y', 'in_progress', 1),
];

describe('applyMove', () => {
  const idsOf = (list: Task[], status: TaskStatus) =>
    list
      .filter((t) => t.status === status)
      .sort((p, q) => p.position - q.position)
      .map((t) => t.id);

  it('reordena dentro da coluna', () => {
    const result = applyMove(tasks, 'a', { status: 'todo', index: 2 });
    expect(idsOf(result, 'todo')).toEqual(['b', 'c', 'a']);
  });
  it('move para outra coluna na posição pedida', () => {
    const result = applyMove(tasks, 'a', { status: 'in_progress', index: 1 });
    expect(idsOf(result, 'in_progress')).toEqual(['x', 'a', 'y']);
    expect(idsOf(result, 'todo')).toEqual(['b', 'c']);
    expect(result.find((t) => t.id === 'a')?.status).toBe('in_progress');
  });
  it('coluna vazia e índice além do fim', () => {
    expect(idsOf(applyMove(tasks, 'a', { status: 'done', index: 9 }), 'done')).toEqual(['a']);
  });
  it('índice 0 coloca no topo', () => {
    expect(idsOf(applyMove(tasks, 'c', { status: 'todo', index: 0 }), 'todo')).toEqual([
      'c',
      'a',
      'b',
    ]);
  });
  it('não muta a entrada e ignora ids desconhecidos', () => {
    const copy = structuredClone(tasks);
    applyMove(tasks, 'a', { status: 'done', index: 0 });
    expect(tasks).toEqual(copy);
    expect(applyMove(tasks, 'zzz', { status: 'done', index: 0 })).toEqual(tasks);
  });
  it('não mexe em tarefas de outros projetos', () => {
    const mixed = [...tasks, task('o', 'done', 0, 'other')];
    const result = applyMove(mixed, 'a', { status: 'done', index: 0 });
    expect(result.find((t) => t.id === 'o')?.position).toBe(0);
    expect(result.find((t) => t.id === 'a')?.position).toBe(0);
  });
});
