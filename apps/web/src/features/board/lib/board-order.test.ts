import type { Task, TaskStatus } from '@gerenciador/shared';
import { describe, expect, it } from 'vitest';
import { columnDroppableId, groupTasksByStatus, parseColumnId, resolveDrop } from './board-order';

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

describe('column ids', () => {
  it('ida e volta', () => {
    expect(parseColumnId(columnDroppableId('done'))).toBe('done');
  });
  it('rejeita ids de tarefa e colunas desconhecidas', () => {
    expect(parseColumnId('abc')).toBeNull();
    expect(parseColumnId('column:blocked')).toBeNull();
  });
});

describe('groupTasksByStatus', () => {
  it('agrupa e ordena por position', () => {
    const columns = groupTasksByStatus(tasks);
    expect(columns.todo.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(columns.in_progress.map((t) => t.id)).toEqual(['x', 'y']);
    expect(columns.done).toEqual([]);
  });
});

describe('resolveDrop', () => {
  const columns = groupTasksByStatus(tasks);

  it('mesma coluna: descer sobre o último vai para o fim', () => {
    expect(resolveDrop(columns, 'a', 'c')).toEqual({ status: 'todo', index: 2 });
  });
  it('mesma coluna: subir sobre o primeiro vai para o início', () => {
    expect(resolveDrop(columns, 'c', 'a')).toEqual({ status: 'todo', index: 0 });
  });
  it('mesma coluna: trocar com o vizinho', () => {
    expect(resolveDrop(columns, 'a', 'b')).toEqual({ status: 'todo', index: 1 });
  });
  it('soltar sobre si mesma não altera nada', () => {
    expect(resolveDrop(columns, 'b', 'b')).toBeNull();
  });
  it('outra coluna: entra antes do cartão sobre o qual soltou', () => {
    expect(resolveDrop(columns, 'a', 'x')).toEqual({ status: 'in_progress', index: 0 });
    expect(resolveDrop(columns, 'a', 'y')).toEqual({ status: 'in_progress', index: 1 });
  });
  it('outra coluna: abaixo do alvo entra depois dele (índice na ponta final)', () => {
    expect(resolveDrop(columns, 'a', 'y', true)).toEqual({ status: 'in_progress', index: 2 });
  });
  it('coluna vazia: índice 0', () => {
    expect(resolveDrop(columns, 'a', columnDroppableId('done'))).toEqual({
      status: 'done',
      index: 0,
    });
  });
  it('soltar na área da coluna (não em cartão) vai para o fim', () => {
    expect(resolveDrop(columns, 'a', columnDroppableId('in_progress'))).toEqual({
      status: 'in_progress',
      index: 2,
    });
  });
  it('soltar na própria coluna, já no fim, não altera nada', () => {
    expect(resolveDrop(columns, 'c', columnDroppableId('todo'))).toBeNull();
  });
  it('soltar na própria coluna a partir do meio manda para o fim', () => {
    expect(resolveDrop(columns, 'a', columnDroppableId('todo'))).toEqual({
      status: 'todo',
      index: 2,
    });
  });
  it('soltar fora de um alvo (over nulo ou desconhecido) não altera nada', () => {
    expect(resolveDrop(columns, 'a', null)).toBeNull();
    expect(resolveDrop(columns, 'a', 'inexistente')).toBeNull();
    expect(resolveDrop(columns, 'inexistente', 'b')).toBeNull();
  });
  it('com tarefas ocultas por filtro, o índice é o da coluna completa', () => {
    // Visível: só "a" e "c"; "b" está oculta entre elas. Soltar "a" sobre "c" passa por cima de "b".
    expect(resolveDrop(columns, 'a', 'c')).toEqual({ status: 'todo', index: 2 });
  });
});
