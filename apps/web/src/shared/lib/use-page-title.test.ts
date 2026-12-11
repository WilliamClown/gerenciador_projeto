import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePageTitle } from './use-page-title';

describe('usePageTitle', () => {
  it('define o título com o nome do app', () => {
    renderHook(() => usePageTitle('Projetos'));
    expect(document.title).toBe('Projetos · Gerenciador de Projetos');
  });
  it('sem título usa só o nome do app', () => {
    renderHook(() => usePageTitle());
    expect(document.title).toBe('Gerenciador de Projetos');
  });
});
