import { describe, expect, it, vi } from 'vitest';
import { DATA_KEY } from './storage-schema';
import { watchStorage } from './watch-storage';

describe('watchStorage', () => {
  it('invalida o cache e avisa quando a chave de dados muda', () => {
    const db = { invalidate: vi.fn() };
    const onChange = vi.fn();
    const stop = watchStorage(db, onChange);
    window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    expect(db.invalidate).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent('storage', { key: null })); // localStorage.clear()
    expect(onChange).toHaveBeenCalledTimes(2);
    stop();
  });

  it('ignora outras chaves e para após cancelar', () => {
    const db = { invalidate: vi.fn() };
    const onChange = vi.fn();
    const stop = watchStorage(db, onChange);
    window.dispatchEvent(new StorageEvent('storage', { key: 'gerenciador-projeto:theme' }));
    expect(onChange).not.toHaveBeenCalled();
    stop();
    window.dispatchEvent(new StorageEvent('storage', { key: DATA_KEY }));
    expect(onChange).not.toHaveBeenCalled();
    expect(db.invalidate).not.toHaveBeenCalled();
  });
});
