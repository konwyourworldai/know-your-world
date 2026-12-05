import { describe, expect, it } from 'vitest';
import { rng } from './random';
import {
  answerMapQuiz, currentQuestion, isFinished, isMastered, maxScore, missedIds, points, score, showMe, skip, startMapQuiz,
} from './mapQuiz';

const ids = ['DE', 'FR', 'NL', 'BE'];

describe('map quiz', () => {
  it('asks every country once, in a shuffled order', () => {
    const s = startMapQuiz(ids, 'practice', rng(1));
    expect([...s.queue].sort()).toEqual([...ids].sort());
    expect(maxScore(s)).toBe(12);
  });

  it('gives 3, 2 or 1 point for the first, second or third try', () => {
    let s = startMapQuiz(['DE', 'FR'], 'practice', rng(2));
    const t = currentQuestion(s)!;
    const other = t === 'DE' ? 'FR' : 'DE';
    let a = answerMapQuiz(s, other);
    expect(a.correct).toBe(false);
    expect(a.triesLeft).toBe(2);
    a = answerMapQuiz(a.state, t);
    expect(a.correct).toBe(true);
    s = a.state;
    expect(s.results[t]).toBe(2);
    s = answerMapQuiz(s, currentQuestion(s)!).state;
    expect(isFinished(s)).toBe(true);
    expect(score(s)).toBe(2 + 3);
    expect(points(3)).toBe(1);
  });

  it('reveals the country after 3 wrong tries and moves on', () => {
    let s = startMapQuiz(ids, 'test', rng(3));
    const t = currentQuestion(s)!;
    const wrong = ids.find((i) => i !== t)!;
    s = answerMapQuiz(s, wrong).state;
    s = answerMapQuiz(s, wrong).state;
    const a = answerMapQuiz(s, wrong);
    expect(a.revealed).toBe(true);
    expect(a.state.results[t]).toBe('missed');
    expect(currentQuestion(a.state)).not.toBe(t);
    expect(missedIds(a.state)).toEqual([t]);
  });

  it('strict mode allows one try', () => {
    const s = startMapQuiz(ids, 'strict', rng(4));
    const t = currentQuestion(s)!;
    const a = answerMapQuiz(s, ids.find((i) => i !== t)!);
    expect(a.revealed).toBe(true);
  });

  it('skip moves the question to the end; show me counts as missed', () => {
    let s = startMapQuiz(ids, 'practice', rng(5));
    const t = currentQuestion(s)!;
    s = skip(s);
    expect(s.queue[s.queue.length - 1]).toBe(t);
    const u = currentQuestion(s)!;
    s = showMe(s);
    expect(s.results[u]).toBe('missed');
  });

  it('mastery needs two different rounds', () => {
    expect(isMastered(['a'])).toBe(false);
    expect(isMastered(['a', 'a'])).toBe(false);
    expect(isMastered(['a', 'b'])).toBe(true);
  });
});
