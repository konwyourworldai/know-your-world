// Checks a typed answer against the accepted names, forgiving small typos — but never when
// the typo is itself (closer to) another valid answer, e.g. "Niger" is not accepted for Nigeria.
import { editDistance, allowedTypos, key } from './text';

export interface Candidate {
  /** What the answer refers to, e.g. an entity id or "NG:capital". */
  id: string;
  /** Display spelling shown as the correct answer. */
  display: string;
  /** All accepted spellings (display included). */
  names: string[];
}

export type Verdict =
  | { result: 'exact'; id: string; display: string }
  | { result: 'typo'; id: string; display: string }
  | { result: 'wrong'; matchedId?: string; matchedDisplay?: string }
  | { result: 'ambiguous'; ids: string[] };

/**
 * @param input   what the player typed
 * @param targets the candidates that count as correct for this question
 * @param universe every candidate of this kind (to recognise "right name, wrong thing")
 */
export function checkAnswer(input: string, targets: Candidate[], universe: Candidate[]): Verdict {
  const k = key(input);
  if (!k) return { result: 'wrong' };
  const targetIds = new Set(targets.map((t) => t.id));
  const all = [...targets, ...universe.filter((u) => !targetIds.has(u.id))];

  // 1. Exact match (after normalising) — a target wins over everything else.
  const exactTargets = targets.filter((t) => t.names.some((n) => key(n) === k));
  if (exactTargets.length) return { result: 'exact', id: exactTargets[0].id, display: exactTargets[0].display };
  const exactOthers = all.filter((c) => c.names.some((n) => key(n) === k));
  if (exactOthers.length) return { result: 'wrong', matchedId: exactOthers[0].id, matchedDisplay: exactOthers[0].display };

  // 2. Typos: find the closest name among all candidates.
  let best: { c: Candidate; d: number } | null = null;
  let tie = false;
  for (const c of all) {
    for (const n of c.names) {
      const nk = key(n);
      const d = editDistance(k, nk);
      if (d > allowedTypos(nk.length)) continue;
      if (!best || d < best.d) {
        best = { c, d };
        tie = false;
      } else if (d === best.d && best.c.id !== c.id) tie = true;
    }
  }
  if (!best) return { result: 'wrong' };
  if (tie) {
    // Equally close to a target and another answer: don't guess.
    return { result: 'wrong' };
  }
  if (targetIds.has(best.c.id)) return { result: 'typo', id: best.c.id, display: best.c.display };
  return { result: 'wrong', matchedId: best.c.id, matchedDisplay: best.c.display };
}
