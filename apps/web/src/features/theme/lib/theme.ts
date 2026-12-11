/** Chave do tema no storage. O script de `index.html` repete este valor (há um teste que confere). */
export const THEME_KEY = 'gerenciador-projeto:theme';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEMES: readonly Theme[] = ['light', 'dark', 'system'];

/** Valor inválido ou ausente cai em 'system'. */
export function parseTheme(value: unknown): Theme {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveTheme(theme: Theme, systemPrefersDark: boolean): ResolvedTheme {
  if (theme === 'system') return systemPrefersDark ? 'dark' : 'light';
  return theme;
}

export function readStoredTheme(storage: Pick<Storage, 'getItem'>): Theme {
  try {
    return parseTheme(storage.getItem(THEME_KEY));
  } catch {
    return 'system';
  }
}

export function writeStoredTheme(storage: Pick<Storage, 'setItem'>, theme: Theme): void {
  try {
    storage.setItem(THEME_KEY, theme);
  } catch {
    // sem storage a escolha vale só para esta sessão.
  }
}

export function applyTheme(
  resolved: ResolvedTheme,
  root: HTMLElement = document.documentElement,
): void {
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}
