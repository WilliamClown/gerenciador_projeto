import { describe, expect, it } from 'vitest';
import { loadReportMessage } from './load-report-message';

const repaired = (extra: object = {}) =>
  ({
    status: 'repaired',
    backupKey: 'k',
    discardedProjects: 0,
    discardedTasks: 0,
    orphanTasks: 0,
    ...extra,
  }) as const;

describe('loadReportMessage', () => {
  it('ok não gera aviso', () => {
    expect(loadReportMessage({ status: 'ok' })).toBeNull();
  });

  it('memory-only por storage indisponível avisa que nada será salvo', () => {
    const m = loadReportMessage({ status: 'memory-only', reason: 'storage-unavailable' });
    expect(m?.level).toBe('warning');
    expect(m?.text).toMatch(/não serão salvas/);
  });

  it('memory-only por falha de backup na migração', () => {
    const m = loadReportMessage({ status: 'memory-only', reason: 'migration-backup-failed' });
    expect(m).toEqual({
      level: 'warning',
      text: 'Não foi possível atualizar o formato dos dados salvos. Eles foram mantidos como estavam e nada será salvo nesta sessão.',
    });
  });

  it('reset com backup diz que a cópia foi guardada', () => {
    expect(loadReportMessage({ status: 'reset', backupKey: 'k' })).toEqual({
      level: 'warning',
      text: 'Os dados salvos estavam corrompidos. Uma cópia foi guardada e o app começou vazio.',
    });
  });

  it('reset sem backup diz que os dados foram mantidos e nada será salvo', () => {
    const m = loadReportMessage({ status: 'reset', backupKey: null });
    expect(m?.level).toBe('warning');
    expect(m?.text).toMatch(/não foi possível guardar uma cópia/);
    expect(m?.text).toMatch(/nada será salvo nesta sessão/);
    expect(m?.text).toMatch(/Libere espaço/);
  });

  it('versão mais nova pede para recarregar e não promete cópia', () => {
    const m = loadReportMessage({ status: 'future-version' });
    expect(m?.text).toMatch(/Recarregue a página/);
    expect(m?.text).toMatch(/Nada será salvo nesta sessão/);
    expect(m?.text).not.toMatch(/cópia/);
  });

  it('reparo lista só o que foi descartado, com plural correto, e avisa da cópia', () => {
    expect(loadReportMessage(repaired({ discardedProjects: 1, discardedTasks: 2 }))).toEqual({
      level: 'info',
      text: 'Dados reparados ao abrir: descartados 1 projeto inválido, 2 tarefas inválidas. Uma cópia dos dados originais foi guardada.',
    });
    expect(loadReportMessage(repaired({ orphanTasks: 1 }))?.text).toMatch(/1 tarefa sem projeto/);
  });

  it('reparo sem backup avisa que nada será salvo', () => {
    const m = loadReportMessage(repaired({ backupKey: null, discardedProjects: 2 }));
    expect(m?.level).toBe('warning');
    expect(m?.text).toBe(
      'Dados reparados ao abrir: descartados 2 projetos inválidos. Não foi possível guardar uma cópia, então nada será salvo nesta sessão.',
    );
  });
});
