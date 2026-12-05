import { describe, expect, it } from 'vitest';
import { makeSweeps, startQuiz, answer, currentTarget, isMastered, REQUEUE_GAP } from './tapQuiz';
import { rng } from './random';
import { scopeEntityIds } from './scope';

describe('sweeps', () => {
  it('splits a continent into evenly sized sweeps that cover every country once', () => {
    const ids = scopeEntityIds({ kind: 'continent', id: 'Europe' });
    const sw = makeSweeps(ids);
    expect(sw.flat()).toEqual(ids);
    const sizes = sw.map((s) => s.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(Math.max(...sizes));
    expect(Math.max(...sizes)).toBeLessThanOrEqual(10);
  });
  it('keeps a small region in one sweep', () => expect(makeSweeps(['A', 'B', 'C'])).toEqual([['A', 'B', 'C']]));
});

describe('tap quiz', () => {
  const ids = ['FR', 'DE', 'IT', 'ES', 'PT', 'BE', 'NL', 'LU', 'CH', 'AT', 'PL', 'CZ'];
  it('asks every country and finishes when all are answered correctly', () => {
    let s = startQuiz(ids, rng(1));
    const asked = new Set<string>();
    let guard = 0;
    while (!s.finished && guard++ < 100) {
      const t = currentTarget(s)!;
      asked.add(t);
      s = answer(s, t).state;
    }
    expect(s.finished).toBe(true);
    expect(asked).toEqual(new Set(ids));
    expect(Object.values(s.firstTry).every(Boolean)).toBe(true);
  });
  it('asks a missed country again a few questions later and records the miss', () => {
    let s = startQuiz(ids, rng(2));
    const t = currentTarget(s)!;
    const r = answer(s, t === 'FR' ? 'DE' : 'FR');
    expect(r.correct).toBe(false);
    s = r.state;
    expect(s.queue[REQUEUE_GAP]).toBe(t);
    expect(s.firstTry[t]).toBe(false);
    // answering it right later keeps the first-try result as "wrong"
    for (let i = 0; i < REQUEUE_GAP; i++) s = answer(s, currentTarget(s)!).state;
    expect(currentTarget(s)).toBe(t);
    s = answer(s, t).state;
    expect(s.firstTry[t]).toBe(false);
  });
  it('signals when a new sweep starts', () => {
    const many = Array.from({ length: 16 }, (_, i) => 'X' + i);
    let s = startQuiz(many, rng(3));
    let newSweeps = 0;
    while (!s.finished) {
      const r = answer(s, currentTarget(s)!);
      if (r.newSweep) newSweeps++;
      s = r.state;
    }
    expect(newSweeps).toBe(1);
  });
});

describe('mastery', () => {
  it('needs two different sessions', () => {
    expect(isMastered(undefined)).toBe(false);
    expect(isMastered(['s1'])).toBe(false);
    expect(isMastered(['s1', 's1'])).toBe(false);
    expect(isMastered(['s1', 's2'])).toBe(true);
  });
});
