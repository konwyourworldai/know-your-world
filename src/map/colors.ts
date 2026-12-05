// Give neighbouring countries different colours so borders are easy to see on a map without names.
import { ENTITIES } from '../data';

export const PALETTE = ['#4f6b52', '#6d7a48', '#7b6a4c', '#4f6f6c', '#6f5b5b', '#5d6f86'];

/** Greedy colouring: biggest neighbour lists first, each country gets the first colour its neighbours don't use. */
export function colourIndex(): Map<string, number> {
  const out = new Map<string, number>();
  const sorted = [...ENTITIES].sort((a, b) => b.borders.length - a.borders.length || a.id.localeCompare(b.id));
  for (const e of sorted) {
    const used = new Set(e.borders.map((b) => out.get(b)).filter((x) => x !== undefined));
    let c = 0;
    while (used.has(c)) c++;
    // vary the colour of countries without neighbours (islands) so they are not all the same
    out.set(e.id, e.borders.length === 0 ? e.id.charCodeAt(0) % PALETTE.length : c % PALETTE.length);
  }
  return out;
}

const INDEX = colourIndex();
export const countryColour = (id: string) => PALETTE[INDEX.get(id) ?? 0];
