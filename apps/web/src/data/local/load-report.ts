/**
 * Como a leitura inicial do storage terminou. Invariante: `backupKey === null` implica memory-only,
 * porque sem cópia da chave de dados a primeira gravação apagaria o único exemplar.
 */
export type LoadReport =
  /** Inclui migração sem descartes cujo backup foi guardado. */
  | { status: 'ok' }
  | { status: 'memory-only'; reason: 'storage-unavailable' | 'migration-backup-failed' }
  | { status: 'reset'; backupKey: string | null }
  /** Dados de versão mais nova: sempre memory-only, sem backup. */
  | { status: 'future-version' }
  | {
      status: 'repaired';
      backupKey: string | null;
      discardedProjects: number;
      discardedTasks: number;
      orphanTasks: number;
    };

/** Em memory-only a sessão trabalha só em memória e nunca grava na chave de dados. */
export function isMemoryOnlyReport(report: LoadReport): boolean {
  switch (report.status) {
    case 'ok':
      return false;
    case 'memory-only':
    case 'future-version':
      return true;
    case 'reset':
    case 'repaired':
      return report.backupKey === null;
  }
}
