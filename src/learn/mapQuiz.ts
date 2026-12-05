// "Where is <country>?" map quiz over a whole region or continent.
// Every country is asked once, in random order. You get up to 3 tries (3, 2 or 1 point);
// in strict mode just one. Skip moves a question to the end. Missed ones can be practised again.
import { shuffle } from './random';

export type QuizMode = 'practice' | 'test' | 'strict';
/** 1, 2, 3 = right at that try; 'missed' = out of tries or "show me". */
export type QuizResult = 1 | 2 | 3 | 'missed';

export interface MapQuizState {
  mode: QuizMode;
  /** Questions still to ask; queue[0] is being asked. */
  queue: string[];
  /** Wrong tries on the current question. */
  wrong: number;
  results: Record<string, QuizResult>;
  total: number;
}

export const maxTries = (mode: QuizMode) => (mode === 'strict' ? 1 : 3);

export function startMapQuiz(ids: string[], mode: QuizMode, rand: () => number): MapQuizState {
  return { mode, queue: shuffle(ids, rand), wrong: 0, results: {}, total: ids.length };
}

export const currentQuestion = (s: MapQuizState): string | null => s.queue[0] ?? null;
export const isFinished = (s: MapQuizState) => s.queue.length === 0;
export const questionNumber = (s: MapQuizState) => Math.min(s.total, Object.keys(s.results).length + 1);

/** Points for a result: 3 for first try, 2 for second, 1 for third; strict: 3 or nothing. */
export function points(r: QuizResult | undefined): number {
  return r === 1 ? 3 : r === 2 ? 2 : r === 3 ? 1 : 0;
}
export const score = (s: MapQuizState) => Object.values(s.results).reduce((a, r) => a + points(r), 0);
export const maxScore = (s: MapQuizState) => s.total * 3;
export const missedIds = (s: MapQuizState) => Object.keys(s.results).filter((id) => s.results[id] !== 1);

export interface Answer {
  correct: boolean;
  target: string;
  /** Out of tries: the right country should be shown. */
  revealed: boolean;
  triesLeft: number;
  state: MapQuizState;
}

function finish(s: MapQuizState, target: string, r: QuizResult): MapQuizState {
  return { ...s, queue: s.queue.slice(1), wrong: 0, results: { ...s.results, [target]: r } };
}

export function answerMapQuiz(s: MapQuizState, tapped: string): Answer {
  const target = s.queue[0];
  if (tapped === target) {
    return { correct: true, target, revealed: false, triesLeft: 0, state: finish(s, target, (s.wrong + 1) as QuizResult) };
  }
  const wrong = s.wrong + 1;
  const left = maxTries(s.mode) - wrong;
  if (left <= 0) return { correct: false, target, revealed: true, triesLeft: 0, state: finish(s, target, 'missed') };
  return { correct: false, target, revealed: false, triesLeft: left, state: { ...s, wrong } };
}

/** "Show me": the country is shown and counts as missed. */
export const showMe = (s: MapQuizState): MapQuizState => finish(s, s.queue[0], 'missed');

/** Skip: ask this one at the end (tries so far are forgotten). */
export function skip(s: MapQuizState): MapQuizState {
  if (s.queue.length < 2) return s;
  return { ...s, queue: [...s.queue.slice(1), s.queue[0]], wrong: 0 };
}

/** Mastery rule: right at first try in 2 separate quiz rounds. */
export const MASTERY_SESSIONS = 2;
export function isMastered(sessions: string[] | undefined): boolean {
  return new Set(sessions ?? []).size >= MASTERY_SESSIONS;
}
