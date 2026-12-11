import type { LoadReport } from '@/data/local/load-report';

export type ReportMessage = { level: 'info' | 'warning'; text: string };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Converte o relatório de leitura do storage em aviso para o usuário (null quando está tudo certo). */
export function loadReportMessage(report: LoadReport): ReportMessage | null {
  switch (report.status) {
    case 'ok':
      return null;
    case 'memory-only':
      return {
        level: 'warning',
        text:
          report.reason === 'migration-backup-failed'
            ? 'Não foi possível atualizar o formato dos dados salvos. Eles foram mantidos como estavam e nada será salvo nesta sessão.'
            : 'Não foi possível acessar os dados salvos neste navegador. Suas alterações desta sessão não serão salvas.',
      };
    case 'reset':
      return {
        level: 'warning',
        text: report.backupKey
          ? 'Os dados salvos estavam corrompidos. Uma cópia foi guardada e o app começou vazio.'
          : 'Os dados salvos estão corrompidos e não foi possível guardar uma cópia. Eles foram mantidos como estavam e nada será salvo nesta sessão. Libere espaço no navegador e recarregue a página.',
      };
    case 'future-version':
      return {
        level: 'warning',
        text: 'Os dados salvos são de uma versão mais nova do app. Recarregue a página para usar a versão atual. Nada será salvo nesta sessão.',
      };
    case 'repaired': {
      const parts: string[] = [];
      if (report.discardedProjects > 0) {
        parts.push(plural(report.discardedProjects, 'projeto inválido', 'projetos inválidos'));
      }
      if (report.discardedTasks > 0) {
        parts.push(plural(report.discardedTasks, 'tarefa inválida', 'tarefas inválidas'));
      }
      if (report.orphanTasks > 0) {
        parts.push(plural(report.orphanTasks, 'tarefa sem projeto', 'tarefas sem projeto'));
      }
      const summary = `Dados reparados ao abrir: descartados ${parts.join(', ')}.`;
      return report.backupKey
        ? { level: 'info', text: `${summary} Uma cópia dos dados originais foi guardada.` }
        : {
            level: 'warning',
            text: `${summary} Não foi possível guardar uma cópia, então nada será salvo nesta sessão.`,
          };
    }
  }
}
