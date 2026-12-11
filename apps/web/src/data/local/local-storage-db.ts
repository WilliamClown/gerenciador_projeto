import { isVolatileStorage } from '@/shared/lib/safe-storage';
import { StorageQuotaError, StorageUnavailableError } from '../errors';
import { decodeEnvelope, type DecodeResult } from './decode-envelope';
import { isMemoryOnlyReport, type LoadReport } from './load-report';
import { sanitizeEnvelope } from './sanitize-envelope';
import { BACKUP_KEY_PREFIX, DATA_KEY, emptyEnvelope, type Envelope } from './storage-schema';

type State = { envelope: Envelope; report: LoadReport };

function isQuotaError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
  );
}

const memoryOnlyState = (reason: 'storage-unavailable' | 'migration-backup-failed'): State => ({
  envelope: emptyEnvelope(),
  report: { status: 'memory-only', reason },
});

/**
 * Única classe que chama getItem/setItem: faz I/O, mantém o cache e aplica a política de dados
 * (ADR-0003): só grava na chave de dados se o que estava lá foi lido sem perdas ou já tem backup.
 */
export class LocalStorageDatabase {
  private state: State | null = null;

  constructor(
    private readonly storage: Storage,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  get loadReport(): LoadReport {
    return this.current().report;
  }

  get isMemoryOnly(): boolean {
    return isMemoryOnlyReport(this.current().report);
  }

  read(): Envelope {
    return this.current().envelope;
  }

  /**
   * Descarta o cache (ex.: outra aba gravou); a próxima leitura volta ao storage.
   * Em memory-only não faz nada: reler poderia reativar a gravação sobre dados sem backup.
   */
  invalidate(): void {
    if (this.state && isMemoryOnlyReport(this.state.report)) return;
    this.state = null;
  }

  write(next: Envelope): void {
    const state = this.current();
    if (!isMemoryOnlyReport(state.report)) this.persist(next);
    this.state = { ...state, envelope: next };
  }

  private current(): State {
    this.state ??= this.load();
    return this.state;
  }

  private persist(envelope: Envelope): void {
    try {
      this.storage.setItem(DATA_KEY, JSON.stringify(envelope));
    } catch (error) {
      if (isQuotaError(error)) throw new StorageQuotaError();
      throw new StorageUnavailableError();
    }
  }

  private load(): State {
    let raw: string | null;
    try {
      raw = this.storage.getItem(DATA_KEY);
    } catch {
      return memoryOnlyState('storage-unavailable');
    }
    if (isVolatileStorage(this.storage)) return memoryOnlyState('storage-unavailable');
    if (raw === null) return { envelope: emptyEnvelope(), report: { status: 'ok' } };

    const decoded = decodeEnvelope(raw);
    switch (decoded.kind) {
      case 'invalid':
        return this.reset(raw);
      case 'future-version':
        // Sem backup nem gravação: a versão nova do app ainda vai ler estes dados no lugar certo.
        return { envelope: emptyEnvelope(), report: { status: 'future-version' } };
      case 'decoded':
        return this.openDecoded(raw, decoded);
    }
  }

  private reset(raw: string): State {
    const backupKey = this.backup(raw);
    // Regrava já: sem isso o texto corrompido continuaria lá e cada abertura geraria um novo backup.
    if (backupKey !== null) this.tryPersist(emptyEnvelope());
    return { envelope: emptyEnvelope(), report: { status: 'reset', backupKey } };
  }

  private openDecoded(raw: string, decoded: Extract<DecodeResult, { kind: 'decoded' }>): State {
    const { envelope, ...discards } = sanitizeEnvelope(decoded.projects, decoded.tasks);
    const repaired = Object.values(discards).some((count) => count > 0);
    if (!repaired && !decoded.migrated) return { envelope, report: { status: 'ok' } };

    const backupKey = this.backup(raw);
    if (backupKey !== null) this.tryPersist(envelope);

    if (repaired) return { envelope, report: { status: 'repaired', backupKey, ...discards } };
    return backupKey === null
      ? { ...memoryOnlyState('migration-backup-failed'), envelope }
      : { envelope, report: { status: 'ok' } };
  }

  /** Copia o texto bruto; devolve a chave do backup, ou null se não coube/não pôde gravar. */
  private backup(raw: string): string | null {
    const key = `${BACKUP_KEY_PREFIX}${this.now()}`;
    try {
      this.storage.setItem(key, raw);
      return key;
    } catch {
      return null;
    }
  }

  // Com o backup garantido, falhar ao regravar não impede o app de abrir: tenta na próxima mutação.
  private tryPersist(envelope: Envelope): void {
    try {
      this.persist(envelope);
    } catch {
      // mantém os dados só em memória até a próxima mutação.
    }
  }
}
