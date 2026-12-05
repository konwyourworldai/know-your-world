// Key-value storage on the device. Everything goes through this interface, so a cloud-synced
// implementation (accounts) can be added later without touching the rest of the app.
import { get, set, del } from 'idb-keyval';

export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
}

/** IndexedDB in the browser (survives app restarts, works offline). */
export const indexedDbStore: KeyValueStore = {
  get: (k) => get(k),
  set: (k, v) => set(k, v),
  delete: (k) => del(k),
};

/** In-memory store, for tests and as fallback when IndexedDB is unavailable (e.g. private mode). */
export function memoryStore(): KeyValueStore {
  const m = new Map<string, unknown>();
  return {
    get: async <T,>(k: string) => m.get(k) as T | undefined,
    set: async (k, v) => void m.set(k, v),
    delete: async (k) => void m.delete(k),
  };
}
