import type { LocalStorageDatabase } from './local-storage-db';
import { DATA_KEY } from './storage-schema';

/** Observa mudanças da chave de dados feitas por outras abas. Retorna a função de cancelamento. */
export function watchStorage(
  db: Pick<LocalStorageDatabase, 'invalidate'>,
  onExternalChange: () => void,
  target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key !== null && event.key !== DATA_KEY) return;
    db.invalidate();
    onExternalChange();
  };
  target.addEventListener('storage', handler);
  return () => target.removeEventListener('storage', handler);
}
