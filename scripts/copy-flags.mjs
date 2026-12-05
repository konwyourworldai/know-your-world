#!/usr/bin/env node
// Copies the SVG flags the app needs from flag-icons (MIT) into public/flags/.
import { mkdirSync, copyFileSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const { entities } = JSON.parse(readFileSync(new URL('data/countries.json', root), 'utf8'));
mkdirSync(new URL('public/flags/', root), { recursive: true });
for (const e of entities) {
  copyFileSync(new URL(`node_modules/flag-icons/flags/4x3/${e.flag}`, root), new URL(`public/flags/${e.flag}`, root));
}
console.log(`copied ${entities.length} flags`);
