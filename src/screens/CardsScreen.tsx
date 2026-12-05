import { useEffect, useMemo, useRef, useState } from 'react';
import { getRegion, regionEntities, flagUrl, acceptedCapitals } from '../data';
import type { Entity } from '../data/types';
import { useWorld } from '../map/world';
import { GlobeView } from '../map/GlobeView';
import { CountryInfo } from '../components/CountryInfo';
import { href } from '../lib/router';

/** Study cards: one card per country; the globe above follows the card you are on. Swipe sideways. */
export function CardsScreen({ regionId, ids }: { regionId: string; ids?: string[] }) {
  const region = getRegion(regionId);
  const list: Entity[] = useMemo(() => {
    const all = regionEntities(regionId);
    return ids ? all.filter((e) => ids.includes(e.id)) : all;
  }, [regionId, ids]);
  const { world } = useWorld();
  const [index, setIndex] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const current = list[index];

  // Follow the card that is snapped into view.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const on = () => {
      const i = Math.round(el.scrollLeft / el.clientWidth);
      setIndex(Math.max(0, Math.min(list.length - 1, i)));
    };
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, [list.length]);

  const go = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const n = Math.max(0, Math.min(list.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const capitalPins = useMemo(() => (current ? acceptedCapitals(current).map((c) => c.coord) : []), [current]);

  return (
    <div className="cards-screen">
      <div className="topbar screen-pad">
        <a className="back" href={href('region', regionId)} aria-label="Back">‹</a>
        <span className="chip">Cards · {region.name}</span>
        <span className="grow" />
        <span className="muted small">{index + 1} / {list.length}</span>
      </div>
      <div className="segments screen-pad" aria-hidden>
        {list.map((e, i) => <span key={e.id} className={i <= index ? 'on' : ''} />)}
      </div>
      <div className="globe-wrap">
        {world && current && (
          <GlobeView world={world} focusId={current.id} related={current.borders} markers={capitalPins} label={`Map showing ${current.name}`} />
        )}
      </div>
      <div className="card-scroller" ref={scroller}>
        {list.map((e) => (
          <article key={e.id} className="study-card">
            <div className="card stack">
              <div className="sheet-head">
                <img className="flag" src={flagUrl(e)} alt={`Flag of ${e.name}`} loading="lazy" />
                <div className="grow">
                  <h2>{e.name}</h2>
                  {e.kind === 'territory' && <div className="muted small">{e.statusLabel}</div>}
                </div>
              </div>
              <CountryInfo entity={e} />
            </div>
          </article>
        ))}
      </div>
      <div className="card-nav screen-pad">
        <button type="button" className="btn secondary" onClick={() => go(index - 1)} disabled={index === 0}>Previous</button>
        {index < list.length - 1 ? (
          <button type="button" className="btn" onClick={() => go(index + 1)}>Next</button>
        ) : (
          <a className="btn" href={href('region', regionId)}>Done</a>
        )}
      </div>
    </div>
  );
}
