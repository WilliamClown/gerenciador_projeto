import { describe, expect, it } from 'vitest';
import indexHtml from '../../../../index.html?raw';
import { THEME_KEY } from './theme';

describe('THEME_KEY', () => {
  // O script anti-flash do index.html roda antes do bundle e não importa módulos: repete a chave.
  it('é a mesma chave usada pelo script anti-flash do index.html', () => {
    expect(indexHtml).toContain(`localStorage.getItem('${THEME_KEY}')`);
  });
});
