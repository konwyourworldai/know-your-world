// Builds a Duolingo-style lesson: a few new countries are introduced, then immediately practised,
// mixed with countries from earlier in the lesson. Wrong answers come back a few steps later.
import { getEntity, acceptedCapitals, ENTITIES } from '../data';
import { rng, shuffle } from './random';

export type QuestionKind = 'capitalOf' | 'countryOfCapital' | 'flagOf' | 'mapOf';

export type Step =
  | { type: 'intro'; id: string }
  | { type: 'choice'; kind: QuestionKind; id: string; options: string[] }
  | { type: 'typing'; kind: 'capitalOf' | 'countryOfCapital'; id: string };

export const BATCH = 4; // new countries introduced at a time

const hasCapital = (id: string) => acceptedCapitals(getEntity(id)).length > 0;

/** Four answer options (entity ids) including the right one; distractors preferably from the same lesson. */
export function options(id: string, pool: string[], rand: () => number, needCapital: boolean): string[] {
  const ok = (x: string) => x !== id && (!needCapital || hasCapital(x));
  let cands = pool.filter(ok);
  if (cands.length < 3) cands = [...cands, ...ENTITIES.map((e) => e.id).filter((x) => ok(x) && !cands.includes(x))];
  // Prefer the same region: those are the confusable ones.
  const region = getEntity(id).region;
  const near = shuffle(cands.filter((x) => getEntity(x).region === region), rand);
  const far = shuffle(cands.filter((x) => getEntity(x).region !== region), rand);
  const picks = [...near.slice(0, 2), ...far].slice(0, 3);
  while (picks.length < 3) picks.push(near[picks.length] ?? far[picks.length]);
  return shuffle([id, ...picks.slice(0, 3)], rand);
}

export function buildPlan(entityIds: string[], seed = Date.now()): Step[] {
  const rand = rng(seed);
  const steps: Step[] = [];
  const kindsFor = (id: string): QuestionKind[] => (hasCapital(id) ? ['capitalOf', 'flagOf', 'mapOf', 'countryOfCapital'] : ['flagOf', 'mapOf']);
  const choice = (id: string, kind: QuestionKind): Step => ({
    type: 'choice', kind, id, options: options(id, entityIds, rand, kind === 'capitalOf' || kind === 'countryOfCapital'),
  });
  const batches: string[][] = [];
  for (let i = 0; i < entityIds.length; i += BATCH) batches.push(entityIds.slice(i, i + BATCH));

  batches.forEach((batch, b) => {
    for (const id of batch) steps.push({ type: 'intro', id });
    const qs: Step[] = [];
    // Two multiple-choice questions per new country.
    for (const id of batch) for (const kind of shuffle(kindsFor(id), rand).slice(0, 2)) qs.push(choice(id, kind));
    // Typing for the previous batch (a little later = better memory).
    if (b > 0) for (const id of batches[b - 1]) if (hasCapital(id)) qs.push({ type: 'typing', kind: rand() < 0.5 ? 'capitalOf' : 'countryOfCapital', id });
    // A few reviews of anything learned earlier in this lesson.
    const earlier = batches.slice(0, Math.max(0, b - 1)).flat();
    for (const id of shuffle(earlier, rand).slice(0, 2)) qs.push(choice(id, shuffle(kindsFor(id), rand)[0]));
    steps.push(...shuffle(qs, rand));
  });
  // Finish with typing for the last batch.
  const last = batches[batches.length - 1] ?? [];
  for (const id of last) if (hasCapital(id)) steps.push({ type: 'typing', kind: rand() < 0.5 ? 'capitalOf' : 'countryOfCapital', id });
  return steps;
}

/** Wrong answer: ask the same question again a few steps later (or at the end). */
export function requeue(steps: Step[], pos: number, step: Step, gap = 4): Step[] {
  const at = Math.min(steps.length, pos + 1 + gap);
  return [...steps.slice(0, at), step, ...steps.slice(at)];
}
