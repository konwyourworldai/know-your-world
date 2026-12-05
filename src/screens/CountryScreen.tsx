import { getEntity, getRegion, flagUrl, neighbourCountries, neighbourTerritories, acceptedCapitals } from '../data';
import { href } from '../lib/router';

export function CountryScreen({ id }: { id: string }) {
  const e = getEntity(id);
  const region = getRegion(e.region);
  const nc = neighbourCountries(e);
  const nt = neighbourTerritories(e);
  const caps = acceptedCapitals(e);
  const otherCaps = e.capitals.filter((c) => !c.accepted);
  return (
    <div className="screen stack">
      <div className="topbar">
        <a className="back" href={href('region', region.id)} aria-label="Back">‹</a>
        <span className="chip">{region.name}</span>
      </div>
      <img className="flag big" src={flagUrl(e)} alt={`Flag of ${e.name}`} />
      <div>
        <h1>{e.name}</h1>
        {e.kind === 'territory' && <div className="muted">{e.statusLabel}</div>}
        {e.aliases.length > 0 && <div className="muted small">Also: {e.aliases.filter((a) => /^[\x20-\x7E’]+$/.test(a)).slice(0, 4).join(' · ')}</div>}
      </div>
      <div className="card stack">
        <div>
          <div className="label">{caps.length > 1 ? 'Capitals' : 'Capital'}</div>
          {caps.length === 0 && <div className="muted">No capital</div>}
          {caps.map((c) => (
            <div key={c.name} className="title">
              {c.name} {caps.length > 1 && <span className="muted small">({c.role})</span>}
            </div>
          ))}
          {otherCaps.map((c) => (
            <div key={c.name} className="muted small">
              {c.role}: {c.name}
            </div>
          ))}
        </div>
        <div>
          <div className="label">
            Land borders · {nc.length} {nc.length === 1 ? 'country' : 'countries'}
          </div>
          {nc.length === 0 && nt.length === 0 && <div className="muted">None – no land neighbours</div>}
          <div className="pill-list">
            {nc.map((b) => (
              <a key={b.id} className="pill" href={href('country', b.id)}>{b.name}</a>
            ))}
          </div>
          {nt.length > 0 && (
            <>
              <div className="label" style={{ marginTop: 10 }}>Also borders territories</div>
              <div className="pill-list">
                {nt.map((b) => (
                  <a key={b.id} className="pill" href={href('country', b.id)}>{b.name}</a>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {e.facts.trivia?.map((t) => (
        <div key={t} className="card">
          <div className="label">Did you know?</div>
          <div>{t}</div>
        </div>
      ))}
    </div>
  );
}
