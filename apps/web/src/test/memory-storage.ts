/**
 * Storage em memória para testes; `failWith` simula falhas de gravação (ex.: cota).
 * `failWhen` restringe a falha a certas chaves (ex.: só as de backup).
 */
export class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();
  failWith: Error | null = null;
  failWhen: ((key: string) => boolean) | null = null;
  failReads: Error | null = null;

  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    if (this.failReads) throw this.failReads;
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    if (this.failWith && (!this.failWhen || this.failWhen(key))) throw this.failWith;
    this.map.set(key, value);
  }
  keys(): string[] {
    return [...this.map.keys()];
  }
}

export function quotaError(): DOMException {
  return new DOMException('The quota has been exceeded.', 'QuotaExceededError');
}
