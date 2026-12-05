import { REGIONS, getEntity } from '../data';

/** What a lesson covers: one region or a whole continent. */
export type Scope = { kind: 'region'; id: string } | { kind: 'continent'; id: string };

export const scopeKey = (s: Scope) => `${s.kind}:${s.id}`;

export function scopeName(s: Scope): string {
  return s.kind === 'continent' ? s.id : REGIONS.find((r) => r.id === s.id)?.name ?? s.id;
}

/** Entity ids in learning order: region by region, countries before territories. */
export function scopeEntityIds(s: Scope): string[] {
  const regions = s.kind === 'continent' ? REGIONS.filter((r) => r.continent === s.id) : REGIONS.filter((r) => r.id === s.id);
  return regions.flatMap((r) => {
    const ents = r.members.map(getEntity);
    return [...ents.filter((e) => e.kind === 'country'), ...ents.filter((e) => e.kind === 'territory')].map((e) => e.id);
  });
}
