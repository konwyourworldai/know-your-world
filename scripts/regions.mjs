// Region assignment (approved by the owner) lives in data/regions.json so the app and the
// scripts share one source. Member codes are ISO 3166-1 alpha-2 (XK = Kosovo).
import { readFileSync } from 'node:fs';

export const REGIONS = JSON.parse(readFileSync(new URL('../data/regions.json', import.meta.url), 'utf8')).regions;
