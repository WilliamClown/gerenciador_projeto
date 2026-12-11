import { render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeProvider, THEME_KEY } from '@/features/theme';
import { AppToaster } from './providers';

afterEach(() => window.localStorage.clear());

describe('AppToaster', () => {
  it.each(['light', 'dark'] as const)('repassa o tema %s ao Toaster', async (theme) => {
    window.localStorage.setItem(THEME_KEY, theme);
    render(
      <ThemeProvider>
        <AppToaster />
      </ThemeProvider>,
    );
    toast.success(`Salvo no tema ${theme}`);
    const message = await screen.findByText(`Salvo no tema ${theme}`);
    expect(message.closest('[data-sonner-toaster]')).toHaveAttribute('data-sonner-theme', theme);
  });
});
