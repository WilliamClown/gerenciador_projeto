import type {
  Active,
  CollisionDetection,
  DragEndEvent,
  DragStartEvent,
  DroppableContainer,
  Over,
} from '@dnd-kit/core';
import type { Task } from '@gerenciador/shared';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { columnDroppableId, groupTasksByStatus } from '../lib/board-order';
import { collisionDetection, useBoardDnd } from './use-board-dnd';

const task = (id: string, status: Task['status'], position: number): Task => ({
  id,
  projectId: 'p',
  title: `Título ${id}`,
  description: '',
  status,
  priority: 'medium',
  dueDate: null,
  position,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
});
const tasks = [task('a', 'todo', 0), task('b', 'todo', 1), task('x', 'in_progress', 0)];

function setup() {
  const onMove = vi.fn();
  const hook = renderHook(() => useBoardDnd({ columns: groupTasksByStatus(tasks), tasks, onMove }));
  return { onMove, ...hook };
}

const active = (id: string, translatedTop?: number) =>
  ({
    id,
    rect: { current: { translated: translatedTop === undefined ? null : { top: translatedTop } } },
  }) as unknown as Active;
const over = (id: string, top = 0, height = 100) =>
  ({ id, rect: { top, height } }) as unknown as Over;

// O hook só lê `active` e `over`; os demais campos do evento do dnd-kit não importam aqui.
const dragStart = (activeItem: Active) => ({ active: activeItem }) as DragStartEvent;
const dragEnd = (activeItem: Active, overItem: Over | null) =>
  ({ active: activeItem, over: overItem }) as DragEndEvent;

describe('useBoardDnd', () => {
  it('guarda a tarefa ativa durante o arrasto e limpa ao cancelar', () => {
    const { result } = setup();
    act(() => result.current.onDragStart(dragStart(active('a'))));
    expect(result.current.activeTask?.id).toBe('a');
    act(() => result.current.onDragCancel());
    expect(result.current.activeTask).toBeNull();
  });

  it('ao soltar sobre outra coluna chama onMove com o destino', () => {
    const { result, onMove } = setup();
    act(() => result.current.onDragStart(dragStart(active('a'))));
    act(() => result.current.onDragEnd(dragEnd(active('a'), over(columnDroppableId('done')))));
    expect(onMove).toHaveBeenCalledWith('a', { status: 'done', index: 0 });
    expect(result.current.activeTask).toBeNull();
  });

  it('abaixo do meio do cartão alvo de outra coluna entra depois dele', () => {
    const { result, onMove } = setup();
    act(() => result.current.onDragEnd(dragEnd(active('a', 80), over('x', 0, 100))));
    expect(onMove).toHaveBeenCalledWith('a', { status: 'in_progress', index: 1 });
  });

  it('acima do meio entra antes dele', () => {
    const { result, onMove } = setup();
    act(() => result.current.onDragEnd(dragEnd(active('a', 10), over('x', 0, 100))));
    expect(onMove).toHaveBeenCalledWith('a', { status: 'in_progress', index: 0 });
  });

  it('soltar fora (sem alvo) ou sem mudança não chama onMove', () => {
    const { result, onMove } = setup();
    act(() => result.current.onDragEnd(dragEnd(active('a'), null)));
    act(() => result.current.onDragEnd(dragEnd(active('a'), over('a'))));
    expect(onMove).not.toHaveBeenCalled();
  });

  it('anúncios usam títulos e posições das tarefas', () => {
    const { result } = setup();
    expect(
      result.current.announcements.onDragOver?.({ active: active('a'), over: over('b') }),
    ).toBe('Tarefa "Título a" está na coluna A fazer, posição 2.');
    expect(result.current.announcements.onDragStart?.({ active: active('zzz') })).toContain(
      'sem título',
    );
    expect(
      result.current.announcements.onDragOver?.({ active: active('a'), over: over('zzz') }),
    ).toContain('nova posição');
  });
});

describe('collisionDetection', () => {
  const rect = (left: number, top: number, width: number, height: number) => ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  });
  const container = (id: string) => ({ id }) as DroppableContainer;
  const args = (x: number, y: number) =>
    ({
      active: { id: 'a' },
      collisionRect: rect(x, y, 10, 10),
      droppableRects: new Map([
        [columnDroppableId('todo'), rect(0, 0, 200, 400)],
        ['a', rect(10, 10, 180, 60)],
        ['b', rect(10, 80, 180, 60)],
      ]),
      droppableContainers: [container(columnDroppableId('todo')), container('a'), container('b')],
      pointerCoordinates: { x, y },
    }) as unknown as Parameters<CollisionDetection>[0];

  it('prefere o cartão sob o ponteiro à coluna', () => {
    expect(collisionDetection(args(50, 100)).map((c) => c.id)).toEqual(['b']);
  });
  it('sobre a coluna fora de cartões, devolve a coluna', () => {
    expect(collisionDetection(args(50, 300)).map((c) => c.id)).toEqual([columnDroppableId('todo')]);
  });
  it('fora de tudo, cai para o mais próximo', () => {
    const result = collisionDetection(args(900, 900));
    expect(result.length).toBeGreaterThan(0);
  });
});
