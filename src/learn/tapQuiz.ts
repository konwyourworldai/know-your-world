// "Tap <country>" quiz on the map. The scope (region or continent) is walked through in sweeps
// of neighbouring countries; it is one continuous session. A miss is asked again a few questions later.
import { shuffle } from './random';

export const SWEEP_SIZE = 8;
export const REQUEUE_GAP = 3;

export interface TapQuizState {
  sweeps: string[][];
  sweep: number;
  /** Remaining questions in the current sweep; queue[0] is being asked. */
  queue: string[];
  /** Result of the first attempt per country (true = right first time). */
  firstTry: Record<string, boolean>;
  finished: boolean;
}

/** Split the scope (already in geographic order) into sweeps of about SWEEP_SIZE, evenly sized. */
export function makeSweeps(ids: string[], size = SWEEP_SIZE): string[][] {
  const n = Math.max(1, Math.round(ids.length / size));
  const per = Math.ceil(ids.length / n);
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += per) out.push(ids.slice(i, i + per));
  return out;
}

export function startQuiz(ids: string[], rand: () => number): TapQuizState {
  const sweeps = makeSweeps(ids).map((s) => shuffle(s, rand));
  return { sweeps, sweep: 0, queue: [...sweeps[0]], firstTry: {}, finished: ids.length === 0 };
}

export const currentTarget = (s: TapQuizState): string | null => (s.finished ? null : s.queue[0] ?? null);

export interface TapResult {
  correct: boolean;
  target: string;
  state: TapQuizState;
  /** true when this answer started a new sweep (the map should zoom). */
  newSweep: boolean;
}

export function answer(s: TapQuizState, tapped: string): TapResult {
  const target = s.queue[0];
  const correct = tapped === target;
  const firstTry = target in s.firstTry ? s.firstTry : { ...s.firstTry, [target]: correct };
  let queue = s.queue.slice(1);
  if (!correct) queue = [...queue.slice(0, REQUEUE_GAP), target, ...queue.slice(REQUEUE_GAP)];
  let sweep = s.sweep;
  let finished = false;
  let newSweep = false;
  if (queue.length === 0) {
    if (sweep + 1 < s.sweeps.length) {
      sweep += 1;
      queue = [...s.sweeps[sweep]];
      newSweep = true;
    } else finished = true;
  }
  return { correct, target, newSweep, state: { ...s, sweep, queue, firstTry, finished } };
}

export const totalQuestions = (s: TapQuizState) => s.sweeps.reduce((n, w) => n + w.length, 0);
export const answeredCount = (s: TapQuizState) => Object.keys(s.firstTry).filter((id) => !s.queue.includes(id)).length;

/** Mastery rule (until FSRS stability takes over): right at first try in 2 separate sessions. */
export const MASTERY_SESSIONS = 2;
export function isMastered(sessions: string[] | undefined): boolean {
  return new Set(sessions ?? []).size >= MASTERY_SESSIONS;
}
