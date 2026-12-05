import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { indexedDbStore, memoryStore, type KeyValueStore } from './kv';
import { emptyProgress, loadProgress, saveProgress, type Progress } from './progress';

interface Ctx {
  progress: Progress;
  ready: boolean;
  update(fn: (p: Progress) => Progress): void;
}

const ProgressCtx = createContext<Ctx | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<KeyValueStore>(indexedDbStore);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadProgress(storeRef.current)
      .catch(() => {
        storeRef.current = memoryStore(); // IndexedDB blocked: keep working for this visit
        return emptyProgress();
      })
      .then((p) => {
        setProgress(p);
        setReady(true);
      });
  }, []);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((prev) => {
      const next = fn(prev);
      saveProgress(storeRef.current, next).catch(() => {});
      return next;
    });
  }, []);

  return <ProgressCtx.Provider value={{ progress, ready, update }}>{children}</ProgressCtx.Provider>;
}

export function useProgress(): Ctx {
  const c = useContext(ProgressCtx);
  if (!c) throw new Error('useProgress outside ProgressProvider');
  return c;
}
