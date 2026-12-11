import { describe, expect, it } from 'vitest';
import { applyTheme, parseTheme, readStoredTheme, resolveTheme, writeStoredTheme } from './theme';

describe('tema (funções puras)', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['system', 'system'],
    ['xyz', 'system'],
    [null, 'system'],
    [42, 'system'],
  ])('parseTheme(%s) = %s', (input, expected) => {
    expect(parseTheme(input)).toBe(expected);
  });

  it('resolveTheme segue o sistema só no modo system', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('lê e grava no storage, tolerando falhas', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    expect(readStoredTheme(storage)).toBe('system');
    writeStoredTheme(storage, 'dark');
    expect(readStoredTheme(storage)).toBe('dark');
    const broken = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(readStoredTheme(broken)).toBe('system');
    expect(() => writeStoredTheme(broken, 'light')).not.toThrow();
  });

  it('applyTheme alterna a classe dark e o color-scheme', () => {
    const root = document.createElement('html');
    applyTheme('dark', root);
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.style.colorScheme).toBe('dark');
    applyTheme('light', root);
    expect(root.classList.contains('dark')).toBe(false);
  });
});
