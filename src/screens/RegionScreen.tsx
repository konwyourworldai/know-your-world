import { getRegion, regionEntities, flagUrl } from '../data';
import { href } from '../lib/router';

export function RegionScreen({ id }: { id: string }) {
  const region = getRegion(id);
  const ents = regionEntities(id).sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'country' ? -1 : 1));
  return (
    <div className="screen stack">
      <div className="topbar">
        <a className="back" href={href('continent', region.continent)} aria-label="Back">‹</a>
        <span className="chip">{region.continent} · {region.name}</span>
      </div>
      <h1>{region.name}</h1>
      <a className="btn" href={href('learn', 'region', id)}>Learn this region</a>
      {ents.map((e) => (
        <a key={e.id} className="row" href={href('country', e.id)}>
          <img className="flag" src={flagUrl(e)} alt="" loading="lazy" />
          <div className="grow">
            <div className="title">{e.name}</div>
            <div className="muted small">
              {e.kind === 'territory' ? e.statusLabel : e.capitals.filter((c) => c.accepted).map((c) => c.name).join(' / ')}
            </div>
          </div>
          <span className="chev" aria-hidden>›</span>
        </a>
      ))}
    </div>
  );
}
