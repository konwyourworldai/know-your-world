// Content check: validates data/countries.json and compares it with every source snapshot.
// Used by the Vitest suite (tests/content.test.ts) and by `npm run check:report`.
import { readFileSync, existsSync } from 'node:fs';
import { feature } from 'topojson-client';
import { REGIONS } from '../regions.mjs';
import { norm } from './normalize.mjs';
import { parseFactbookBorders } from './factbook-names.mjs';

const ROOT = new URL('../../', import.meta.url);
const readJson = (p) => JSON.parse(readFileSync(new URL(p, ROOT), 'utf8'));

export function loadAll() {
  return {
    master: readJson('data/countries.json'),
    decisions: readJson('data/review/decisions.json'),
    sources: {
      wikidata: readJson('data/sources/wikidata.json'),
      mledoze: readJson('data/sources/mledoze.json'),
      factbook: readJson('data/sources/factbook.json'),
      naturalearth: readJson('data/sources/naturalearth.json'),
      meta: readJson('data/sources/meta.json'),
    },
    map: readJson('public/data/world.topo.json'),
  };
}

export const SOURCE_LABEL = { W: 'Wikidata', M: 'mledoze/countries', F: 'CIA World Factbook', N: 'Natural Earth map shapes' };

/** Structural checks. Returns a list of error strings (empty = OK). */
export function structuralErrors({ master, map }) {
  const errors = [];
  const ents = master.entities;
  const ids = new Set(ents.map((e) => e.id));
  const regionIds = new Set(REGIONS.map((r) => r.id));
  const obj = Object.values(map.objects)[0];
  const shapes = new Set(feature(map, obj).features.filter((f) => f.geometry).map((f) => f.properties.id));
  if (ids.size !== ents.length) errors.push('duplicate entity ids');
  for (const e of ents) {
    const where = `${e.id} (${e.name})`;
    if (!e.name?.trim()) errors.push(`${where}: no name`);
    if (!regionIds.has(e.region)) errors.push(`${where}: unknown region ${e.region}`);
    if (!REGIONS.find((r) => r.id === e.region)?.members.includes(e.id)) errors.push(`${where}: not a member of region ${e.region}`);
    if (!e.flag || !existsSync(new URL(`node_modules/flag-icons/flags/4x3/${e.flag}`, ROOT))) errors.push(`${where}: flag file missing`);
    if (!shapes.has(e.id)) errors.push(`${where}: no map shape`);
    if (!Array.isArray(e.capitals)) errors.push(`${where}: capitals missing`);
    else if (e.capitals.length === 0 && !NO_CAPITAL.has(e.id)) errors.push(`${where}: no capital`);
    else if (e.capitals.length > 0 && !e.capitals.some((c) => c.accepted)) {
      if (!NO_CAPITAL.has(e.id)) errors.push(`${where}: no accepted capital`);
    }
    for (const c of e.capitals ?? []) {
      if (!c.name?.trim()) errors.push(`${where}: capital without name`);
      if (!Array.isArray(c.coord) || c.coord.length !== 2) errors.push(`${where}: capital ${c.name} has no coordinates`);
    }
    if (e.kind === 'territory' && !e.statusLabel) errors.push(`${where}: territory without status label`);
    if (e.kind === 'territory' && e.sovereign && !ids.has(e.sovereign)) errors.push(`${where}: unknown sovereign ${e.sovereign}`);
    if (e.kind !== 'country' && e.kind !== 'territory') errors.push(`${where}: bad kind ${e.kind}`);
    for (const b of e.borders) {
      if (!ids.has(b)) errors.push(`${where}: border with unknown id ${b}`);
      else if (b === e.id) errors.push(`${where}: borders itself`);
      else if (!ents.find((x) => x.id === b).borders.includes(e.id)) errors.push(`${where}: borders ${b}, but ${b} does not list ${e.id} (not symmetric)`);
    }
    if (new Set(e.borders).size !== e.borders.length) errors.push(`${where}: duplicate border entries`);
  }
  // Every accepted name must point to exactly one entity.
  const owner = new Map();
  for (const e of ents) {
    for (const n of [e.name, ...e.aliases, ...(e.sharedAliases ?? [])]) {
      const k = norm(n);
      if ((e.sharedAliases ?? []).includes(n)) continue; // allowed to be shared (owner decision)
      if (owner.has(k) && owner.get(k) !== e.id) errors.push(`name "${n}" is used by both ${owner.get(k)} and ${e.id}`);
      owner.set(k, e.id);
    }
  }
  const countries = ents.filter((e) => e.kind === 'country');
  if (countries.length !== 197) errors.push(`expected 197 countries, found ${countries.length}`);
  return errors;
}

/** Entities that intentionally have no capital (pending/approved in decisions). */
export const NO_CAPITAL = new Set(['MO']);

function factbookCapitalNames(text) {
  if (!text) return [];
  const clean = text
    .replace(/&([a-z])[a-z]+;/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[;,]?\s*note\s*-.*$/i, '') // drop trailing notes
    .replace(/,\s*D\.?C\.?/g, ', DC'.replace(',', '')); // "Washington, DC" is one name
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of clean) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if ((ch === ';' || ch === ',') && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts
    .map((p) => p.replace(/\(.*?\)|\[.*?\]/g, '').trim())
    .filter((p) => p && !/^note\b/i.test(p) && !/^no official capital/i.test(p))
    .map((p) => p.replace(/\s+is the .*$/i, '').replace(/^government offices in the\s+/i, '').replace(/\s+in (Romanian|Russian)$/i, '').trim());
}

function sourceCapitals(code, { wikidata, mledoze, factbook }) {
  const out = {};
  out.W = wikidata[code]?.capitals.filter((c) => c.rank !== 'DeprecatedRank' && !c.ended).map((c) => c.name) ?? [];
  out.M = mledoze[code]?.capital ?? [];
  out.F = factbook[code]?.length ? factbook[code].flatMap((e) => factbookCapitalNames(e.capital)) : null; // null = no entry
  return out;
}

function sourceBorders(code, { mledoze, factbook, naturalearth }, fbNames) {
  return {
    M: new Set(mledoze[code]?.borders ?? []),
    F: factbook[code]?.length ? new Set(factbook[code].flatMap((e) => parseFactbookBorders(e.borderCountries, fbNames))) : null,
    N: new Set(naturalearth.entities[code]?.neighbours ?? []),
  };
}

/**
 * Every difference between the master file and a source. Each has a stable key; the key must
 * be covered by an entry in data/review/decisions.json.
 */
export function differences({ master, sources }) {
  const diffs = [];
  const ents = master.entities;
  const byId = Object.fromEntries(ents.map((e) => [e.id, e]));
  const fbNames = {};
  for (const [k, es] of Object.entries(sources.factbook)) for (const e of es) if (e.shortName && e.shortName !== 'none') fbNames[e.shortName] = k;

  // Names: each source's main name must be an accepted answer.
  for (const e of ents) {
    const accepted = new Set([e.name, ...e.aliases, ...(e.sharedAliases ?? [])].map(norm));
    const srcNames = {
      M: sources.mledoze[e.id]?.common,
      W: sources.wikidata[e.id]?.label,
      F: sources.factbook[e.id]?.[0]?.shortName,
    };
    for (const [s, n] of Object.entries(srcNames)) {
      if (!n || n === 'none') continue;
      const clean = n.replace(/&([a-z])[a-z]+;/g, '$1');
      if (!accepted.has(norm(clean))) {
        diffs.push({ key: `name:${e.id}:${norm(clean)}`, entity: e.id, topic: 'name', text: `${SOURCE_LABEL[s]} calls ${e.name} "${clean}", which is not accepted as an answer` });
      }
    }
  }

  // Capitals.
  for (const e of ents) {
    const caps = e.capitals.map((c) => ({ ...c, keys: new Set([c.name, ...c.aliases].map(norm)) }));
    const src = sourceCapitals(e.id, sources);
    const lines = [];
    for (const [s, names] of Object.entries(src)) {
      if (names === null) continue;
      const matched = new Set();
      for (const n of names) {
        const hit = caps.find((c) => c.keys.has(norm(n)));
        if (!hit) lines.push(`${SOURCE_LABEL[s]} lists "${n}", which is not in the app`);
        else {
          matched.add(hit.name);
          if (!hit.accepted) lines.push(`${SOURCE_LABEL[s]} lists "${n}" as capital; the app shows it as "${hit.role}" and does not accept it`);
        }
      }
      for (const c of caps) if (c.accepted && !matched.has(c.name)) lines.push(`the app accepts "${c.name}", but ${SOURCE_LABEL[s]} does not list it`);
      if (names.length === 0 && caps.some((c) => c.accepted)) lines.push(`${SOURCE_LABEL[s]} lists no capital`);
    }
    if (lines.length) diffs.push({ key: `capital:${e.id}`, entity: e.id, topic: 'capital', text: `${e.name}: ` + [...new Set(lines)].join('; ') });
  }

  // Borders (pairwise).
  const pairs = new Set();
  const srcB = Object.fromEntries(ents.map((e) => [e.id, sourceBorders(e.id, sources, fbNames)]));
  for (const e of ents) {
    const cand = new Set(e.borders);
    for (const s of Object.values(srcB[e.id])) if (s) for (const x of s) cand.add(x);
    for (const x of cand) pairs.add([e.id, x].sort().join('-'));
  }
  for (const key of [...pairs].sort()) {
    const [a, b] = key.split('-');
    const inApp = byId[a]?.borders.includes(b) ?? false;
    const votes = [];
    for (const s of ['F', 'M', 'N']) {
      const sa = srcB[a]?.[s];
      const sb = srcB[b]?.[s];
      if (sa === null && (sb === null || sb === undefined)) continue; // source has no data
      const yes = (sa?.has(b) ?? false) || (sb?.has(a) ?? false);
      if (yes !== inApp) votes.push(`${SOURCE_LABEL[s]} says ${yes ? 'yes' : 'no'}`);
    }
    if (votes.length) {
      const na = byId[a]?.name ?? a;
      const nb = byId[b]?.name ?? b;
      diffs.push({ key: `border:${key}`, entity: a, topic: 'border', text: `${na} – ${nb}: the app says ${inApp ? 'they share a land border' : 'no land border'}; ${votes.join(', ')}` });
    }
  }
  return diffs;
}

/** Known tricky facts. Each must hold in the master data. */
export const TRICKY_CASES = [
  { text: 'China has 14 neighbouring countries', check: (d) => countryBorders(d, 'CN').length === 14 },
  { text: 'Russia has 14 neighbouring countries', check: (d) => countryBorders(d, 'RU').length === 14 },
  { text: 'Lesotho only borders South Africa', check: (d) => same(d.LS.borders, ['ZA']) },
  { text: 'Vatican City only borders Italy', check: (d) => same(d.VA.borders, ['IT']) },
  { text: 'San Marino only borders Italy', check: (d) => same(d.SM.borders, ['IT']) },
  { text: 'Monaco only borders France', check: (d) => same(d.MC.borders, ['FR']) },
  { text: 'Portugal only borders Spain', check: (d) => same(d.PT.borders, ['ES']) },
  { text: 'Canada borders the United States (and Greenland since 2022, via Hans Island)', check: (d) => countryBorders(d, 'CA').join() === 'US' },
  { text: 'Brazil borders 9 countries plus French Guiana (France) — 10 in most pub quizzes', check: (d) => countryBorders(d, 'BR').length === 9 && d.BR.borders.includes('GF') },
  { text: 'Germany has 9 neighbours', check: (d) => countryBorders(d, 'DE').length === 9 },
  { text: 'Island countries (e.g. Australia, Japan, Iceland, Sri Lanka) have no land neighbours', check: (d) => ['AU', 'JP', 'IS', 'LK', 'NZ', 'MG', 'CY'].every((c) => d[c].borders.length === 0) },
  { text: 'Kazakhstan: capital Astana', check: (d) => acc(d.KZ).includes('Astana') },
  { text: 'Myanmar: capital Naypyidaw', check: (d) => acc(d.MM).includes('Naypyidaw') },
  { text: 'Nigeria: capital Abuja (not Lagos)', check: (d) => same(acc(d.NG), ['Abuja']) },
  { text: 'Australia: capital Canberra (not Sydney)', check: (d) => same(acc(d.AU), ['Canberra']) },
  { text: 'Sri Lanka: Sri Jayawardenepura Kotte is a capital', check: (d) => acc(d.LK).includes('Sri Jayawardenepura Kotte') },
  { text: 'Ivory Coast: capital Yamoussoukro (Abidjan not accepted)', check: (d) => same(acc(d.CI), ['Yamoussoukro']) },
  { text: 'Bolivia: Sucre (La Paz shown as seat of government)', check: (d) => same(acc(d.BO), ['Sucre']) && d.BO.capitals.some((c) => c.name === 'La Paz') },
  { text: 'South Africa: Pretoria (Cape Town and Bloemfontein shown)', check: (d) => same(acc(d.ZA), ['Pretoria']) && d.ZA.capitals.length === 3 },
  { text: 'Netherlands: capital Amsterdam (The Hague is the seat of government)', check: (d) => same(acc(d.NL), ['Amsterdam']) },
  { text: 'Turkey: capital Ankara (not Istanbul)', check: (d) => same(acc(d.TR), ['Ankara']) },
  { text: 'Canada: capital Ottawa', check: (d) => same(acc(d.CA), ['Ottawa']) },
  { text: 'Liechtenstein: capital Vaduz', check: (d) => same(acc(d.LI), ['Vaduz']) },
  { text: 'Brazil: capital Brasília', check: (d) => same(acc(d.BR), ['Brasília']) },
  { text: 'Czechia is also accepted as Czech Republic', check: (d) => d.CZ.aliases.includes('Czech Republic') },
  { text: "Ivory Coast is also accepted as Côte d'Ivoire", check: (d) => d.CI.aliases.includes("Côte d'Ivoire") },
  { text: 'Myanmar is also accepted as Burma', check: (d) => d.MM.aliases.includes('Burma') },
  { text: 'Eswatini is also accepted as Swaziland', check: (d) => d.SZ.aliases.includes('Swaziland') },
  { text: 'Greenland is a territory of Denmark', check: (d) => d.GL.kind === 'territory' && d.GL.sovereign === 'DK' },
  { text: 'Kosovo, Taiwan, Palestine and Vatican City are countries', check: (d) => ['XK', 'TW', 'PS', 'VA'].every((c) => d[c].kind === 'country') },
];
const acc = (e) => e.capitals.filter((c) => c.accepted).map((c) => c.name);
const same = (a, b) => [...a].sort().join('|') === [...b].sort().join('|');
export function countryBorders(byId, id) {
  return byId[id].borders.filter((b) => byId[b].kind === 'country').sort();
}
