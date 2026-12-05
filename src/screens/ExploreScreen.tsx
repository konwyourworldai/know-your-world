import { useRef, useState } from 'react';
import { WorldMap, type WorldMapHandle } from '../map/WorldMap';
import { useWorld } from '../map/world';
import { getEntity, getRegion, flagUrl } from '../data';
import { CountryInfo } from '../components/CountryInfo';
import { href } from '../lib/router';

export function ExploreScreen() {
  const { world, error } = useWorld();
  const [selected, setSelected] = useState<string | null>(null);
  const mapRef = useRef<WorldMapHandle>(null);
  const e = selected ? getEntity(selected) : null;

  const pick = (id: string) => {
    setSelected(id);
    mapRef.current?.zoomTo(id);
  };

  return (
    <div className="explore">
      {error && <p className="screen">{error}</p>}
      {!world && !error && <p className="screen muted">Loading map…</p>}
      {world && <WorldMap world={world} selected={selected} related={e?.borders} onSelect={setSelected} handle={mapRef} />}
      {!e && world && <div className="hint">Tap a country · pinch to zoom</div>}
      <button type="button" className="map-reset" onClick={() => mapRef.current?.reset()} aria-label="Show whole world">
        ⤢
      </button>
      {e && (
        <section className="sheet" aria-label={e.name}>
          <div className="sheet-head">
            <img className="flag" src={flagUrl(e)} alt={`Flag of ${e.name}`} />
            <div className="grow">
              <h2>{e.name}</h2>
              <div className="muted small">{e.kind === 'territory' ? e.statusLabel : getRegion(e.region).name}</div>
            </div>
            <button type="button" className="close" onClick={() => setSelected(null)} aria-label="Close">×</button>
          </div>
          <CountryInfo entity={e} onPick={pick} />
          <a className="btn secondary" href={href('country', e.id)}>Open fact card</a>
        </section>
      )}
    </div>
  );
}
