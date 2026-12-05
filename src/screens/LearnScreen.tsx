// Learning run: all countries of a continent (or region) one after another, with map, flag and
// capital. No questions here — quizzing comes later, pub-quiz style. Your place is saved.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getEntity, getRegion, flagUrl, acceptedCapitals } from '../data';
import { useWorld } from '../map/world';
import { GlobeView } from '../map/GlobeView';
import { CountryInfo } from '../components/CountryInfo';
import { href } from '../lib/router';
import { scopeEntityIds, scopeKey, scopeName, type Scope } from '../learn/scope';
import { useProgress } from '../storage/ProgressContext';

export function LearnScreen({ scope }: { scope: Scope }) {
  const ids = useMemo(() => scopeEntityIds(scope), [scope]);
  const key = scopeKey(scope);
  const { progress, ready, update } = useProgress();
  const { world } = useWorld();
  const [index, setIndex] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // Resume where you left off (once progress has loaded).
  useEffect(() => {
    if (!ready || index !== null) return;
    const rec = progress.lessons[key];
    const start = rec && !rec.completedAt ? Math.min(rec.pos, ids.length - 1) : 0;
    setIndex(start);
    requestAnimationFrame(() => scroller.current?.scrollTo({ left: start * scroller.current.clientWidth }));
  }, [ready, index, progress, key, ids.length]);

  // Track the card in view, save position, and mark countries as learned.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const on = () => setIndex(Math.max(0, Math.min(ids.length - 1, Math.round(el.scrollLeft / el.clientWidth))));
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, [ids.length]);

  useEffect(() => {
    if (index === null) return;
    const id = ids[index];
    update((p) => ({
      ...p,
      learned: p.learned[id] ? p.learned : { ...p.learned, [id]: new Date().toISOString() },
      lessons: { ...p.lessons, [key]: { ...p.lessons[key], pos: index } },
    }));
  }, [index, ids, key, update]);

  const go = (i: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(ids.length - 1, i)) * el.clientWidth, behavior: 'smooth' });
  };
  const finish = () => {
    update((p) => ({ ...p, lessons: { ...p.lessons, [key]: { pos: 0, completedAt: new Date().toISOString() } } }));
    window.location.hash = href('done', scope.kind, scope.id);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (index === null) return;
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const i = index ?? 0;
  const current = getEntity(ids[i]);
  const pins = useMemo(() => acceptedCapitals(current).map((c) => c.coord), [current]);
  const back = scope.kind === 'continent' ? href('continent', scope.id) : href('continent', getRegion(scope.id).continent);

  return (
    <div className="cards-screen learn-screen">
      <div className="topbar screen-pad">
        <a className="back" href={back} aria-label="Stop">×</a>
        <div className="progress" aria-label={`${i + 1} of ${ids.length}`}>
          <span style={{ width: `${((i + 1) / ids.length) * 100}%` }} />
        </div>
        <span className="muted small nowrap">{i + 1} / {ids.length}</span>
      </div>
      <div className="screen-pad">
        <span className="chip">Learn · {scopeName(scope)} · {getRegion(current.region).name}</span>
      </div>
      <div className="globe-wrap">
        {world && <GlobeView world={world} focusId={current.id} related={current.borders} markers={pins} label={`Map showing ${current.name}`} />}
      </div>
      <div className="card-scroller" ref={scroller}>
        {ids.map((id) => {
          const e = getEntity(id);
          const caps = acceptedCapitals(e);
          return (
            <article key={id} className="study-card">
              <div className="card stack">
                <div className="sheet-head">
                  <img className="flag" src={flagUrl(e)} alt={`Flag of ${e.name}`} loading="lazy" />
                  <div className="grow">
                    <h2>{e.name}</h2>
                    {e.kind === 'territory' && <div className="muted small">{e.statusLabel}</div>}
                  </div>
                </div>
                {caps.length > 0 && (
                  <div className="big-capital">
                    <div className="label">{caps.length > 1 ? 'Capitals' : 'Capital'}</div>
                    <div className="capital-name">{caps.map((c) => c.name).join(' / ')}</div>
                  </div>
                )}
                <CountryInfo entity={e} hideCapitals />
              </div>
            </article>
          );
        })}
      </div>
      <div className="card-nav screen-pad">
        <button type="button" className="btn secondary" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
        {i < ids.length - 1 ? (
          <button type="button" className="btn" onClick={() => go(i + 1)}>Next</button>
        ) : (
          <button type="button" className="btn" onClick={finish}>Finish</button>
        )}
      </div>
    </div>
  );
}
