/** Storage que vive só na memória da página: usado quando o do navegador está bloqueado. */
export class VolatileStorage implements Storage {
  private readonly map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

/** Só ler `window.localStorage` já lança SecurityError com cookies bloqueados; nesse caso o app segue em memória. */
export function safeLocalStorage(): Storage {
  try {
    return window.localStorage;
  } catch {
    return new VolatileStorage();
  }
}

export const isVolatileStorage = (storage: Storage): boolean => storage instanceof VolatileStorage;
