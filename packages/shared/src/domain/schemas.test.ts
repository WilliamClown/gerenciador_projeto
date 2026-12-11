import { describe, expect, it } from 'vitest';
import {
  createProjectInputSchema,
  createTaskInputSchema,
  dateOnlySchema,
  moveTaskInputSchema,
  projectSchema,
  taskSchema,
  updateProjectInputSchema,
  updateTaskInputSchema,
} from '../index';

const now = '2026-12-11T10:00:00.000Z';

describe('dateOnlySchema', () => {
  it('aceita datas reais', () => {
    expect(dateOnlySchema.safeParse('2026-02-28').success).toBe(true);
  });
  it.each(['2026-02-30', '2026-13-01', '11/12/2026', '2026-1-1', ''])('rejeita %s', (value) => {
    expect(dateOnlySchema.safeParse(value).success).toBe(false);
  });
});

describe('projectSchema e inputs', () => {
  const project = {
    id: 'p1',
    name: 'Projeto',
    description: '',
    color: 'blue',
    status: 'active',
    dueDate: null,
    createdAt: now,
    updatedAt: now,
  };
  it('aceita projeto válido', () => {
    expect(projectSchema.safeParse(project).success).toBe(true);
  });
  it('rejeita cor fora da paleta e nome em branco', () => {
    expect(projectSchema.safeParse({ ...project, color: 'neon' }).success).toBe(false);
    expect(projectSchema.safeParse({ ...project, name: '   ' }).success).toBe(false);
  });
  it('create exige nome e aplica trim', () => {
    const result = createProjectInputSchema.safeParse({ name: '  Oi  ' });
    expect(result.success && result.data.name).toBe('Oi');
    const empty = createProjectInputSchema.safeParse({ name: ' ' });
    expect(empty.success).toBe(false);
    expect(empty.error?.issues[0]?.message).toBe('O nome é obrigatório');
  });
  it('rejeita nome com mais de 80 caracteres', () => {
    expect(createProjectInputSchema.safeParse({ name: 'a'.repeat(81) }).success).toBe(false);
  });
  it('update aceita patch parcial vazio', () => {
    expect(updateProjectInputSchema.safeParse({}).success).toBe(true);
  });
});

describe('taskSchema e inputs', () => {
  const task = {
    id: 't1',
    projectId: 'p1',
    title: 'Tarefa',
    description: '',
    status: 'todo',
    priority: 'medium',
    dueDate: '2026-12-31',
    position: 0.5,
    createdAt: now,
    updatedAt: now,
  };
  it('aceita tarefa válida e rejeita status desconhecido', () => {
    expect(taskSchema.safeParse(task).success).toBe(true);
    expect(taskSchema.safeParse({ ...task, status: 'blocked' }).success).toBe(false);
    expect(taskSchema.safeParse({ ...task, position: Number.NaN }).success).toBe(false);
  });
  it('create exige título', () => {
    expect(createTaskInputSchema.safeParse({ projectId: 'p1', title: '' }).success).toBe(false);
    expect(createTaskInputSchema.safeParse({ projectId: 'p1', title: 'x' }).success).toBe(true);
  });
  it('update ignora status e position', () => {
    const result = updateTaskInputSchema.safeParse({ title: 'x', status: 'done', position: 3 });
    expect(result.success && Object.keys(result.data)).toEqual(['title']);
  });
  it('move exige índice inteiro não negativo', () => {
    expect(moveTaskInputSchema.safeParse({ status: 'done', index: 0 }).success).toBe(true);
    expect(moveTaskInputSchema.safeParse({ status: 'done', index: -1 }).success).toBe(false);
    expect(moveTaskInputSchema.safeParse({ status: 'done', index: 1.5 }).success).toBe(false);
  });
});

describe('limites de tamanho e datas', () => {
  const taskBase = { projectId: 'p1', title: 'x' };
  it('aceita título com exatamente 200 caracteres e recusa 201', () => {
    expect(createTaskInputSchema.safeParse({ ...taskBase, title: 'a'.repeat(200) }).success).toBe(
      true,
    );
    expect(createTaskInputSchema.safeParse({ ...taskBase, title: 'a'.repeat(201) }).success).toBe(
      false,
    );
  });
  it('título só de espaços é recusado', () => {
    expect(createTaskInputSchema.safeParse({ ...taskBase, title: '   ' }).success).toBe(false);
  });
  it('aceita descrição de tarefa com 5000 caracteres e recusa 5001', () => {
    const ok = createTaskInputSchema.safeParse({ ...taskBase, description: 'a'.repeat(5000) });
    const bad = createTaskInputSchema.safeParse({ ...taskBase, description: 'a'.repeat(5001) });
    expect([ok.success, bad.success]).toEqual([true, false]);
  });
  it('nome de projeto com 80 caracteres passa; 81 não', () => {
    expect(createProjectInputSchema.safeParse({ name: 'a'.repeat(80) }).success).toBe(true);
    expect(createProjectInputSchema.safeParse({ name: 'a'.repeat(81) }).success).toBe(false);
  });
  it('29 de fevereiro só existe em ano bissexto', () => {
    expect(dateOnlySchema.safeParse('2028-02-29').success).toBe(true);
    expect(dateOnlySchema.safeParse('2027-02-29').success).toBe(false);
    expect(dateOnlySchema.safeParse('2100-02-29').success).toBe(false);
  });
  it('move recusa índice negativo e fracionário', () => {
    expect(moveTaskInputSchema.safeParse({ status: 'todo', index: -1 }).success).toBe(false);
    expect(moveTaskInputSchema.safeParse({ status: 'todo', index: 1.5 }).success).toBe(false);
  });
});
