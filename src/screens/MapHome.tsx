// Start screen: the world map. Tap a continent → it zooms in and shows its regions;
// tap a region → start studying its countries and capitals.
import { useEffect, useMemo, useRef, useState } from 'react';
import { WorldMap, type WorldMapHandle } from '../map/WorldMap';
import { useWorld } from '../map/world';
import { REGIONS, regionEntities } from '../data';
import { href } from '../lib/router';
import { useProgress } from '../storage/ProgressContext';
import { scopeEntityIds, scopeKey, type Scope } from '../learn/scope';

const CONTINENTS = ['Europe', 'Asia', 'Africa', 'Americas', 'Oceania'] as const;
type Continent = (typeof CONTINENTS)[number];

/** Lon/lat box [west, south, east, north] each continent zooms to. */
const BOXES: Record<Continent, [number, number, number, number]> = {
  Europe: [-25, 34, 45, 71],
  Asia: [25, -11, 150, 56],
  Africa: [-20, -36, 55, 38],
  Americas: [-170, -56, -30, 80],
  Oceania: [110, -48, 180, 12],
};
const CONTINENT_FILL: Record<Continent, string> = {
  Europe: '#4b6a52', Asia: '#3a5442', Africa: '#557459', Americas: '#405c47', Oceania: '#5e7d62',
};
const REGION_FILLS = ['#4f6c55', '#3a5441', '#5f7f63', '#445f4a', '#6a8a6d'];

const regionOf = new Map(REGIONS.flatMap((r) => r.members.map((m) => [m, r])));

export function MapHome({ continent }: { continent?: string }) {
  const { world, error } = useWorld();
  const mapRef = useRef<WorldMapHandle>(null);
  const cont = CONTINENTS.find((c) => c === continent) ?? null;
  const [regionId, setRegionId] = useState<string | null>(null);
  const regions = useMemo(() => (cont ? REGIONS.filter((r) => r.continent === cont) : []), [cont]);
  const region = regions.find((r) => r.id === regionId) ?? null;
  const { progress } = useProgress();

  // Zoom whenever the continent changes (also via the browser's back button).
  useEffect(() => {
    setRegionId(null);
    if (!world) return;
    const t = setTimeout(() => (cont ? mapRef.current?.zoomToBox(BOXES[cont], window.innerHeight * 0.4) : mapRef.current?.reset()), 50);
    return () => clearTimeout(t);
  }, [cont, world]);

  const fillOf = useMemo(() => {
    if (!cont) return (id: string) => CONTINENT_FILL[regionOf.get(id)?.continent as Continent];
    const shade = new Map(regions.map((r, i) => [r.id, REGION_FILLS[i % REGION_FILLS.length]]));
    return (id: string) => {
      const r = regionOf.get(id);
      return r && r.continent === cont ? shade.get(r.id) : '#2c3c31';
    };
  }, [cont, regions]);

  const highlight = useMemo(() => new Set(region ? region.members : []), [region]);

  const onSelect = (id: string | null) => {
    if (!id) return;
    const r = regionOf.get(id);
    if (!r) return;
    if (r.continent !== cont) window.location.hash = href('continent', r.continent);
    else setRegionId(r.id);
  };

  return (
    <div className="explore">
      {error && <p className="screen">{error}</p>}
      {!world && !error && <p className="screen muted">Loading map…</p>}
      {world && <WorldMap world={world} selected={null} onSelect={onSelect} handle={mapRef} highlight={highlight} fillOf={fillOf} showDots={false} />}

      {cont && (
        <a className="map-back" href={href()} aria-label="Back to the world">‹ World</a>
      )}

      <section className="sheet compact" aria-live="polite">
        {!cont && (
          <>
            <h2>Choose a continent</h2>
            <p className="muted small">Tap it on the map, or here:</p>
            <div className="pill-list">
              {CONTINENTS.map((c) => (
                <a key={c} className="pill big" href={href('continent', c)}>{c}</a>
              ))}
            </div>
          </>
        )}
        {cont && !region && (
          <>
            <h2>{cont}</h2>
            <LearnButton scope={{ kind: 'continent', id: cont }} progress={progress} label={`Learn all of ${cont}`} />
            <p className="muted small">Or learn one region – tap it on the map, or here:</p>
            <div className="pill-list">
              {regions.map((r) => (
                <button key={r.id} type="button" className="pill big" onClick={() => setRegionId(r.id)}>{r.name}</button>
              ))}
            </div>
          </>
        )}
        {region && (
          <>
            <div className="sheet-head">
              <div className="grow">
                <span className="chip">{cont}</span>
                <h2 style={{ marginTop: 6 }}>{region.name}</h2>
                <div className="muted small">{summary(region.id)}</div>
              </div>
              <button type="button" className="close" onClick={() => setRegionId(null)} aria-label="Close">×</button>
            </div>
            <LearnButton scope={{ kind: 'region', id: region.id }} progress={progress} label="Learn this region" />
            <a className="btn secondary" href={href('region', region.id)}>Country list</a>
          </>
        )}
      </section>
    </div>
  );
}

function summary(regionId: string) {
  const ents = regionEntities(regionId);
  const c = ents.filter((e) => e.kind === 'country').length;
  const t = ents.length - c;
  return `${c} ${c === 1 ? 'country' : 'countries'}${t ? ` · ${t} ${t === 1 ? 'territory' : 'territories'}` : ''}`;
}

/** Learn button showing how far you got: "Learn all of Europe" / "Continue · 12 of 53". */
function LearnButton({ scope, progress, label }: { scope: Scope; progress: ReturnType<typeof useProgress>['progress']; label: string }) {
  const ids = scopeEntityIds(scope);
  const rec = progress.lessons[scopeKey(scope)];
  const learned = ids.filter((id) => progress.learned[id]).length;
  const resuming = rec && !rec.completedAt && rec.pos > 0;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <a className="btn" href={href('learn', scope.kind, scope.id)}>
        {resuming ? `Continue · ${rec.pos + 1} of ${ids.length}` : rec?.completedAt ? 'Learn again' : label}
      </a>
      <div className="muted small">{learned} of {ids.length} learned{rec?.completedAt ? ' · completed ✓' : ''}</div>
    </div>
  );
}
