import { describe, expect, it } from 'vitest';
import { fieldA11y } from './field-a11y';
import { normalizeText } from './text';

describe('normalizeText', () => {
  it('remove acentos, caixa e espaços nas pontas', () => {
    expect(normalizeText('  AÇÃO Rápida é Útil ')).toBe('acao rapida e util');
  });
  it('string vazia', () => {
    expect(normalizeText('')).toBe('');
  });
});

describe('fieldA11y', () => {
  it('liga o campo ao erro', () => {
    expect(fieldA11y('nome', 'Obrigatório')).toEqual({
      id: 'nome',
      'aria-invalid': true,
      'aria-describedby': 'nome-error',
    });
    expect(fieldA11y('nome', undefined)).toEqual({
      id: 'nome',
      'aria-invalid': undefined,
      'aria-describedby': undefined,
    });
  });
});
