#!/usr/bin/env node
// Generates the curated master file data/countries.json from the source snapshots + curation tables.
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
// Owner decision 16B: these short names are accepted for whichever of the two is being asked.
const SHARED_ALIASES = { CG: ['Congo'], CD: ['Congo'], VG: ['Virgin Islands'], VI: ['Virgin Islands'] };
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
  // Owner decision 7B: only the official/constitutional capital is accepted; the others are shown as info.
  ZA: [['Pretoria', 'administrative capital'], ['Cape Town', 'legislative capital', false], ['Bloemfontein', 'judicial capital', false]],
  BO: [['Sucre', 'constitutional capital'], ['La Paz', 'seat of government', false]],
  NL: [['Amsterdam', 'capital'], ['The Hague', 'seat of government', false]],
  LK: [['Sri Jayawardenepura Kotte', 'legislative capital', true, ['Sri Jayewardenepura Kotte', 'Kotte']], ['Colombo', 'executive and commercial capital', false]],
  BJ: [['Porto-Novo', 'capital'], ['Cotonou', 'seat of government', false]],
  CI: [['Yamoussoukro', 'capital'], ['Abidjan', 'economic capital and seat of most government offices', false]],
  MY: [['Kuala Lumpur', 'capital'], ['Putrajaya', 'administrative centre', false]],
  SZ: [['Mbabane', 'administrative capital'], ['Lobamba', 'royal and legislative capital']], // owner: accept both
  BI: [['Gitega', 'political capital'], ['Bujumbura', 'economic capital (former capital)', false]],
  MM: [['Naypyidaw', 'capital', true, ['Nay Pyi Taw', 'Naypyitaw']], ['Yangon', 'former capital', false, ['Rangoon']]],
  ID: [['Jakarta', 'capital'], ['Nusantara', 'designated future capital', false]],
  GQ: [['Ciudad de la Paz', 'capital'], ['Malabo', 'former capital (still used in many atlases)', false]],
  PS: [['East Jerusalem', 'proclaimed capital'], ['Ramallah', 'administrative centre']],
  IL: [['Jerusalem', 'capital (international recognition limited)'], ['Tel Aviv', 'location of most embassies', false]],
  YE: [['Sanaa', 'constitutional capital', true, ["Sana'a", 'Sana']], ['Aden', 'temporary seat of government', false]],
  CL: [['Santiago', 'capital'], ['Valparaíso', 'seat of the national legislature', false]],
  NR: [['Yaren', 'de facto capital (no official capital)', true, ['Yaren District']]],
  MS: [['Plymouth', 'official capital (abandoned after 1995 eruption)'], ['Brades', 'de facto seat of government']],
  KI: [['South Tarawa', 'capital', true, ['Tarawa']]],
  // Owner decision 15B: ask capital questions with the city mledoze/countries names.
  HK: [['City of Victoria', 'historic capital (no official capital today)', true, ['Victoria', 'Victoria City']]],
  MO: [],
  TK: [['Fakaofo', 'seat of government (rotates yearly between the three atolls)']],
  BQ: [['Kralendijk', 'main town of Bonaire'], ['The Bottom', 'main town of Saba'], ['Oranjestad', 'main town of Sint Eustatius']],
  EH: [['Laayoune', 'largest city (administered by Morocco)', true, ['El Aaiún', 'El Aaiun']]],
  SJ: [['Longyearbyen', 'administrative centre']],
  CX: [['Flying Fish Cove', 'capital', true, ['The Settlement']]],
  SM: [['City of San Marino', 'capital', true, ['San Marino']]],
  TC: [['Cockburn Town', 'capital', true, ['Grand Turk']]],
  MN: [['Ulaanbaatar', 'capital', true, ['Ulan Bator']]],
};

// Coordinates (lon, lat) for capitals that Wikidata does not list as capital of the entity.
const EXTRA_COORDS = {
  'Valparaíso': [-71.6197, -33.0458], Longyearbyen: [15.6356, 78.2232], Laayoune: [-13.2028, 27.1536],
  'City of Victoria': [114.1588, 22.2819], Fakaofo: [-171.2187, -9.3803], Kralendijk: [-68.2655, 12.1443],
  'The Bottom': [-63.2464, 17.626], Oranjestad: [-62.987, 17.481],
};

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

// "Did you know?" facts: disputed or surprising points (owner: doubt makes good pub-quiz questions).
const TRIVIA = {
  EH: ['Morocco controls most of Western Sahara, but the UN does not recognise this; it is listed as a non-self-governing territory.', 'The Sahrawi Arab Democratic Republic claims the area and names Tifariti as its temporary capital.'],
  MA: ['Morocco borders Spain on land: via the Spanish cities Ceuta and Melilla on the African coast.'],
  ES: ['Spain borders Morocco on land via Ceuta and Melilla, and the British territory Gibraltar.'],
  CA: ['Since 2022 Canada shares a short land border with Greenland (Denmark) on tiny Hans Island, after the "Whisky War" ended.'],
  GL: ['Since 2022 Greenland shares a land border with Canada on Hans Island – about 1.3 km long.'],
  DK: ['Through Greenland, the Kingdom of Denmark has shared a land border with Canada on Hans Island since 2022.'],
  BW: ['Botswana and Zambia touch for only about 150 metres at Kazungula – one of the shortest borders in the world, now crossed by a bridge.'],
  ZM: ['Zambia and Botswana touch for only about 150 metres at Kazungula, where four countries almost meet.'],
  CU: ['The US naval base at Guantánamo Bay is on Cuban land leased to the United States since 1903.'],
  FR: ['Through French Guiana in South America, France also has land borders with Brazil and Suriname – its longest border is with Brazil.'],
  BR: ['Most pub quizzes say Brazil has 10 neighbours: 9 countries plus France, via French Guiana.'],
  ZA: ['South Africa has three capitals: Pretoria (government), Cape Town (parliament) and Bloemfontein (courts).'],
  BO: ['Sucre is the constitutional capital of Bolivia, but the government sits in La Paz – the highest seat of government in the world.'],
  LK: ['Sri Jayawardenepura Kotte is the official capital, but Colombo is the largest city and where most government work happens.'],
  SZ: ['Eswatini has two capitals: Lobamba (royal and legislative) and Mbabane (administrative). Many quizzes say Mbabane.'],
  NL: ['Amsterdam is the capital, but the government, parliament and king work in The Hague.'],
  BJ: ['Porto-Novo is the capital of Benin, but the government sits in Cotonou.'],
  CI: ['Yamoussoukro has been the capital since 1983, but Abidjan is still the economic centre.'],
  MY: ['Kuala Lumpur is the capital, but most of the government moved to Putrajaya.'],
  BI: ['Burundi moved its capital from Bujumbura to Gitega in 2019.'],
  ID: ['Indonesia is building a new capital, Nusantara, on Borneo; Jakarta stays the capital until the move is made official.'],
  GQ: ['Equatorial Guinea moved its capital from Malabo, on the island of Bioko, to the new city of Ciudad de la Paz on the mainland.'],
  MM: ['Myanmar moved its capital from Yangon (Rangoon) to the purpose-built Naypyidaw in 2005–2006.'],
  KZ: ['Kazakhstan\'s capital Astana was called Nur-Sultan from 2019 to 2022, and Akmola and Tselinograd before that.'],
  YE: ['Sanaa is the constitutional capital of Yemen; the internationally recognised government works from Aden.'],
  PS: ['Palestine proclaims East Jerusalem as its capital; its government is based in Ramallah.'],
  IL: ['Israel names Jerusalem as its capital; most countries keep their embassy in Tel Aviv.'],
  MS: ['Plymouth is still officially the capital of Montserrat, but it was buried by a volcano in 1995 – a ghost town capital.'],
  NR: ['Nauru has no official capital; government offices are in Yaren.'],
  TK: ['Tokelau has no permanent capital: the seat of government rotates every year between its three atolls.'],
  HK: ['Hong Kong has no official capital; Victoria City was the capital of British Hong Kong.'],
  BQ: ['The Caribbean Netherlands are three islands – Bonaire, Sint Eustatius and Saba – each with its own main town.'],
  CY: ['Cyprus has no land neighbours, but the UK keeps two military bases on the island: Akrotiri and Dhekelia.', 'Northern Cyprus is recognised only by Turkey.'],
  SO: ['Somaliland in the north of Somalia declared independence in 1991 but is not recognised by any UN member.'],
  SX: ['Sint Maarten (Netherlands) and Saint Martin (France) share one island – the smallest island divided between two nations.'],
  MF: ['Saint Martin (France) and Sint Maarten (Netherlands) share one island.'],
  CN: ['China and Russia both have 14 neighbouring countries – the most in the world.'],
  RU: ['Russia and China both have 14 neighbouring countries; Russia\'s exclave Kaliningrad gives it borders with Poland and Lithuania.'],
  LS: ['Lesotho is completely surrounded by South Africa, like Vatican City and San Marino are by Italy.'],
  VA: ['Vatican City is the smallest country in the world, completely surrounded by Rome, Italy.'],
  SM: ['San Marino is completely surrounded by Italy.'],
};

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
  if (SHARED_ALIASES[code]) e.sharedAliases = SHARED_ALIASES[code];
  e.facts = TRIVIA[code] ? { trivia: TRIVIA[code] } : {};
  return e;
});
entities.sort((a, b) => a.name.localeCompare(b.name, 'en'));
await writeFile(new URL('data/countries.json', ROOT), JSON.stringify({ version: 1, entities }, null, 1) + '\n');
console.log('wrote', entities.length, 'entities;', entities.filter((e) => e.kind === 'country').length, 'countries');
