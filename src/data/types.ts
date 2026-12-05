// Data model for every country and territory. Designed to grow: new fact types go into
// `facts` (e.g. highest mountain, longest river, subdivisions) without changing the rest.

export type EntityKind = 'country' | 'territory';

export interface Capital {
  name: string;
  /** Other accepted spellings, e.g. "Nay Pyi Taw" for Naypyidaw. */
  aliases: string[];
  /** e.g. "capital", "legislative capital", "seat of government". */
  role: string;
  /** false = shown as information but not accepted as a quiz answer. */
  accepted: boolean;
  /** [longitude, latitude] */
  coord: [number, number];
}

export interface Subdivision {
  name: string;
  aliases?: string[];
  capital?: string;
  type?: string; // e.g. "region", "province", "state"
}

export interface EntityFacts {
  highestPoint?: { name: string; elevationM: number };
  longestRivers?: { name: string; lengthKm?: number }[];
  subdivisions?: Subdivision[];
  /** "Did you know?" facts, often about disputed or surprising points. */
  trivia?: string[];
  [key: string]: unknown;
}

export interface Entity {
  /** ISO 3166-1 alpha-2 code (XK = Kosovo). */
  id: string;
  iso3: string;
  kind: EntityKind;
  /** Display name (English). */
  name: string;
  /** Other accepted names, e.g. "Czech Republic" for Czechia. */
  aliases: string[];
  /** Short names shared by two entities (e.g. "Congo"), accepted for whichever is asked. */
  sharedAliases?: string[];
  region: string;
  /** Empty for territories without a capital (e.g. Hong Kong). */
  capitals: Capital[];
  /** Ids of countries and territories this one shares a land border with. */
  borders: string[];
  /** File name in public/flags/. */
  flag: string;
  wikidata: string;
  /** Territories only: the sovereign country's id. */
  sovereign?: string;
  /** Territories only: e.g. "territory of Denmark". */
  statusLabel?: string;
  facts: EntityFacts;
}

export interface Region {
  id: string;
  name: string;
  continent: string;
  members: string[];
}
