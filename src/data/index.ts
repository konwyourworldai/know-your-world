import countries from '../../data/countries.json';
import regionsFile from '../../data/regions.json';
import type { Entity, Region } from './types';

export const ENTITIES = countries.entities as Entity[];
export const REGIONS = regionsFile.regions as Region[];

const byId = new Map(ENTITIES.map((e) => [e.id, e]));

export function getEntity(id: string): Entity {
  const e = byId.get(id);
  if (!e) throw new Error(`Unknown entity ${id}`);
  return e;
}

export function getRegion(id: string): Region {
  const r = REGIONS.find((x) => x.id === id);
  if (!r) throw new Error(`Unknown region ${id}`);
  return r;
}

export const regionEntities = (regionId: string): Entity[] => getRegion(regionId).members.map(getEntity);

/** Land neighbours that are countries (what "name all neighbours" counts). */
export const neighbourCountries = (e: Entity): Entity[] =>
  e.borders.map(getEntity).filter((b) => b.kind === 'country').sort((a, b) => a.name.localeCompare(b.name));

/** Land neighbours that are territories (shown as extra info). */
export const neighbourTerritories = (e: Entity): Entity[] =>
  e.borders.map(getEntity).filter((b) => b.kind === 'territory').sort((a, b) => a.name.localeCompare(b.name));

/** Capitals that count as a correct answer. */
export const acceptedCapitals = (e: Entity) => e.capitals.filter((c) => c.accepted);

/** "Greenland – territory of Denmark" style label. */
export function displayName(e: Entity): string {
  return e.kind === 'territory' && e.statusLabel ? `${e.name} – ${e.statusLabel}` : e.name;
}

export const flagUrl = (e: Entity) => `${import.meta.env.BASE_URL}flags/${e.flag}`;
