# Know Your World

A mobile-first quiz app (PWA) to learn every country of the world for pub quizzes: capitals, flags,
location on the map and land borders. 197 countries (193 UN members + Vatican City, Palestine, Taiwan,
Kosovo) and 46 inhabited territories, grouped in 21 regions.

Live: https://konwyourworldai.github.io/know-your-world/

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start the app locally |
| `npm test` | Run all tests, including the content check |
| `npm run check:report` | Write `data/review/REVIEW.md` (fact-check overview, in Dutch) |
| `npm run build` | Build the app into `dist/` |
| `npm run data:fetch` | Re-download the fact sources into `data/sources/` (needs network) |
| `npm run data:map` | Rebuild the world map from Natural Earth |

## Data

- `data/countries.json` – the curated master list (names, aliases, capitals, borders, flags, regions).
- `data/regions.json` – region split.
- `data/sources/` – snapshots of Wikidata, CIA World Factbook, mledoze/countries and Natural Earth.
- `data/review/decisions.json` – the owner's decision for every difference between master and sources.

## Credits and licences

- Map shapes: [Natural Earth](https://www.naturalearthdata.com) (public domain)
- Facts: [Wikidata](https://www.wikidata.org) (CC0), [CIA World Factbook](https://www.cia.gov/the-world-factbook/) via factbook.json (public domain), [mledoze/countries](https://github.com/mledoze/countries) (ODbL 1.0)
- Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT)
- Fonts: Oswald and Inter (SIL Open Font License)
