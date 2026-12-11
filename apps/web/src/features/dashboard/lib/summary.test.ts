import type { Project, Task } from '@gerenciador/shared';
import { describe, expect, it } from 'vitest';
import { buildDashboardSummary } from './summary';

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
const task = (id: string, projectId: string, extra: Partial<Task> = {}): Task => ({
  id,
  projectId,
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

const today = '2026-12-11';

describe('buildDashboardSummary', () => {
  it('sem dados, tudo zerado', () => {
    expect(buildDashboardSummary([], [], today)).toEqual({
      activeProjects: 0,
      totalProjects: 0,
      totalTasks: 0,
      tasksByStatus: { todo: 0, in_progress: 0, done: 0 },
      overdue: [],
      progressByProject: [],
    });
  });

  it('conta projetos ativos e tarefas por status', () => {
    const summary = buildDashboardSummary(
      [project('a'), project('b', { status: 'paused' }), project('c', { status: 'completed' })],
      [
        task('1', 'a'),
        task('2', 'a', { status: 'in_progress' }),
        task('3', 'b', { status: 'done' }),
      ],
      today,
    );
    expect(summary.activeProjects).toBe(1);
    expect(summary.totalProjects).toBe(3);
    expect(summary.totalTasks).toBe(3);
    expect(summary.tasksByStatus).toEqual({ todo: 1, in_progress: 1, done: 1 });
  });

  it('atrasadas: vencimento anterior a hoje e não concluídas, da mais antiga para a mais nova', () => {
    const summary = buildDashboardSummary(
      [project('a')],
      [
        task('novo', 'a', { dueDate: '2026-12-10' }),
        task('velho', 'a', { dueDate: '2026-11-01', status: 'in_progress' }),
        task('hoje', 'a', { dueDate: today }),
        task('feita', 'a', { dueDate: '2020-01-01', status: 'done' }),
        task('futura', 'a', { dueDate: '2027-01-01' }),
      ],
      today,
    );
    expect(summary.overdue.map((o) => o.task.id)).toEqual(['velho', 'novo']);
    expect(summary.overdue[0]?.project.id).toBe('a');
  });

  it('progresso por projeto; sem tarefas é 0%', () => {
    const summary = buildDashboardSummary(
      [project('a'), project('vazio')],
      [task('1', 'a', { status: 'done' }), task('2', 'a')],
      today,
    );
    expect(summary.progressByProject).toEqual([
      expect.objectContaining({ total: 2, done: 1, progress: 0.5 }),
      expect.objectContaining({ total: 0, done: 0, progress: 0 }),
    ]);
  });

  it('ignora tarefas de projetos inexistentes', () => {
    const summary = buildDashboardSummary(
      [project('a')],
      [task('1', 'fantasma', { dueDate: '2000-01-01' })],
      today,
    );
    expect(summary.totalTasks).toBe(0);
    expect(summary.overdue).toEqual([]);
  });
});
