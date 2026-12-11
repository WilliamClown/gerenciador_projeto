import type { Task } from '@gerenciador/shared';
import { describe, expect, it } from 'vitest';
import { filterTasks, hasActiveFilters, parsePriorityParam } from './filter-tasks';

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  projectId: 'p',
  title: id,
  description: '',
  status: 'todo',
  priority: 'medium',
  dueDate: null,
  position: 0,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...extra,
});

const tasks = [
  task('Revisão do orçamento', { priority: 'high', description: 'Planilha financeira' }),
  task('Reunião de equipe', { priority: 'low' }),
  task('Implementar AÇÃO de login', { priority: 'high' }),
];

describe('filterTasks', () => {
  it('sem filtros devolve tudo', () => {
    expect(filterTasks(tasks, { query: '', priority: 'all' })).toHaveLength(3);
    expect(filterTasks(tasks, { query: '   ', priority: 'all' })).toHaveLength(3);
  });
  it('ignora acentos e caixa no título', () => {
    expect(filterTasks(tasks, { query: 'revisao', priority: 'all' }).map((t) => t.id)).toEqual([
      'Revisão do orçamento',
    ]);
    expect(filterTasks(tasks, { query: 'acao', priority: 'all' })).toHaveLength(1);
    expect(filterTasks(tasks, { query: 'ORÇAMENTO', priority: 'all' })).toHaveLength(1);
  });
  it('busca também na descrição', () => {
    expect(filterTasks(tasks, { query: 'financeira', priority: 'all' })).toHaveLength(1);
  });
  it('filtra por prioridade', () => {
    expect(filterTasks(tasks, { query: '', priority: 'low' }).map((t) => t.id)).toEqual([
      'Reunião de equipe',
    ]);
  });
  it('combina texto e prioridade', () => {
    expect(filterTasks(tasks, { query: 'login', priority: 'high' })).toHaveLength(1);
    expect(filterTasks(tasks, { query: 'login', priority: 'low' })).toEqual([]);
  });
  it('preserva a ordem de entrada', () => {
    const ids = filterTasks(tasks, { query: '', priority: 'high' }).map((t) => t.id);
    expect(ids).toEqual(['Revisão do orçamento', 'Implementar AÇÃO de login']);
  });
});

describe('parsePriorityParam e hasActiveFilters', () => {
  it('aceita só prioridades válidas', () => {
    expect(parsePriorityParam('high')).toBe('high');
    expect(parsePriorityParam('urgente')).toBe('all');
    expect(parsePriorityParam(null)).toBe('all');
  });
  it('detecta filtros ativos', () => {
    expect(hasActiveFilters({ query: '', priority: 'all' })).toBe(false);
    expect(hasActiveFilters({ query: ' ', priority: 'all' })).toBe(false);
    expect(hasActiveFilters({ query: 'a', priority: 'all' })).toBe(true);
    expect(hasActiveFilters({ query: '', priority: 'low' })).toBe(true);
  });
});
