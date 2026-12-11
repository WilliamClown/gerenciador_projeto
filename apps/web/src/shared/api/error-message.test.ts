import { describe, expect, it } from 'vitest';
import { StorageQuotaError } from '@/data/errors';
import { errorMessage } from './error-message';

describe('errorMessage', () => {
  it('usa a mensagem de erros do repositório e o fallback nos demais', () => {
    expect(errorMessage(new StorageQuotaError(), 'x')).toMatch(/cheio/);
    expect(errorMessage(new Error('interno'), 'Falhou')).toBe('Falhou');
    expect(errorMessage('texto', 'Falhou')).toBe('Falhou');
  });
});
