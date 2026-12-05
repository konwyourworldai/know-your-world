#!/usr/bin/env node
// Downloads the raw fact sources once and stores slim snapshots in data/sources/.
// The app and the content check only ever read these snapshots, so builds and tests
// work offline and are reproducible. Re-run with `npm run data:fetch` to refresh.
import { mkdir, writeFile, access } from 'node:fs/promises';
import { REGIONS } from './regions.mjs';

const OUT = new URL('../data/sources/', import.meta.url);
const RAW = new URL('../data/raw/', import.meta.url);
const UA = 'KnowYourWorld-databuild/0.1 (educational quiz app; open source)';
const CODES = REGIONS.flatMap((r) => r.members);

// Wikidata puts some ISO codes on a different item than the one we want.
const QID_OVERRIDES = { NL: 'Q55', DK: 'Q35', CY: 'Q229', BQ: 'Q27561', SJ: 'Q842829', PS: 'Q219060' };
// CIA World Factbook uses FIPS 10-4 codes; these are missing or split in Wikidata.
const FIPS_OVERRIDES = { NL: ['nl'], DK: ['da'], SJ: ['sv', 'jn'], PS: ['we', 'gz'], BQ: [], CY: ['cy'] };
const FACTBOOK_REGIONS = [
  'africa', 'australia-oceania', 'central-america-n-caribbean', 'central-asia', 'east-n-southeast-asia',
  'europe', 'middle-east', 'north-america', 'south-america', 'south-asia', 'antarctica',
];

async function getJson(url, init = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers ?? {}) } });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if (attempt >= 4) throw new Error(`${res.status} for ${url}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

async function sparql(query) {
  const body = new URLSearchParams({ query });
  const json = await getJson('https://query.wikidata.org/sparql', {
    method: 'POST',
    body,
    headers: { Accept: 'application/sparql-results+json' },
  });
  return json.results.bindings;
}

const qid = (uri) => uri.split('/').pop();

async function fetchWikidata() {
  const idRows = await sparql(`SELECT ?item ?iso ?fips WHERE {
    ?item p:P297 ?st . ?st ps:P297 ?iso . FILTER NOT EXISTS { ?st wikibase:rank wikibase:DeprecatedRank }
    FILTER NOT EXISTS { ?item wdt:P576 ?x } OPTIONAL { ?item wdt:P901 ?fips } }`);
  const items = {};
  for (const r of idRows) {
    const code = r.iso.value;
    if (!CODES.includes(code)) continue;
    items[code] ??= { qid: qid(r.item.value), fips: r.fips?.value };
  }
  items.XK ??= { qid: 'Q1246', fips: 'KV' };
  for (const [code, q] of Object.entries(QID_OVERRIDES)) items[code] = { qid: q, fips: items[code]?.fips };
  const missing = CODES.filter((c) => !items[c]);
  if (missing.length) throw new Error('No Wikidata item for ' + missing.join(','));

  const values = Object.values(items).map((i) => 'wd:' + i.qid).join(' ');
  const rows = await sparql(`SELECT ?item ?itemLabel ?alt ?official ?cap ?capLabel ?capAlt ?rank ?end ?roleLabel ?coord ?border WHERE {
    VALUES ?item { ${values} }
    { ?item skos:altLabel ?alt FILTER(lang(?alt)='en') }
    UNION { ?item wdt:P1448 ?official FILTER(lang(?official)='en') }
    UNION { ?item wdt:P47 ?border }
    UNION { ?item p:P36 ?cs . ?cs ps:P36 ?cap . ?cs wikibase:rank ?rank .
      OPTIONAL { ?cs pq:P582 ?end } OPTIONAL { ?cs pq:P3831 ?role }
      OPTIONAL { ?cap wdt:P625 ?coord }
      OPTIONAL { ?cap skos:altLabel ?capAlt FILTER(lang(?capAlt)='en') } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }`);
  const byQid = Object.fromEntries(Object.entries(items).map(([code, i]) => [i.qid, code]));
  const out = {};
  for (const [code, i] of Object.entries(items)) {
    out[code] = { qid: i.qid, fips: i.fips ?? null, label: null, altLabels: [], officialNames: [], capitals: {}, sharesBorderWith: [] };
  }
  for (const r of rows) {
    const e = out[byQid[qid(r.item.value)]];
    e.label = r.itemLabel.value;
    if (r.alt) e.altLabels.push(r.alt.value);
    if (r.official) e.officialNames.push(r.official.value);
    if (r.border) e.sharesBorderWith.push(qid(r.border.value));
    if (r.cap) {
      const key = qid(r.cap.value);
      const c = (e.capitals[key] ??= { qid: key, name: r.capLabel.value, rank: r.rank.value.split('#')[1], ended: !!r.end, roles: [], altNames: [], coord: null });
      if (r.end) c.ended = true;
      if (r.roleLabel && !c.roles.includes(r.roleLabel.value)) c.roles.push(r.roleLabel.value);
      if (r.capAlt && !c.altNames.includes(r.capAlt.value)) c.altNames.push(r.capAlt.value);
      if (r.coord && !c.coord) {
        const m = r.coord.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
        if (m) c.coord = [Number(m[1]), Number(m[2])];
      }
    }
  }
  // Map border QIDs back to our codes where possible (Wikidata P47 also lists maritime borders).
  for (const e of Object.values(out)) {
    e.altLabels = [...new Set(e.altLabels)].sort();
    e.officialNames = [...new Set(e.officialNames)].sort();
    e.sharesBorderWith = [...new Set(e.sharesBorderWith.map((q) => byQid[q]).filter(Boolean))].sort();
    e.capitals = Object.values(e.capitals).sort((a, b) => a.name.localeCompare(b.name));
  }
  return out;
}

async function fetchFactbook(wikidata) {
  const out = {};
  for (const code of CODES) {
    const fipsList = FIPS_OVERRIDES[code] ?? (wikidata[code].fips ? [wikidata[code].fips.toLowerCase()] : []);
    const entries = [];
    for (const fips of fipsList) {
      let found = null;
      for (const region of FACTBOOK_REGIONS) {
        found = await getJson(`https://raw.githubusercontent.com/factbook/factbook.json/master/${region}/${fips}.json`);
        if (found) break;
      }
      if (!found) continue;
      const t = (path) => path.reduce((o, k) => o?.[k], found)?.text ?? null;
      entries.push({
        fips,
        shortName: t(['Government', 'Country name', 'conventional short form']),
        longName: t(['Government', 'Country name', 'conventional long form']),
        localShortName: t(['Government', 'Country name', 'local short form']),
        abbreviation: t(['Government', 'Country name', 'abbreviation']),
        former: t(['Government', 'Country name', 'former']),
        capital: t(['Government', 'Capital', 'name']),
        dependencyStatus: t(['Government', 'Dependency status']),
        landBoundariesTotal: t(['Geography', 'Land boundaries', 'total']),
        borderCountries: t(['Geography', 'Land boundaries', 'border countries']),
      });
    }
    out[code] = entries;
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  return out;
}

async function fetchMledoze() {
  const raw = await getJson('https://raw.githubusercontent.com/mledoze/countries/master/countries.json');
  const byCca3 = Object.fromEntries(raw.map((c) => [c.cca3, c.cca2]));
  const out = {};
  for (const c of raw) {
    if (!CODES.includes(c.cca2)) continue;
    out[c.cca2] = {
      cca3: c.cca3,
      common: c.name.common,
      official: c.name.official,
      altSpellings: c.altSpellings,
      capital: c.capital ?? [],
      borders: (c.borders ?? []).map((b) => byCca3[b] ?? b),
      latlng: c.latlng,
      independent: c.independent,
      unMember: c.unMember,
    };
  }
  return out;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const fetchedAt = new Date().toISOString().slice(0, 10);
  const save = (name, data) => writeFile(new URL(name + '.json', OUT), JSON.stringify(data, null, 1) + '\n');

  console.log('Wikidata…');
  const wikidata = await fetchWikidata();
  await save('wikidata', wikidata);
  console.log('mledoze/countries…');
  await save('mledoze', await fetchMledoze());
  console.log('CIA World Factbook…');
  await save('factbook', await fetchFactbook(wikidata));
  await save('meta', {
    fetchedAt,
    sources: {
      wikidata: { url: 'https://www.wikidata.org', licence: 'CC0 1.0' },
      factbook: { url: 'https://github.com/factbook/factbook.json (CIA World Factbook)', licence: 'Public domain' },
      mledoze: { url: 'https://github.com/mledoze/countries', licence: 'ODbL 1.0' },
      naturalEarth: { url: 'https://www.naturalearthdata.com', licence: 'Public domain' },
    },
  });
  try {
    await access(new URL('ne_10m_admin_0_map_units.geojson', RAW));
  } catch {
    console.log('Natural Earth map units…');
    await mkdir(RAW, { recursive: true });
    const res = await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_map_units.geojson');
    await writeFile(new URL('ne_10m_admin_0_map_units.geojson', RAW), Buffer.from(await res.arrayBuffer()));
  }
  console.log('Done.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
