import type { Active, Over } from '@dnd-kit/core';
import { describe, expect, it } from 'vitest';
import { columnDroppableId } from './board-order';
import { createAnnouncements } from './announcements';

const announcements = createAnnouncements({
  titleOf: (id) => `Título ${id}`,
  locate: (id) => (id === 'b' ? { status: 'in_progress', position: 2 } : null),
});
const active = { id: 'a' } as Active;
const over = (id: string) => ({ id }) as Over;

describe('createAnnouncements', () => {
  it('anuncia em português ao pegar e cancelar', () => {
    expect(announcements.onDragStart?.({ active })).toBe('Tarefa "Título a" pega.');
    expect(announcements.onDragCancel?.({ active, over: null })).toMatch(/cancelado/);
  });
  it('anuncia coluna e posição ao passar sobre um cartão', () => {
    expect(announcements.onDragOver?.({ active, over: over('b') })).toBe(
      'Tarefa "Título a" está na coluna Em andamento, posição 2.',
    );
  });
  it('anuncia a coluna ao passar sobre uma coluna vazia', () => {
    expect(announcements.onDragOver?.({ active, over: over(columnDroppableId('done')) })).toBe(
      'Tarefa "Título a" está na coluna Concluído.',
    );
  });
  it('alvo desconhecido e sem alvo', () => {
    expect(announcements.onDragOver?.({ active, over: over('zzz') })).toMatch(/nova posição/);
    expect(announcements.onDragOver?.({ active, over: null })).toMatch(/nenhuma coluna/);
  });
  it('anuncia o resultado ao soltar', () => {
    expect(announcements.onDragEnd?.({ active, over: over('b') })).toMatch(/solta na coluna/);
    expect(announcements.onDragEnd?.({ active, over: null })).toMatch(/nada foi alterado/);
  });
});
