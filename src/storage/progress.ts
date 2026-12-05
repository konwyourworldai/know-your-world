// The learner's progress, stored on the device. One JSON object, versioned, so it can be
// exported/imported as a backup and later synced to an account.
import type { KeyValueStore } from './kv';
import type { StoredCard } from '../learn/srs';

export interface LessonRecord {
  /** Where you are in the learning run (index of the country shown), to resume later. */
  pos: number;
  completedAt?: string;
}

export interface Progress {
  version: 1;
  lessons: Record<string, LessonRecord>; // key: scopeKey, e.g. "continent:Europe"
  /** When each country/territory was first learned (shown in a learning run). Quizzes use these. */
  learned: Record<string, string>;
  /** Per country: ids of quiz sessions in which its location was right at first try (mastery rule). */
  mastery: Record<string, string[]>;
  srs: Record<string, StoredCard>; // key: itemId, e.g. "FR:capital"
  xp: number;
}

export const emptyProgress = (): Progress => ({ version: 1, lessons: {}, learned: {}, mastery: {}, srs: {}, xp: 0 });

const KEY = 'progress-v1';

export async function loadProgress(store: KeyValueStore): Promise<Progress> {
  const p = await store.get<Progress>(KEY);
  return p && p.version === 1 ? { ...emptyProgress(), ...p } : emptyProgress();
}

export const saveProgress = (store: KeyValueStore, p: Progress) => store.set(KEY, p);
