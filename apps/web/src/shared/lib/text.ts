/** Minúsculas e sem acentos, para buscas que ignoram caixa e diacríticos. */
export function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
}
