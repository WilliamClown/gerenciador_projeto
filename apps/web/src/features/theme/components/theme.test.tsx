import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTheme } from '../hooks/use-theme';
import { THEME_KEY } from '../lib/theme';
import { ThemeProvider } from './theme-provider';
import { ThemeToggle } from './theme-toggle';

function mockSystemDark(initial: boolean) {
  let listener: ((e: MediaQueryListEvent) => void) | null = null;
  let matches = initial;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        get matches() {
          return matches;
        },
        media: query,
        addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => (listener = cb),
        removeEventListener: () => (listener = null),
      }) as unknown as MediaQueryList,
  );
  return (value: boolean) => {
    matches = value;
    act(() => listener?.({ matches: value } as MediaQueryListEvent));
  };
}

const wrapper = ({ children }: { children: ReactNode }) => (
  <ThemeProvider>{children}</ThemeProvider>
);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ThemeProvider / useTheme', () => {
  it('começa em system e segue a preferência do sistema', () => {
    const setSystem = mockSystemDark(true);
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current).toMatchObject({ theme: 'system', resolvedTheme: 'dark' });
    expect(document.documentElement).toHaveClass('dark');
    setSystem(false);
    expect(result.current.resolvedTheme).toBe('light');
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('lembra a escolha manual e ignora o sistema', () => {
    mockSystemDark(true);
    const { result } = renderHook(() => useTheme(), { wrapper });
    act(() => result.current.setTheme('light'));
    expect(result.current.resolvedTheme).toBe('light');
    expect(window.localStorage.getItem(THEME_KEY)).toBe('light');
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('lê a preferência salva ao iniciar e valor inválido cai em system', () => {
    window.localStorage.setItem(THEME_KEY, 'dark');
    const first = renderHook(() => useTheme(), { wrapper });
    expect(first.result.current.theme).toBe('dark');
    first.unmount();
    window.localStorage.setItem(THEME_KEY, 'lixo');
    const second = renderHook(() => useTheme(), { wrapper });
    expect(second.result.current.theme).toBe('system');
  });

  it('useTheme falha fora do provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useTheme())).toThrow(/ThemeProvider/);
  });
});

describe('ThemeToggle', () => {
  it('permite escolher o tema pelo menu e persiste', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />, { wrapper });
    await user.click(screen.getByRole('button', { name: 'Alterar tema' }));
    await user.click(await screen.findByRole('menuitemradio', { name: /escuro/i }));
    expect(document.documentElement).toHaveClass('dark');
    expect(window.localStorage.getItem(THEME_KEY)).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Alterar tema' }));
    expect(await screen.findByRole('menuitemradio', { name: /escuro/i })).toBeChecked();
    await user.click(screen.getByRole('menuitemradio', { name: /claro/i }));
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('funciona por teclado', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />, { wrapper });
    screen.getByRole('button', { name: 'Alterar tema' }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menu')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
