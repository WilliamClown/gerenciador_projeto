import type { Project, Task } from '@gerenciador/shared';
import { describe, expect, it } from 'vitest';
import { filterProjects, parseStatusParam } from './filter-projects';
import { EMPTY_PROJECT_FORM, formValuesFromProject, parseProjectForm } from './project-form';
import { statsByProject, statsFor } from './project-stats';

const project = (id: string, extra: Partial<Project> = {}): Project => ({
  id,
  name: `Projeto ${id}`,
  description: '',
  color: 'blue',
  status: 'active',
  dueDate: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...extra,
});

const task = (id: string, projectId: string, status: Task['status']): Task => ({
  id,
  projectId,
  title: id,
  description: '',
  status,
  priority: 'medium',
  dueDate: null,
  position: 0,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
});

describe('filterProjects', () => {
  const list = [
    project('a', { name: 'Redesenho Ágil', status: 'active' }),
    project('b', { name: 'Migração', description: 'Servidor antigo', status: 'paused' }),
    project('c', { name: 'Lançamento', status: 'completed' }),
  ];

  it('sem filtros devolve tudo, na mesma ordem', () => {
    expect(filterProjects(list, { query: '', status: 'all' })).toEqual(list);
  });
  it('busca ignorando acentos e caixa, em nome e descrição', () => {
    expect(filterProjects(list, { query: 'agil', status: 'all' }).map((p) => p.id)).toEqual(['a']);
    expect(filterProjects(list, { query: 'SERVIDOR', status: 'all' }).map((p) => p.id)).toEqual([
      'b',
    ]);
  });
  it('filtra por status e combina com a busca', () => {
    expect(filterProjects(list, { query: '', status: 'paused' }).map((p) => p.id)).toEqual(['b']);
    expect(filterProjects(list, { query: 'lanc', status: 'paused' })).toEqual([]);
  });
  it('parseStatusParam aceita só status válidos', () => {
    expect(parseStatusParam('paused')).toBe('paused');
    expect(parseStatusParam('xyz')).toBe('all');
    expect(parseStatusParam(null)).toBe('all');
  });
});

describe('statsByProject', () => {
  it('conta total, concluídas e progresso por projeto', () => {
    const stats = statsByProject([
      task('1', 'a', 'done'),
      task('2', 'a', 'todo'),
      task('3', 'b', 'done'),
    ]);
    expect(statsFor(stats, 'a')).toEqual({ total: 2, done: 1, progress: 0.5 });
    expect(statsFor(stats, 'b')).toEqual({ total: 1, done: 1, progress: 1 });
  });
  it('projeto sem tarefas tem 0%', () => {
    expect(statsFor(statsByProject([]), 'x')).toEqual({ total: 0, done: 0, progress: 0 });
  });
});

describe('parseProjectForm', () => {
  it('aceita nome válido e converte data vazia em null', () => {
    const result = parseProjectForm({ ...EMPTY_PROJECT_FORM, name: '  Novo  ' });
    expect(result).toMatchObject({ ok: true, data: { name: 'Novo', dueDate: null } });
  });
  it('nome em branco gera mensagem em português', () => {
    const result = parseProjectForm({ ...EMPTY_PROJECT_FORM, name: '   ' });
    expect(result).toEqual({ ok: false, errors: { name: 'O nome é obrigatório' } });
  });
  it('rejeita data inválida e descrição longa', () => {
    const result = parseProjectForm({
      ...EMPTY_PROJECT_FORM,
      name: 'x',
      dueDate: '2026-02-30',
      description: 'a'.repeat(2001),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(['description', 'dueDate']);
  });
  it('formValuesFromProject converte dueDate nula em string vazia', () => {
    expect(formValuesFromProject(project('a', { dueDate: null })).dueDate).toBe('');
    expect(formValuesFromProject(project('a', { dueDate: '2026-12-31' })).dueDate).toBe(
      '2026-12-31',
    );
  });
});
