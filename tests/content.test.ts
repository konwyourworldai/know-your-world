// Content check: the facts in data/countries.json must be complete, consistent and
// every difference with the sources must be covered by an owner decision.
import { describe, expect, it } from 'vitest';
import { loadAll, structuralErrors, differences, TRICKY_CASES } from '../scripts/lib/content-check.mjs';

const data = loadAll();
const byId = Object.fromEntries(data.master.entities.map((e: { id: string }) => [e.id, e]));

describe('completeness and consistency', () => {
  it('every country/territory has name, capital, flag, map shape and region; borders are symmetric', () => {
    expect(structuralErrors(data)).toEqual([]);
  });
});

describe('known tricky cases', () => {
  for (const t of TRICKY_CASES) {
    it(t.text, () => expect(t.check(byId)).toBe(true));
  }
});

describe('comparison with sources', () => {
  const diffs = differences(data);
  const covered = new Set(data.decisions.decisions.flatMap((d: { keys: string[] }) => d.keys));
  it('every difference with a source is listed in data/review/decisions.json', () => {
    expect(diffs.filter((d: { key: string }) => !covered.has(d.key)).map((d: { text: string }) => d.text)).toEqual([]);
  });
  it('decisions.json has no stale keys', () => {
    const live = new Set(diffs.map((d: { key: string }) => d.key));
    expect([...covered].filter((k) => !live.has(k))).toEqual([]);
  });
  it('all decisions are approved by the owner', () => {
    const open = data.decisions.decisions.filter((d: { status: string }) => d.status !== 'approved').map((d: { id: string }) => d.id);
    expect(open).toEqual([]);
  });
});
