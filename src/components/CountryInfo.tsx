import type { Entity } from '../data/types';
import { acceptedCapitals, neighbourCountries, neighbourTerritories, getEntity } from '../data';

interface Props {
  entity: Entity;
  /** Called when a neighbour is tapped. */
  onPick?(id: string): void;
  showTrivia?: boolean;
  /** Leave out the capital block (when the caller shows it itself). */
  hideCapitals?: boolean;
}

/** Capital(s), land borders and "Did you know?" facts for one country or territory. */
export function CountryInfo({ entity: e, onPick, showTrivia = true, hideCapitals = false }: Props) {
  const caps = acceptedCapitals(e);
  const otherCaps = e.capitals.filter((c) => !c.accepted);
  const nc = neighbourCountries(e);
  const nt = neighbourTerritories(e);
  const Pill = ({ id, name }: { id: string; name: string }) =>
    onPick ? (
      <button type="button" className="pill" onClick={() => onPick(id)}>{name}</button>
    ) : (
      <span className="pill">{name}</span>
    );
  return (
    <div className="stack">
      <div hidden={hideCapitals}>
        <div className="label">{caps.length > 1 ? 'Capitals' : 'Capital'}</div>
        {caps.length === 0 && <div className="muted">No capital</div>}
        {caps.map((c) => (
          <div key={c.name} className="title">
            {c.name} {caps.length > 1 && <span className="muted small">({c.role})</span>}
          </div>
        ))}
      </div>
      <div hidden={otherCaps.length === 0}>
        {otherCaps.map((c) => (
          <div key={c.name} className="muted small">
            {c.role[0].toUpperCase() + c.role.slice(1)}: {c.name}
          </div>
        ))}
      </div>
      <div>
        <div className="label">
          Land borders · {nc.length} {nc.length === 1 ? 'country' : 'countries'}
        </div>
        {nc.length === 0 && nt.length === 0 && <div className="muted">None – no land neighbours</div>}
        <div className="pill-list">
          {nc.map((b) => <Pill key={b.id} id={b.id} name={b.name} />)}
        </div>
        {nt.length > 0 && (
          <>
            <div className="label" style={{ marginTop: 10 }}>Also borders territories</div>
            <div className="pill-list">
              {nt.map((b) => <Pill key={b.id} id={b.id} name={b.name} />)}
            </div>
          </>
        )}
        {e.kind === 'territory' && e.sovereign && (
          <div className="muted small" style={{ marginTop: 8 }}>
            Belongs to {getEntity(e.sovereign).name}
          </div>
        )}
      </div>
      {showTrivia &&
        e.facts.trivia?.map((t) => (
          <div key={t} className="trivia">
            <div className="label">Did you know?</div>
            <div>{t}</div>
          </div>
        ))}
    </div>
  );
}
