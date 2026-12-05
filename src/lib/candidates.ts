import { ENTITIES, acceptedCapitals } from '../data';
import type { Entity } from '../data/types';
import type { Candidate } from './answer';

/** A country or territory as an answer (its name and accepted aliases). */
export const entityCandidate = (e: Entity): Candidate => ({
  id: e.id,
  display: e.name,
  names: [e.name, ...e.aliases, ...(e.sharedAliases ?? [])],
});

/** Each accepted capital of an entity as an answer, id "XX:capital:name". */
export const capitalCandidates = (e: Entity): Candidate[] =>
  acceptedCapitals(e).map((c) => ({ id: `${e.id}:capital:${c.name}`, display: c.name, names: [c.name, ...c.aliases] }));

export const ALL_ENTITY_CANDIDATES: Candidate[] = ENTITIES.map(entityCandidate);
export const ALL_CAPITAL_CANDIDATES: Candidate[] = ENTITIES.flatMap(capitalCandidates);
