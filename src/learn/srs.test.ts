import { describe, expect, it } from 'vitest';
import { review, isDue } from './srs';

describe('spaced repetition', () => {
  const t0 = new Date('2026-01-01T10:00:00Z');
  it('a new item answered correctly comes back later, not now', () => {
    const c = review(undefined, 'exact', t0);
    expect(isDue(c, t0)).toBe(false);
  });
  it('intervals grow when you keep answering correctly', () => {
    let c = review(undefined, 'exact', t0);
    const first = new Date(c.due).getTime() - t0.getTime();
    let now = new Date(c.due);
    c = review(c, 'exact', now);
    now = new Date(c.due);
    c = review(c, 'exact', now);
    const later = new Date(c.due).getTime() - now.getTime();
    expect(later).toBeGreaterThan(first);
  });
  it('a wrong answer makes the item come back soon', () => {
    let c = review(undefined, 'exact', t0);
    const now = new Date(c.due);
    c = review(c, 'wrong', now);
    expect(new Date(c.due).getTime() - now.getTime()).toBeLessThan(24 * 3600 * 1000);
  });
  it('survives a JSON round trip (backups)', () => {
    const c = review(undefined, 'typo', t0);
    expect(JSON.parse(JSON.stringify(c))).toEqual(c);
  });
});
