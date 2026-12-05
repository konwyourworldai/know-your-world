// Map-first learning for a region or continent.
// LOOK: names and capitals on the map; tap a country for its info.
// QUIZ: names disappear, "Tap <country>" in sweeps of neighbours; countries turn gold when mastered.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WorldMap, type WorldMapHandle, type CapitalMark, type MapLabel } from '../map/WorldMap';
import { useWorld } from '../map/world';
import { getEntity, getRegion, flagUrl, acceptedCapitals } from '../data';
import { CountryInfo } from '../components/CountryInfo';
import { href } from '../lib/router';
import { scopeEntityIds, scopeName, type Scope } from '../learn/scope';
import { useProgress } from '../storage/ProgressContext';
import { startQuiz, answer, currentTarget, totalQuestions, answeredCount, isMastered, type TapQuizState } from '../learn/tapQuiz';
import { review, itemId } from '../learn/srs';
import { rng } from '../learn/random';

type Mode = 'look' | 'quiz' | 'result';
type Flash = { kind: 'right' | 'wrong'; tapped: string; target: string } | null;

const TOP = 120; // space for the top bar / question card
const BOTTOM = 150; // space for the bottom sheet

export function StudyScreen({ scope }: { scope: Scope }) {
  const ids = useMemo(() => scopeEntityIds(scope), [scope]);
  const idSet = useMemo(() => new Set(ids), [ids]);
  const { world, error } = useWorld();
  const { progress, update } = useProgress();
  const mapRef = useRef<WorldMapHandle>(null);
  const [mode, setMode] = useState<Mode>('look');
  const [selected, setSelected] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<TapQuizState | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  const [sessionId, setSessionId] = useState('');
  const [newlyGold, setNewlyGold] = useState<string[]>([]);

  const mastered = useCallback((id: string) => isMastered(progress.mastery[id]), [progress.mastery]);
  const goldCount = ids.filter(mastered).length;

  // Zoom to the whole scope when the map is ready / when going back to LOOK.
  useEffect(() => {
    if (!world || mode === 'quiz') return;
    const t = setTimeout(() => mapRef.current?.zoomToIds(ids, { top: 70, bottom: BOTTOM }), 60);
    return () => clearTimeout(t);
  }, [world, ids, mode]);

  const labels: MapLabel[] = useMemo(() => ids.map((id) => ({ id, text: getEntity(id).name })), [ids]);
  const capitals: CapitalMark[] = useMemo(
    () => ids.flatMap((id) => acceptedCapitals(getEntity(id)).map((c) => ({ id, name: c.name, coord: c.coord }))),
    [ids],
  );

  const startQuizMode = () => {
    const s = startQuiz(ids, rng(Date.now() & 0xffffffff));
    setQuiz(s);
    setSelected(null);
    setFlash(null);
    setSessionId(new Date().toISOString());
    setMode('quiz');
    setTimeout(() => mapRef.current?.zoomToIds(s.sweeps[0], { top: TOP, bottom: 40 }), 60);
  };

  const onTap = (id: string | null) => {
    if (!id) return;
    if (mode !== 'quiz') {
      setSelected(id);
      return;
    }
    if (!quiz || flash || !idSet.has(id)) return; // ignore taps outside the scope or during feedback
    const r = answer(quiz, id);
    const first = !(r.target in quiz.firstTry);
    if (first) {
      update((p) => ({
        ...p,
        srs: { ...p.srs, [itemId(r.target, 'map')]: review(p.srs[itemId(r.target, 'map')], r.correct ? 'exact' : 'wrong') },
        mastery: r.correct ? { ...p.mastery, [r.target]: [...new Set([...(p.mastery[r.target] ?? []), sessionId])] } : p.mastery,
        xp: p.xp + (r.correct ? 10 : 0),
      }));
      if (r.correct && !mastered(r.target) && (progress.mastery[r.target] ?? []).length >= 1) setNewlyGold((g) => [...g, r.target]);
    }
    setFlash({ kind: r.correct ? 'right' : 'wrong', tapped: id, target: r.target });
    setTimeout(
      () => {
        setFlash(null);
        setQuiz(r.state);
        if (r.state.finished) {
          setMode('result');
        } else if (r.newSweep) {
          mapRef.current?.zoomToIds(r.state.sweeps[r.state.sweep], { top: TOP, bottom: 40 });
        }
      },
      r.correct ? 550 : 1600,
    );
  };

  const target = quiz ? currentTarget(quiz) : null;
  const classOf = (id: string): string | undefined => {
    if (flash) {
      if (id === flash.target) return flash.kind === 'right' ? 'right' : 'reveal';
      if (id === flash.tapped && flash.kind === 'wrong') return 'wrong';
    }
    if (!idSet.has(id)) return 'dim';
    if (mastered(id)) return 'mastered';
    return 'inscope';
  };

  const sel = selected ? getEntity(selected) : null;
  const back = href('continent', scope.kind === 'continent' ? scope.id : getRegion(scope.id).continent);
  const total = quiz ? totalQuestions(quiz) : ids.length;
  const done = quiz ? answeredCount(quiz) : 0;
  const firstTryRight = quiz ? Object.values(quiz.firstTry).filter(Boolean).length : 0;
  // the name of the missed country is shown on the map while it flashes
  const quizLabels = flash?.kind === 'wrong' ? [{ id: flash.target, text: getEntity(flash.target).name, always: true }] : [];

  return (
    <div className="explore study">
      {error && <p className="screen">{error}</p>}
      {!world && !error && <p className="screen muted">Loading map…</p>}
      {world && (
        <WorldMap
          world={world}
          selected={mode === 'look' ? selected : null}
          related={mode === 'look' && sel ? sel.borders : []}
          onSelect={onTap}
          handle={mapRef}
          classOf={classOf}
          labels={mode === 'look' ? labels : quizLabels}
          capitals={mode === 'look' ? capitals : []}
        />
      )}

      <div className="study-top">
        <a className="map-back" href={back} aria-label="Back to the map">‹</a>
        {mode === 'quiz' && target ? (
          <div className="question-card" aria-live="polite">
            <div className="label">Tap on the map</div>
            <div className="question">{getEntity(target).name}</div>
            <div className="progress"><span style={{ width: `${(done / total) * 100}%` }} /></div>
          </div>
        ) : (
          <span className="chip on-map">{scopeName(scope)} · {goldCount}/{ids.length} gold</span>
        )}
      </div>

      {mode === 'look' && !sel && (
        <section className="sheet compact">
          <h2>{scopeName(scope)}</h2>
          <p className="muted small">Look at the names and capitals. Pinch to zoom, tap a country for details. Ready? Let the map quiz you.</p>
          <button type="button" className="btn" onClick={startQuizMode}>Quiz me</button>
        </section>
      )}
      {mode === 'look' && sel && (
        <section className="sheet" aria-label={sel.name}>
          <div className="sheet-head">
            <img className="flag" src={flagUrl(sel)} alt={`Flag of ${sel.name}`} />
            <div className="grow">
              <h2>{sel.name}</h2>
              <div className="muted small">{sel.kind === 'territory' ? sel.statusLabel : getRegion(sel.region).name}</div>
            </div>
            <button type="button" className="close" onClick={() => setSelected(null)} aria-label="Close">×</button>
          </div>
          <CountryInfo entity={sel} onPick={(id) => setSelected(id)} />
        </section>
      )}
      {mode === 'result' && quiz && (
        <section className="sheet compact">
          <span className="chip">Round complete</span>
          <h2>{firstTryRight} of {total} right first time</h2>
          <p className="muted small">
            {newlyGold.length > 0 ? `${newlyGold.length} ${newlyGold.length === 1 ? 'country' : 'countries'} turned gold! ` : ''}
            A country turns gold when you get it right first time in two different rounds.
          </p>
          <button type="button" className="btn" onClick={startQuizMode}>Quiz me again</button>
          <button type="button" className="btn secondary" onClick={() => { setMode('look'); setNewlyGold([]); }}>Back to the names</button>
        </section>
      )}
    </div>
  );
}
