import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayLocal } from './clock';

// O tsconfig do browser não carrega @types/node (evita vazar `process`, `Buffer` etc. para o app).
declare const process: { env: Record<string, string | undefined> };

describe('todayLocal - fuso horário e virada do dia', () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
    vi.useRealTimers();
  });

  // Mesmo instante UTC: a data "de hoje" tem de seguir o relógio da pessoa, não o UTC.
  const instant = new Date('2026-12-31T23:30:00Z');

  it.each([
    ['Pacific/Kiritimati', '2027-01-01'], // UTC+14, já é o dia seguinte
    ['UTC', '2026-12-31'],
    ['America/Sao_Paulo', '2026-12-31'], // UTC-3
    ['Pacific/Pago_Pago', '2026-12-31'], // UTC-11
  ])('em %s o instante 23:30Z cai em %s', (tz, expected) => {
    process.env.TZ = tz;
    expect(todayLocal(instant)).toBe(expected);
  });

  it('um instante logo após a meia-noite UTC ainda é o dia anterior no Brasil', () => {
    process.env.TZ = 'America/Sao_Paulo';
    expect(todayLocal(new Date('2027-01-01T01:00:00Z'))).toBe('2026-12-31');
  });

  it('um minuto antes e um minuto depois da meia-noite local mudam a data', () => {
    expect(todayLocal(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31');
    expect(todayLocal(new Date(2027, 0, 1, 0, 0, 0))).toBe('2027-01-01');
  });

  it('29 de fevereiro de ano bissexto e virada para março', () => {
    expect(todayLocal(new Date(2028, 1, 29, 12))).toBe('2028-02-29');
    expect(todayLocal(new Date(2028, 2, 1, 0, 0, 1))).toBe('2028-03-01');
  });

  it('sem argumento acompanha o relógio quando o dia vira', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 59));
    expect(todayLocal()).toBe('2026-12-11');
    vi.setSystemTime(new Date(2026, 11, 12, 0, 0, 0));
    expect(todayLocal()).toBe('2026-12-12');
  });
});
