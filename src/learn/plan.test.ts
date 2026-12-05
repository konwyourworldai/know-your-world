import { describe, expect, it } from 'vitest';
import { buildPlan, options, requeue, BATCH } from './plan';
import { scopeEntityIds } from './scope';
import { rng } from './random';

describe('lesson plan', () => {
  const ids = scopeEntityIds({ kind: 'continent', id: 'Europe' });
  const plan = buildPlan(ids, 42);

  it('covers every country and territory of the continent', () => {
    expect(ids.length).toBe(46 + 7);
    const introduced = plan.filter((s) => s.type === 'intro').map((s) => s.id);
    expect(new Set(introduced)).toEqual(new Set(ids));
  });
  it('asks about a country only after introducing it', () => {
    const seen = new Set<string>();
    for (const s of plan) {
      if (s.type === 'intro') seen.add(s.id);
      else expect(seen.has(s.id)).toBe(true);
    }
  });
  it('gives four different options that include the answer', () => {
    for (const s of plan) {
      if (s.type !== 'choice') continue;
      expect(s.options).toHaveLength(4);
      expect(new Set(s.options).size).toBe(4);
      expect(s.options).toContain(s.id);
    }
  });
  it('never asks capital questions about Macau (no capital)', () => {
    const p = buildPlan(scopeEntityIds({ kind: 'region', id: 'east-asia' }), 1);
    expect(p.some((s) => s.id === 'MO' && s.type !== 'intro' && s.kind !== 'flagOf' && s.kind !== 'mapOf')).toBe(false);
  });
  it('introduces countries in small batches', () => {
    const firstQuestion = plan.findIndex((s) => s.type !== 'intro');
    expect(firstQuestion).toBe(BATCH);
  });
  it('is reproducible with the same seed', () => expect(buildPlan(ids, 7)).toEqual(buildPlan(ids, 7)));
  it('capital distractors always have a capital', () => {
    const o = options('CN', ['CN', 'MO', 'HK', 'JP', 'KR'], rng(3), true);
    expect(o).not.toContain('MO');
  });
});

describe('requeue', () => {
  it('puts a missed question back a few steps later', () => {
    const steps = buildPlan(['FR', 'DE', 'IT', 'ES', 'PT'], 1);
    const missed = steps[5];
    const next = requeue(steps, 5, missed);
    expect(next).toHaveLength(steps.length + 1);
    expect(next[10]).toEqual(missed);
  });
});
