import { describe, expect, it } from 'vitest';
import { needsRenumber, positionForIndex } from './position';

describe('positionForIndex', () => {
  it('coluna vazia vale 0', () => {
    expect(positionForIndex([], 0)).toBe(0);
    expect(positionForIndex([], 5)).toBe(0);
  });
  it('início usa primeiro - 1', () => {
    expect(positionForIndex([2, 3], 0)).toBe(1);
  });
  it('fim usa último + 1', () => {
    expect(positionForIndex([2, 3], 2)).toBe(4);
  });
  it('meio usa o ponto médio dos vizinhos', () => {
    expect(positionForIndex([0, 1, 4], 2)).toBe(2.5);
  });
  it('índices fora da faixa são limitados', () => {
    expect(positionForIndex([0, 1], 99)).toBe(2);
    expect(positionForIndex([0, 1], -3)).toBe(-1);
  });
});

describe('needsRenumber', () => {
  it('false com folga suficiente', () => {
    expect(needsRenumber([0, 1, 2])).toBe(false);
    expect(needsRenumber([])).toBe(false);
  });
  it('true quando vizinhos ficam a menos de 1e-6', () => {
    expect(needsRenumber([0, 1, 1 + 1e-7])).toBe(true);
  });
});
