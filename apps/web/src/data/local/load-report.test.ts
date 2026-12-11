import { describe, expect, it } from 'vitest';
import { isMemoryOnlyReport, type LoadReport } from './load-report';

const repaired = (backupKey: string | null): LoadReport => ({
  status: 'repaired',
  backupKey,
  discardedProjects: 1,
  discardedTasks: 0,
  orphanTasks: 0,
});

describe('isMemoryOnlyReport', () => {
  it.each<[string, LoadReport, boolean]>([
    ['ok', { status: 'ok' }, false],
    ['memory-only', { status: 'memory-only', reason: 'storage-unavailable' }, true],
    ['future-version', { status: 'future-version' }, true],
    ['reset com backup', { status: 'reset', backupKey: 'k' }, false],
    ['reset sem backup', { status: 'reset', backupKey: null }, true],
    ['repaired com backup', repaired('k'), false],
    ['repaired sem backup', repaired(null), true],
  ])('%s', (_name, report, expected) => {
    expect(isMemoryOnlyReport(report)).toBe(expected);
  });
});
