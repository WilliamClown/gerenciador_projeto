import { describe, expect, it, vi } from 'vitest';
import { cn } from './cn';
import { nowIso, todayLocal } from './clock';
import { formatDate, formatPercent } from './format';
import { createId } from './id';

describe('cn', () => {
  it('mescla classes do Tailwind com a última vencendo', () => {
    expect(cn('p-2', Math.random() > 2 && 'hidden', 'p-4')).toBe('p-4');
  });
});

describe('clock', () => {
  it('todayLocal usa a data local com zero à esquerda', () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('todayLocal usa o relógio por padrão', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 11, 12));
    expect(todayLocal()).toBe('2026-12-11');
    expect(nowIso()).toMatch(/^2026-12-11T/);
    vi.useRealTimers();
  });
});

describe('format', () => {
  it('formatDate não desloca o dia por fuso', () => {
    expect(formatDate('2026-12-01')).toMatch(/01/);
    expect(formatDate('2026-12-01')).toMatch(/2026/);
  });
  it('formatPercent arredonda', () => {
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(1 / 3)).toBe('33%');
    expect(formatPercent(1)).toBe('100%');
  });
});

describe('createId', () => {
  it('gera UUIDs distintos', () => {
    const a = createId();
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(createId()).not.toBe(a);
  });
});
