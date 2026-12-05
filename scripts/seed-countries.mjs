#!/usr/bin/env node
// ONE-TIME seed of the curated master file data/countries.json from the source snapshots.
// After seeding, data/countries.json is the hand-maintained source of truth; the content
// check (npm test) compares it against every source and lists each difference.
// Run only with --force, because it overwrites manual edits.
import { readFile, writeFile } from 'node:fs/promises';
import { REGIONS } from './regions.mjs';
import { norm } from './lib/normalize.mjs';
import { parseFactbookBorders } from './lib/factbook-names.mjs';

if (!process.argv.includes('--force')) {
  console.error('Refusing to overwrite data/countries.json without --force');
  process.exit(1);
}
const ROOT = new URL('../', import.meta.url);
const src = async (n) => JSON.parse(await readFile(new URL(`data/sources/${n}.json`, ROOT)));
const [wd, md, fb, ne] = await Promise.all(['wikidata', 'mledoze', 'factbook', 'naturalearth'].map(src));

const SOVEREIGN_COUNTRIES = new Set(
  Object.keys(md).filter((k) => md[k].unMember && k !== 'VA').concat(['VA', 'PS', 'TW', 'XK']),
);

const NAME_OVERRIDES = {
  TR: 'Turkey', CG: 'Republic of the Congo', CD: 'DR Congo', MF: 'Saint Martin', VI: 'US Virgin Islands',
  SH: 'Saint Helena', SJ: 'Svalbard', AX: 'Åland Islands', MO: 'Macau', FM: 'Micronesia', US: 'United States',
};
// Extra accepted names that pub quizzes use and the sources may not list.
const EXTRA_ALIASES = {
  CZ: ['Czech Republic'], CI: ["Côte d'Ivoire", 'Cote dIvoire'], MM: ['Burma'], SZ: ['Swaziland'],
  TL: ['East Timor'], CV: ['Cabo Verde'], TR: ['Türkiye', 'Turkiye'], MK: ['Macedonia'], CD: ['Democratic Republic of the Congo', 'DRC', 'Congo-Kinshasa'],
  CG: ['Congo-Brazzaville'], US: ['USA', 'United States of America', 'America'], GB: ['UK', 'Great Britain', 'Britain'],
  AE: ['UAE'], VA: ['Holy See', 'Vatican'], NL: ['Holland'], KP: ['DPRK'], FM: ['Federated States of Micronesia'],
  VC: ['Saint Vincent'], GM: ['The Gambia'], BS: ['The Bahamas'], PS: ['State of Palestine'], TW: ['Republic of China'],
  CN: ["People's Republic of China"], LA: ['Lao'], BA: ['Bosnia'], TT: ['Trinidad'], AG: ['Antigua'], KN: ['Saint Kitts', 'St Kitts and Nevis'],
  ST: ['Sao Tome'], VI: ['United States Virgin Islands'], FK: ['Falklands', 'Malvinas'], BQ: ['Bonaire'], SH: ['St Helena'],
  SJ: ['Svalbard and Jan Mayen', 'Spitsbergen'], PN: ['Pitcairn'], CC: ['Cocos Islands', 'Keeling Islands'], RU: ['Russian Federation'],
};

// Territory status labels shown as "<name> – <label>".
const TERRITORIES = {
  GL: ['DK', 'autonomous territory of Denmark'], FO: ['DK', 'autonomous territory of Denmark'],
  AX: ['FI', 'autonomous region of Finland'], SJ: ['NO', 'territory of Norway'],
  JE: ['GB', 'British Crown dependency'], GG: ['GB', 'British Crown dependency'], IM: ['GB', 'British Crown dependency'],
  GI: ['GB', 'territory of the United Kingdom'], BM: ['GB', 'territory of the United Kingdom'], VG: ['GB', 'territory of the United Kingdom'],
  AI: ['GB', 'territory of the United Kingdom'], MS: ['GB', 'territory of the United Kingdom'], KY: ['GB', 'territory of the United Kingdom'],
  TC: ['GB', 'territory of the United Kingdom'], FK: ['GB', 'territory of the United Kingdom'], SH: ['GB', 'territory of the United Kingdom'],
  PN: ['GB', 'territory of the United Kingdom'],
  PM: ['FR', 'territory of France'], GP: ['FR', 'overseas region of France'], MQ: ['FR', 'overseas region of France'],
  GF: ['FR', 'overseas region of France'], RE: ['FR', 'overseas region of France'], YT: ['FR', 'overseas region of France'],
  BL: ['FR', 'territory of France'], MF: ['FR', 'territory of France'], NC: ['FR', 'territory of France'],
  PF: ['FR', 'territory of France'], WF: ['FR', 'territory of France'],
  AW: ['NL', 'part of the Kingdom of the Netherlands'], CW: ['NL', 'part of the Kingdom of the Netherlands'],
  SX: ['NL', 'part of the Kingdom of the Netherlands'], BQ: ['NL', 'special municipalities of the Netherlands'],
  PR: ['US', 'territory of the United States'], VI: ['US', 'territory of the United States'], GU: ['US', 'territory of the United States'],
  MP: ['US', 'territory of the United States'], AS: ['US', 'territory of the United States'],
  NF: ['AU', 'territory of Australia'], CX: ['AU', 'territory of Australia'], CC: ['AU', 'territory of Australia'],
  CK: ['NZ', 'in free association with New Zealand'], NU: ['NZ', 'in free association with New Zealand'], TK: ['NZ', 'territory of New Zealand'],
  HK: ['CN', 'special administrative region of China'], MO: ['CN', 'special administrative region of China'],
  EH: [null, 'disputed territory'],
};

// Names that fit more than one entity are never accepted as an answer.
const AMBIGUOUS = new Set(['congo', 'virgin islands', 'korea', 'guinea republic']);
const goodAlias = (a) => !AMBIGUOUS.has(norm(a)) && a.length >= 4 && /[a-z]/i.test(a) && !/^[A-Z.]{2,5}$/.test(a) && !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(a);

function namesFor(code) {
  const name = NAME_OVERRIDES[code] ?? (md[code].common === 'Congo' ? 'Republic of the Congo' : md[code].common);
  const extras = (EXTRA_ALIASES[code] ?? []).filter((a) => !AMBIGUOUS.has(norm(a)));
  const cands = [
    md[code].common, md[code].official, ...md[code].altSpellings,
    wd[code].label, ...wd[code].officialNames, // Wikidata altLabels are too informal to accept as answers
    ...fb[code].flatMap((e) => [e.shortName, e.longName]).filter((x) => x && x !== 'none'),
  ]
    .filter(Boolean)
    .map((s) => s.replace(/&([a-z])[a-z]+;/g, '$1').replace(/;?\s*note\s*-.*$/i, '').trim());
  const seen = new Set([norm(name)]);
  const aliases = [];
  for (const a of [...extras, ...cands]) {
    if ((!extras.includes(a) && !goodAlias(a)) || seen.has(norm(a))) continue;
    seen.add(norm(a));
    aliases.push(a);
  }
  return { name, aliases };
}

// Capitals: hand-curated for every case where the sources are not in simple agreement.
// accepted=false: shown as info, not accepted as a quiz answer. Proposals await the owner's decision.
const CAPITALS = {
  ZA: [['Pretoria', 'administrative capital'], ['Cape Town', 'legislative capital'], ['Bloemfontein', 'judicial capital']],
  BO: [['Sucre', 'constitutional capital'], ['La Paz', 'seat of government']],
  NL: [['Amsterdam', 'capital'], ['The Hague', 'seat of government', false]],
  LK: [['Sri Jayawardenepura Kotte', 'legislative capital', true, ['Sri Jayewardenepura Kotte', 'Kotte']], ['Colombo', 'executive and commercial capital']],
  BJ: [['Porto-Novo', 'capital'], ['Cotonou', 'seat of government', false]],
  CI: [['Yamoussoukro', 'capital'], ['Abidjan', 'economic capital and seat of most government offices', false]],
  MY: [['Kuala Lumpur', 'capital'], ['Putrajaya', 'administrative centre', false]],
  SZ: [['Mbabane', 'administrative capital'], ['Lobamba', 'royal and legislative capital']],
  BI: [['Gitega', 'political capital'], ['Bujumbura', 'economic capital (former capital)', false]],
  MM: [['Naypyidaw', 'capital', true, ['Nay Pyi Taw', 'Naypyitaw']], ['Yangon', 'former capital', false, ['Rangoon']]],
  ID: [['Jakarta', 'capital'], ['Nusantara', 'designated future capital', false]],
  GQ: [['Ciudad de la Paz', 'capital'], ['Malabo', 'former capital (still used in many atlases and quizzes)']],
  PS: [['East Jerusalem', 'proclaimed capital'], ['Ramallah', 'administrative centre']],
  IL: [['Jerusalem', 'capital (international recognition limited)'], ['Tel Aviv', 'location of most embassies', false]],
  YE: [['Sanaa', 'constitutional capital', true, ["Sana'a", 'Sana']], ['Aden', 'temporary seat of government', false]],
  CL: [['Santiago', 'capital'], ['Valparaíso', 'seat of the national legislature', false]],
  NR: [['Yaren', 'de facto capital (no official capital)', true, ['Yaren District']]],
  MS: [['Plymouth', 'official capital (abandoned after 1995 eruption)'], ['Brades', 'de facto seat of government']],
  KI: [['South Tarawa', 'capital', true, ['Tarawa']]],
  HK: [],
  MO: [],
  TK: [],
  BQ: [],
  EH: [['Laayoune', 'largest city (administered by Morocco)', false, ['El Aaiún', 'El Aaiun']]],
  SJ: [['Longyearbyen', 'administrative centre']],
  CX: [['Flying Fish Cove', 'capital', true, ['The Settlement']]],
  SM: [['City of San Marino', 'capital', true, ['San Marino']]],
  TC: [['Cockburn Town', 'capital', true, ['Grand Turk']]],
  MN: [['Ulaanbaatar', 'capital', true, ['Ulan Bator']]],
};

// Coordinates (lon, lat) for capitals that Wikidata does not list as capital of the entity.
const EXTRA_COORDS = { 'Valparaíso': [-71.6197, -33.0458], Longyearbyen: [15.6356, 78.2232], Laayoune: [-13.2028, 27.1536] };

function capitalsFor(code) {
  const wdCaps = wd[code].capitals.filter((c) => c.rank !== 'DeprecatedRank' && !c.ended);
  const coordOf = (name) => {
    const n = norm(name);
    const hit = wd[code].capitals.find((c) => norm(c.name) === n || c.altNames.some((a) => norm(a) === n));
    return hit?.coord ?? EXTRA_COORDS[name] ?? null;
  };
  const altOf = (name) => {
    const all = new Set();
    for (const c of md[code].capital) if (norm(c) !== norm(name) && sameCity(c, name)) all.add(c);
    for (const c of wdCaps) if (norm(c.name) !== norm(name) && sameCity(c.name, name)) all.add(c.name);
    return [...all];
  };
  if (CAPITALS[code]) {
    return CAPITALS[code].map(([name, role, accepted = true, aliases = []]) => ({
      name, role, accepted, aliases: withSaint(name, [...new Set([...aliases, ...altOf(name)])].filter((a) => norm(a) !== norm(name))), coord: coordOf(name),
    }));
  }
  let name = (wdCaps.find((c) => c.rank === 'PreferredRank') ?? wdCaps[0])?.name ?? md[code].capital[0];
  if (/^Q\d+$/.test(name)) name = md[code].capital[0]; // Wikidata item without English label
  const coord = coordOf(name) ?? (wdCaps.find((c) => c.rank === 'PreferredRank') ?? wdCaps[0])?.coord ?? null;
  return [{ name, role: 'capital', accepted: true, aliases: withSaint(name, altOf(name)), coord }];
}
// "St. George's" is also accepted as "Saint George's" (and vice versa).
function withSaint(name, aliases) {
  const out = [...aliases];
  const v = /^St\.? /.test(name) ? name.replace(/^St\.? /, 'Saint ') : /^Saint /.test(name) ? name.replace(/^Saint /, 'St. ') : null;
  if (v && !out.some((a) => norm(a) === norm(v))) out.push(v);
  return out;
}
// Spelling variants of the same city (diacritics/punctuation/"St." differences).
function sameCity(a, b) {
  const k = (s) => norm(s).replace(/\bst\b/g, 'saint').replace(/\s+/g, '');
  return k(a) === k(b);
}

// Borders: land neighbours that at least two of the three sources list.
const fbNames = {};
for (const [k, es] of Object.entries(fb)) for (const e of es) if (e.shortName && e.shortName !== 'none') fbNames[e.shortName] = k;
const BORDER_PROPOSALS = {
  // pairs where sources disagree — proposal pending the owner's decision (see data/review)
  'BW-ZM': true, 'CN-MO': true, 'IN-LK': false, 'CN-HK': true, 'BR-GF': true, 'GF-SR': true,
  'EH-MA': true, 'DZ-EH': true, 'EH-MR': true, 'MA-MR': false, 'CA-DK': false, 'CA-GL': true,
};
function bordersFor(code, all) {
  const out = new Set();
  for (const other of all) {
    if (other === code) continue;
    const key = [code, other].sort().join('-');
    if (key in BORDER_PROPOSALS) {
      if (BORDER_PROPOSALS[key]) out.add(other);
      continue;
    }
    const F = fb[code].flatMap((e) => parseFactbookBorders(e.borderCountries, fbNames)).includes(other)
      || fb[other].flatMap((e) => parseFactbookBorders(e.borderCountries, fbNames)).includes(code);
    const M = (md[code]?.borders ?? []).includes(other);
    const N = ne.entities[code].neighbours.includes(other);
    if (F + M + N >= 2) out.add(other);
  }
  return [...out].sort();
}

const all = REGIONS.flatMap((r) => r.members);
const regionOf = Object.fromEntries(REGIONS.flatMap((r) => r.members.map((m) => [m, r.id])));
const entities = all.map((code) => {
  const kind = SOVEREIGN_COUNTRIES.has(code) ? 'country' : 'territory';
  const { name, aliases } = namesFor(code);
  const e = {
    id: code,
    iso3: md[code].cca3,
    kind,
    name,
    aliases,
    region: regionOf[code],
    capitals: capitalsFor(code),
    borders: bordersFor(code, all),
    flag: `${code.toLowerCase()}.svg`,
    wikidata: wd[code].qid,
  };
  if (kind === 'territory') {
    const [sov, label] = TERRITORIES[code];
    if (sov) e.sovereign = sov;
    e.statusLabel = label;
  }
  e.facts = {};
  return e;
});
entities.sort((a, b) => a.name.localeCompare(b.name, 'en'));
await writeFile(new URL('data/countries.json', ROOT), JSON.stringify({ version: 1, entities }, null, 1) + '\n');
console.log('wrote', entities.length, 'entities;', entities.filter((e) => e.kind === 'country').length, 'countries');
