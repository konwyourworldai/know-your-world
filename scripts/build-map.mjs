#!/usr/bin/env node
// Builds the app's world map from Natural Earth 1:10m "map units" and derives a list of
// land neighbours from the geometry (an independent third source for borders).
// Output:
//   public/data/world.topo.json      simplified shapes for the app (one feature per entity)
//   data/sources/naturalearth.json   geometric land neighbours + centroids + areas
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import mapshaper from 'mapshaper';
import { neighbors, feature } from 'topojson-client';
import { geoArea, geoCentroid } from 'd3-geo';
import { REGIONS } from './regions.mjs';

const ROOT = new URL('../', import.meta.url);
const CODES = new Set(REGIONS.flatMap((r) => r.members));

// Natural Earth units without (the right) ISO code. Unlisted units with a code we
// do not use (Antarctica, uninhabited islands) are dropped.
const UNIT_OVERRIDES = {
  KOS: 'XK', // Kosovo
  CNM: 'CY', // UN buffer zone in Cyprus — drawn as part of Cyprus
  CYN: 'CY', // Northern Cyprus — drawn as part of Cyprus (see disputes list)
  ESB: 'CY', // Dhekelia (UK sovereign base area) — drawn with Cyprus
  WSB: 'CY', // Akrotiri (UK sovereign base area) — drawn with Cyprus
  KNX: 'KR', // Korean DMZ (south half)
  KNZ: 'KP', // Korean DMZ (north half)
  SOL: 'SO', // Somaliland — drawn as part of Somalia (see disputes list)
  SYU: 'SY', // UNDOF zone (Golan) — drawn as part of Syria
  USG: 'CU', // Guantanamo Bay — Cuban territory leased to the US
  BRI: 'BR', // Brazilian Island
  NJM: 'SJ', // Jan Mayen — grouped with Svalbard (ISO SJ)
};
const DROP_UNITS = new Set([
  'CLP', 'BJN', 'SER', 'PFA', 'PGA', 'SCR', // uninhabited islets/reefs
  'BRT', 'KAS', 'SPI', // Bir Tawil, Siachen, Southern Patagonian Ice Field: no single owner
  'FQI', 'HQI', 'DQI', 'JQI', 'KQI', 'MQI', 'BQI', 'LQI', 'WQI', // US minor outlying islands
]);

function entityFor(p) {
  if (DROP_UNITS.has(p.GU_A3)) return null;
  if (UNIT_OVERRIDES[p.GU_A3]) return UNIT_OVERRIDES[p.GU_A3];
  const code = p.ISO_A2_EH;
  return CODES.has(code) ? code : null;
}

async function run(cmd, input) {
  return mapshaper.applyCommands(cmd, input);
}

async function main() {
  const raw = JSON.parse(await readFile(new URL('data/raw/ne_10m_admin_0_map_units.geojson', ROOT)));
  const unused = new Set();
  raw.features = raw.features.filter((f) => {
    const id = entityFor(f.properties);
    if (!id) unused.add(`${f.properties.GU_A3} ${f.properties.NAME}`);
    f.properties = { id };
    return !!id;
  });
  const present = new Set(raw.features.map((f) => f.properties.id));
  const noShape = [...CODES].filter((c) => !present.has(c));

  // Full-detail dissolved topology → neighbours by shared boundary arcs.
  const full = await run('-i in.json snap -dissolve id -o out.json format=topojson', { 'in.json': raw });
  const topo = JSON.parse(full['out.json']);
  const obj = Object.values(topo.objects)[0];
  const ids = obj.geometries.map((g) => g.properties.id);
  const nb = neighbors(obj.geometries);
  const fc = feature(topo, obj);
  const geo = {};
  fc.features.forEach((f, i) => {
    geo[ids[i]] = {
      neighbours: [...new Set(nb[i].map((j) => ids[j]))].sort(),
      centroid: geoCentroid(f).map((v) => Math.round(v * 1000) / 1000),
      // area in km² (spherical approximation) — used for the "small country" tap targets
      areaKm2: Math.round(geoArea(f) * 6371 * 6371),
    };
  });
  await writeFile(
    new URL('data/sources/naturalearth.json', ROOT),
    JSON.stringify({ version: 'Natural Earth 10m admin_0_map_units', dropped: [...unused].sort(), entities: geo }, null, 1) + '\n',
  );

  // Simplified map for the app.
  const small = await run(
    '-i in.json snap -dissolve id -simplify 6% weighted keep-shapes -o out.json format=topojson quantization=100000',
    { 'in.json': raw },
  );
  await mkdir(new URL('public/data/', ROOT), { recursive: true });
  await writeFile(new URL('public/data/world.topo.json', ROOT), small['out.json']);
  console.log('entities with shape:', present.size, 'without:', noShape.join(',') || '-');
  console.log('app map bytes:', small['out.json'].length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
