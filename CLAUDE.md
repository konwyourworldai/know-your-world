# Know Your World – notes for Claude

## Owner
- A beginner (no coding experience). Talk to them in **Dutch**, in simple words; tell them exactly what to click/type.
- **One action per message.** Keep messages short: no long lists, no several tasks at once. Ask for the next step only after they confirm the previous one.
- **Always end a message about an improvement with the app link** https://konwyourworldai.github.io/know-your-world/ (owner doesn't want to scroll up).
- The app itself is in **English**. They use an **Android phone (Oppo) with Chrome**.
- GitHub user: `konwyourworldai` (spelled "konw" on purpose/kept). Pages URL: https://konwyourworldai.github.io/know-your-world/
- Cloud environment "know-your-world" allows query.wikidata.org / www.wikidata.org (restcountries.com redirects to a blocked host; not needed).

## Decisions made with the owner
- Content: 197 countries + all inhabited territories (46). Territories labelled e.g. "Greenland – autonomous territory of Denmark".
- Territories are NOT counted as neighbouring *countries*; they are shown as "also borders territories".
- Answers: English only, plus alternative names (aliases) and small typos.
- Daily goal: ~10–15 min, max ~60 reviews/day (configurable later).
- **Learning method v3 (owner, 2026-12-05) — supersedes v2 below.** Owner rejected the labelled map + sheet (v2) and four expert alternatives (grow-the-map, fog clusters, puzzle, flashcards). Owner LIKES the classic click-map quiz style of lizardpoint.com (mechanics only, own design): colourful unlabelled map per continent/region; Study = tap a country to see name/capital (names on/off); quiz "Where is X?" over ALL countries in random order, 3 tries = 3/2/1 points, "No, that's Germany. 2 tries left", reveal after 3 misses; Skip (to the end), Show me, Names on/off (practice only); modes Study/Practice/Test/Strict (1 try); separate topics: Countries, Capitals (later flags, rivers, mountains). Study card shows flag + name + capital (owner: NO neighbour count — it adds nothing; borders come later as a pub-quiz question "Name the countries that border France"). Additions: 'Practise N missed' afterwards, gold mastery (right first try in 2 rounds). Map labels are placed without overlap (biggest first, capitals tried right/left/above/below; zoom in for more). Tiny countries get a ring; in a quiz a tap within 26px of a tiny target counts (WorldMap preferId). Code: src/screens/QuizScreen.tsx, src/learn/mapQuiz.ts, src/map/colors.ts.
- (Superseded) Learning method v2 (owner approved expert advice, 2026-12-05): map-first. Study map of a region/continent with country NAMES and CAPITAL dots on it; tap for info sheet. "Quiz me" on the same map: names hidden, "Tap <country>", sweeps of neighbouring countries through the whole scope, wrong → show correct + requeue. Countries turn gold on the map when mastered (correct first try in 2 separate sessions; later FSRS). Layers next: capitals (choice → typed, both directions), flags (look-alike families as distractors), borders: tap all neighbours AND (owner) **type/name all neighbours** from memory, daily 5-min mixed pub-quiz round, trap cards (Niger/Nigeria, Canberra…).
- (Superseded, LearnScreen removed) Learning flow (owner, earlier 2026-12-05): app starts on the world map → tap a continent → its regions are shown → learn a whole continent OR one region. Learning = one run through ALL its countries (map, flag, capital, borders), just Next/swipe, NO questions during learning, position saved (src/screens/LearnScreen.tsx). Quizzing comes later and separately, in pub-quiz style, over learned countries (progress.learned). No 5-country lessons.
- Region split approved (data/regions.json): Greece/Cyprus in Southern Europe, Turkey in Middle East, Afghanistan in South Asia, Egypt/Sudan in North Africa.
- Fact decisions (all 18 approved 2026-12-05, see data/review/decisions.json): e.g. only official capital accepted for multi-capital countries (Sucre, Kotte, Pretoria; Eswatini: both Mbabane and Lobamba); capital questions also for HK (City of Victoria), TK, BQ, EH; 'Congo'/'Virgin Islands' accepted for either (sharedAliases). Owner: disputed facts make good pub-quiz trivia → facts.trivia, shown as "Did you know?".
- Fact disputes: every difference with a source must be in `data/review/decisions.json`; never guess — ask the owner.

## Tech
- Vite + React + TypeScript; Vitest. Hash router (`src/lib/router.ts`) so GitHub Pages/offline work.
- Map: Natural Earth 10m map units → `scripts/build-map.mjs` → `public/data/world.topo.json` (d3-geo).
- Data pipeline: `scripts/fetch-sources.mjs` (snapshots) → `scripts/seed-countries.mjs` (generates data/countries.json; ALL curation incl. the owner's decisions lives in its tables, so edit the script and re-run with --force rather than hand-editing the JSON) → content check `scripts/lib/content-check.mjs` (tests/content.test.ts) → `scripts/content-report.mjs`.
- Node fetch needs `NODE_USE_ENV_PROXY=1` in the cloud container.
- Storage (phase 4): IndexedDB behind a storage interface so accounts/sync can be added later.
- Deploy: `.github/workflows/deploy.yml` → GitHub Pages on push to main.

## Phases
1. ✅ Setup, data, content check, decisions approved
2. ✅ Map + study: start map (src/screens/MapHome.tsx), Explore (src/map/WorldMap.tsx: dots + nearest-tap for small countries). Progress in IndexedDB via src/storage (KeyValueStore interface).
2b. Learning method v2, step by step (show each step to the owner before the next):
   ✅ v3 map quiz (#/learn/<region|continent>/<id>[/capitals]): countries + capitals, progress.mastery keys `<id>` and `<id>:capital`, FSRS cards `<id>:map` / `<id>:fromCapital`.
   Next (ask owner): flags quiz, borders (tap all + name all neighbours), typed answers, daily round + streak, rivers/mountains later.
3. Pub-quiz style quiz over learned countries (typed answers: src/lib/answer.ts ready; FSRS wrapper src/learn/srs.ts ready; src/learn/plan.ts = earlier question-plan idea, may be reused for quiz) + daily review + continent/region tests
4. Streak, XP, progress, backup/restore
5. PWA offline + install + sharing
