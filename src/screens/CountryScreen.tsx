import { getEntity, getRegion, flagUrl, acceptedCapitals } from '../data';
import { useWorld } from '../map/world';
import { GlobeView } from '../map/GlobeView';
import { CountryInfo } from '../components/CountryInfo';
import { href } from '../lib/router';

export function CountryScreen({ id }: { id: string }) {
  const e = getEntity(id);
  const region = getRegion(e.region);
  const { world } = useWorld();
  const english = e.aliases.filter((a) => /^[\x20-\x7E’]+$/.test(a)).slice(0, 4);
  return (
    <div className="screen stack">
      <div className="topbar">
        <a className="back" href={href('region', region.id)} aria-label="Back">‹</a>
        <span className="chip">{region.name}</span>
      </div>
      <div className="globe-wrap small-globe">
        {world && <GlobeView world={world} focusId={e.id} related={e.borders} markers={acceptedCapitals(e).map((c) => c.coord)} label={`Map showing ${e.name}`} />}
      </div>
      <div className="sheet-head">
        <img className="flag" src={flagUrl(e)} alt={`Flag of ${e.name}`} />
        <div className="grow">
          <h1>{e.name}</h1>
          {e.kind === 'territory' && <div className="muted">{e.statusLabel}</div>}
        </div>
      </div>
      {english.length > 0 && <div className="muted small">Also accepted: {english.join(' · ')}</div>}
      <div className="card">
        <CountryInfo entity={e} onPick={(nid) => (window.location.hash = href('country', nid))} />
      </div>
    </div>
  );
}
