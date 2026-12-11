import type { Task } from '@gerenciador/shared';
import { describe, expect, it } from 'vitest';
import { EMPTY_TASK_FORM, formValuesFromTask, parseTaskForm } from './task-form';

describe('parseTaskForm', () => {
  it('aceita título, aplica trim e converte vencimento vazio em null', () => {
    expect(parseTaskForm({ ...EMPTY_TASK_FORM, title: '  Tarefa ' }, 'p1')).toEqual({
      ok: true,
      data: { title: 'Tarefa', description: '', priority: 'medium', dueDate: null },
    });
  });
  it('título obrigatório', () => {
    expect(parseTaskForm(EMPTY_TASK_FORM, 'p1')).toEqual({
      ok: false,
      errors: { title: 'O título é obrigatório' },
    });
  });
  it('rejeita vencimento inválido e título longo', () => {
    const result = parseTaskForm(
      { ...EMPTY_TASK_FORM, title: 'a'.repeat(201), dueDate: '2026-13-40' },
      'p1',
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(['dueDate', 'title']);
  });
  it('erro de projectId vazio não vaza para os campos', () => {
    const result = parseTaskForm({ ...EMPTY_TASK_FORM, title: 'ok' }, '');
    expect(result).toEqual({ ok: false, errors: {} });
  });
  it('formValuesFromTask', () => {
    const task = {
      title: 'T',
      description: 'D',
      priority: 'high',
      dueDate: null,
    } as Task;
    expect(formValuesFromTask(task)).toEqual({
      title: 'T',
      description: 'D',
      priority: 'high',
      dueDate: '',
    });
  });
});
