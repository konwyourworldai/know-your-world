# Know Your World – notes for Claude

## Owner
- A beginner (no coding experience). Talk to them in **Dutch**, in simple words; tell them exactly what to click/type.
- The app itself is in **English**. They use an **Android phone (Oppo) with Chrome**.
- GitHub user: `konwyourworldai` (spelled "konw" on purpose/kept). Pages URL: https://konwyourworldai.github.io/know-your-world/
- Cloud environment "know-your-world" allows query.wikidata.org / www.wikidata.org (restcountries.com redirects to a blocked host; not needed).

## Decisions made with the owner
- Content: 197 countries + all inhabited territories (46). Territories labelled e.g. "Greenland – autonomous territory of Denmark".
- Territories are NOT counted as neighbouring *countries*; they are shown as "also borders territories".
- Answers: English only, plus alternative names (aliases) and small typos.
- Daily goal: ~10–15 min = 2 new lessons/day, max ~60 reviews/day (configurable later). Lessons of ~5 countries.
- Region split approved (data/regions.json): Greece/Cyprus in Southern Europe, Turkey in Middle East, Afghanistan in South Asia, Egypt/Sudan in North Africa.
- Fact disputes: every difference with a source must be in `data/review/decisions.json`; never guess — ask the owner.

## Tech
- Vite + React + TypeScript; Vitest. Hash router (`src/lib/router.ts`) so GitHub Pages/offline work.
- Map: Natural Earth 10m map units → `scripts/build-map.mjs` → `public/data/world.topo.json` (d3-geo).
- Data pipeline: `scripts/fetch-sources.mjs` (snapshots) → `scripts/seed-countries.mjs` (ONE-TIME seed, needs --force; data/countries.json is now hand-maintained) → content check `scripts/lib/content-check.mjs` (tests/content.test.ts) → `scripts/content-report.mjs`.
- Node fetch needs `NODE_USE_ENV_PROXY=1` in the cloud container.
- Storage (phase 4): IndexedDB behind a storage interface so accounts/sync can be added later.
- Deploy: `.github/workflows/deploy.yml` → GitHub Pages on push to main.

## Phases
1. ✅/⏳ Setup, data, content check (waiting for owner's fact decisions)
2. Map + study (cards, explore)
3. Quiz + FSRS spaced repetition + region tests
4. Streak, XP, progress, backup/restore
5. PWA offline + install + sharing
