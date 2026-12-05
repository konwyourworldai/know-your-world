// Spaced repetition with FSRS: every fact ("item") has its own memory card and comes back
// just before you would forget it.
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';

export type ItemKind = 'capital' | 'fromCapital' | 'flag' | 'map' | 'borders';
export const itemId = (entityId: string, kind: ItemKind) => `${entityId}:${kind}`;

/** A card as stored on the device (dates as ISO strings, so it fits in JSON backups). */
export type StoredCard = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string };

const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: true });

const toCard = (s: StoredCard): Card => ({ ...s, due: new Date(s.due), last_review: s.last_review ? new Date(s.last_review) : undefined });
const fromCard = (c: Card): StoredCard => ({ ...c, due: c.due.toISOString(), last_review: c.last_review?.toISOString() });

export type Outcome = 'exact' | 'typo' | 'wrong';
const RATING: Record<Outcome, Grade> = { exact: Rating.Good, typo: Rating.Hard, wrong: Rating.Again };

/** Update (or create) the card for an item after an answer. */
export function review(card: StoredCard | undefined, outcome: Outcome, now = new Date()): StoredCard {
  const c = card ? toCard(card) : createEmptyCard(now);
  return fromCard(scheduler.next(c, now, RATING[outcome]).card);
}

export const isDue = (card: StoredCard, now = new Date()) => new Date(card.due) <= now;
