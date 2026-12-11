import { describe, expect, it } from 'vitest';
import { countTasksByStatus, isTaskOverdue, projectProgress } from './rules';

describe('isTaskOverdue', () => {
  const today = '2026-12-11';
  it('é atrasada com vencimento anterior a hoje e não concluída', () => {
    expect(isTaskOverdue({ dueDate: '2026-12-10', status: 'todo' }, today)).toBe(true);
    expect(isTaskOverdue({ dueDate: '2026-12-10', status: 'in_progress' }, today)).toBe(true);
  });
  it('vencendo hoje não é atrasada', () => {
    expect(isTaskOverdue({ dueDate: today, status: 'todo' }, today)).toBe(false);
  });
  it('tarefa concluída vencida não é atrasada', () => {
    expect(isTaskOverdue({ dueDate: '2026-01-01', status: 'done' }, today)).toBe(false);
  });
  it('sem vencimento não é atrasada', () => {
    expect(isTaskOverdue({ dueDate: null, status: 'todo' }, today)).toBe(false);
  });
  it('vencimento futuro não é atrasada', () => {
    expect(isTaskOverdue({ dueDate: '2027-01-01', status: 'todo' }, today)).toBe(false);
  });
});

describe('projectProgress', () => {
  it('retorna 0 sem tarefas', () => {
    expect(projectProgress([])).toBe(0);
  });
  it('calcula concluídas sobre o total', () => {
    expect(
      projectProgress([
        { status: 'done' },
        { status: 'todo' },
        { status: 'in_progress' },
        { status: 'done' },
      ]),
    ).toBe(0.5);
  });
  it('retorna 1 com tudo concluído', () => {
    expect(projectProgress([{ status: 'done' }])).toBe(1);
  });
});

describe('countTasksByStatus', () => {
  it('zera todos os status sem tarefas', () => {
    expect(countTasksByStatus([])).toEqual({ todo: 0, in_progress: 0, done: 0 });
  });
  it('conta por status', () => {
    expect(
      countTasksByStatus([{ status: 'todo' }, { status: 'todo' }, { status: 'done' }]),
    ).toEqual({ todo: 2, in_progress: 0, done: 1 });
  });
});

describe('isTaskOverdue - virada de dia, mês e ano', () => {
  it('vira atrasada exatamente no dia seguinte ao vencimento', () => {
    const task = { dueDate: '2026-12-31', status: 'todo' } as const;
    expect(isTaskOverdue(task, '2026-12-31')).toBe(false);
    expect(isTaskOverdue(task, '2027-01-01')).toBe(true);
  });
  it('compara mês e ano corretamente (não só o dia)', () => {
    const task = { dueDate: '2026-12-31', status: 'todo' } as const;
    expect(isTaskOverdue(task, '2026-12-01')).toBe(false);
    expect(isTaskOverdue({ dueDate: '2026-02-28', status: 'todo' }, '2026-03-01')).toBe(true);
    expect(isTaskOverdue({ dueDate: '2028-02-29', status: 'todo' }, '2028-03-01')).toBe(true);
    expect(isTaskOverdue({ dueDate: '2028-02-29', status: 'todo' }, '2028-02-29')).toBe(false);
  });
  it('depende só do parâmetro today, não do relógio', () => {
    const task = { dueDate: '2000-01-01', status: 'todo' } as const;
    expect(isTaskOverdue(task, '1999-12-31')).toBe(false);
  });
});

describe('projectProgress - limites', () => {
  it('uma tarefa concluída entre muitas abertas dá fração exata, sem arredondar', () => {
    const tasks = [
      { status: 'done' as const },
      { status: 'todo' as const },
      { status: 'in_progress' as const },
    ];
    expect(projectProgress(tasks)).toBeCloseTo(1 / 3, 10);
  });
  it('só tarefas em andamento dão 0', () => {
    expect(projectProgress([{ status: 'in_progress' }, { status: 'todo' }])).toBe(0);
  });
});

describe('countTasksByStatus - entrada intacta', () => {
  it('não muta a lista recebida', () => {
    const tasks = Object.freeze([Object.freeze({ status: 'done' as const })]);
    expect(countTasksByStatus(tasks)).toEqual({ todo: 0, in_progress: 0, done: 1 });
  });
});
