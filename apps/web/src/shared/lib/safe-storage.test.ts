import { afterEach, describe, expect, it, vi } from 'vitest';
import { isVolatileStorage, safeLocalStorage, VolatileStorage } from './safe-storage';

afterEach(() => vi.restoreAllMocks());

describe('safeLocalStorage', () => {
  it('devolve window.localStorage quando acessível', () => {
    expect(safeLocalStorage()).toBe(window.localStorage);
    expect(isVolatileStorage(safeLocalStorage())).toBe(false);
  });

  it('devolve storage em memória quando o acesso lança SecurityError', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const storage = safeLocalStorage();
    expect(isVolatileStorage(storage)).toBe(true);
  });
});

describe('VolatileStorage', () => {
  it('implementa a API de Storage em memória', () => {
    const s = new VolatileStorage();
    expect(s.getItem('a')).toBeNull();
    s.setItem('a', '1');
    s.setItem('b', '2');
    expect(s.getItem('a')).toBe('1');
    expect(s.length).toBe(2);
    expect(s.key(0)).toBe('a');
    expect(s.key(9)).toBeNull();
    s.removeItem('a');
    expect(s.getItem('a')).toBeNull();
    s.clear();
    expect(s.length).toBe(0);
  });
});
