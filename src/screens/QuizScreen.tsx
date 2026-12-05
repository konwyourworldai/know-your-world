// Learn a region or continent on a colourful map without names.
// STUDY: tap a country to see its name and capital. QUIZ: "Where is Finland?" (or "Where is Helsinki?"),
// up to 3 tries for 3/2/1 points, "No, that's Germany" on a wrong tap. Countries turn gold when mastered.
import { useEffect, useMemo, useRef, useState } from 'react';
import { WorldMap, type WorldMapHandle, type CapitalMark, type MapLabel } from '../map/WorldMap';
import { useWorld } from '../map/world';
import { countryColour } from '../map/colors';
import { getEntity, getRegion, acceptedCapitals, flagUrl } from '../data';
import { href } from '../lib/router';
import { scopeEntityIds, scopeName, type Scope } from '../learn/scope';
import { useProgress } from '../storage/ProgressContext';
import {
  answerMapQuiz, currentQuestion, isFinished, isMastered, maxScore, missedIds, questionNumber, score, showMe, skip,
  startMapQuiz, type MapQuizState, type QuizMode,
} from '../learn/mapQuiz';
import { review, itemId } from '../learn/srs';
import { rng } from '../learn/random';
import { BOXES } from './MapHome';

export type Topic = 'countries' | 'capitals';
type Mode = 'study' | QuizMode;
type Flash = { id: string; kind: 'right' | 'wrong' | 'reveal' }[];

const MODES: { id: Mode; label: string; info: string }[] = [
  { id: 'study', label: 'Study', info: 'Tap a country to see its name and capital.' },
  { id: 'practice', label: 'Practice', info: 'Three tries per question. "Show me" and names on/off are allowed.' },
  { id: 'test', label: 'Test', info: 'Three tries per question, no help.' },
  { id: 'strict', label: 'Strict', info: 'One try per question, no help.' },
];

/** Key in progress.mastery for a country in a topic. */
const masteryKey = (id: string, topic: Topic) => (topic === 'countries' ? id : `${id}:capital`);
const capitalName = (id: string) => acceptedCapitals(getEntity(id))[0]?.name ?? '';

export function QuizScreen({ scope, topic: initialTopic }: { scope: Scope; topic?: Topic }) {
  const allIds = useMemo(() => scopeEntityIds(scope), [scope]);
  const { world, error } = useWorld();
  const { progress, update } = useProgress();
  const mapRef = useRef<WorldMapHandle>(null);
  const [topic, setTopic] = useState<Topic>(initialTopic ?? 'countries');
  const [mode, setMode] = useState<Mode>('study');
  const [quiz, setQuiz] = useState<MapQuizState | null>(null);
  const [sessionId, setSessionId] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [labelsOn, setLabelsOn] = useState(false);
  const [message, setMessage] = useState<string>('');
  const [flash, setFlash] = useState<Flash>([]);
  const [busy, setBusy] = useState(false);

  // countries without a capital (e.g. Macau) are left out of the capitals quiz
  const ids = useMemo(() => (topic === 'capitals' ? allIds.filter((id) => capitalName(id)) : allIds), [allIds, topic]);
  const idSet = useMemo(() => new Set(allIds), [allIds]);
  const goldCount = ids.filter((id) => isMastered(progress.mastery[masteryKey(id, topic)])).length;

  useEffect(() => {
    if (!world) return;
    const t = setTimeout(() => {
      const box = scope.kind === 'continent' ? BOXES[scope.id as keyof typeof BOXES] : undefined;
      if (box) mapRef.current?.zoomToBox(box, 80, 110, 1.35); // a bit bigger than the screen: drag to see the edges
      // Russia reaches the Pacific: leave it out when fitting a region, otherwise the rest becomes tiny
      else mapRef.current?.zoomToIds(allIds.length > 1 ? allIds.filter((id) => id !== 'RU') : allIds, { top: 110, bottom: 80 });
    }, 60);
    return () => clearTimeout(t);
  }, [world, allIds, scope]);

  const running = quiz && !isFinished(quiz);
  const finished = quiz && isFinished(quiz);
  const target = quiz ? currentQuestion(quiz) : null;

  const start = (m: QuizMode, only?: string[]) => {
    setMode(m);
    setQuiz(startMapQuiz(only ?? ids, m, rng(Date.now() & 0xffffffff)));
    setSessionId(new Date().toISOString());
    setSelected(null);
    setLabelsOn(false);
    setMessage('');
    setFlash([]);
  };
  const stop = () => {
    setQuiz(null);
    setMode('study');
    setMessage('');
    setFlash([]);
  };

  const record = (id: string, firstTry: boolean) => {
    const key = masteryKey(id, topic);
    const card = itemId(id, topic === 'countries' ? 'map' : 'fromCapital');
    update((p) => ({
      ...p,
      srs: { ...p.srs, [card]: review(p.srs[card], firstTry ? 'exact' : 'wrong') },
      mastery: firstTry ? { ...p.mastery, [key]: [...new Set([...(p.mastery[key] ?? []), sessionId])] } : p.mastery,
      xp: p.xp + (firstTry ? 10 : 0),
    }));
  };

  /** Show feedback colours for a moment, then carry on. */
  const flashThen = (f: Flash, ms: number, then: () => void) => {
    setFlash(f);
    setBusy(true);
    setTimeout(() => {
      setFlash([]);
      setBusy(false);
      then();
    }, ms);
  };

  const describe = (id: string) => {
    const e = getEntity(id);
    return topic === 'capitals' && capitalName(id) ? `${capitalName(id)} (${e.name})` : e.name;
  };

  const onTap = (id: string | null) => {
    if (!id) return;
    if (!running || !quiz || !target) {
      setSelected(id);
      return;
    }
    if (busy) return;
    if (!idSet.has(id)) {
      setMessage(`That's ${getEntity(id).name}, not part of this quiz.`);
      return;
    }
    if (quiz.results[id] !== undefined) {
      setMessage(`You already did ${describe(id)}.`);
      return;
    }
    const a = answerMapQuiz(quiz, id);
    if (a.correct) {
      if (quiz.wrong === 0) record(target, true);
      setMessage(`Yes, that's ${describe(target)}!`);
      flashThen([{ id: target, kind: 'right' }], 500, () => setQuiz(a.state));
    } else if (a.revealed) {
      if (quiz.wrong === 0) record(target, false);
      setMessage(`No, that's ${describe(id)}. Here is ${describe(target)}.`);
      flashThen([{ id, kind: 'wrong' }, { id: target, kind: 'reveal' }], 1800, () => setQuiz(a.state));
    } else {
      if (quiz.wrong === 0) record(target, false);
      setMessage(`No, that's ${describe(id)}. ${a.triesLeft} ${a.triesLeft === 1 ? 'try' : 'tries'} left.`);
      flashThen([{ id, kind: 'wrong' }], 700, () => setQuiz(a.state));
    }
  };

  const onShowMe = () => {
    if (!quiz || !target || busy) return;
    if (quiz.wrong === 0) record(target, false);
    setMessage(`Here is ${describe(target)}.`);
    flashThen([{ id: target, kind: 'reveal' }], 1800, () => setQuiz(showMe(quiz)));
  };

  const classOf = (id: string): string | undefined => {
    const f = flash.find((x) => x.id === id);
    if (f) return f.kind;
    if (!idSet.has(id)) return 'dim';
    if (quiz) {
      const r = quiz.results[id];
      if (r === 1) return 'r1';
      if (r === 2) return 'r2';
      if (r === 3) return 'r3';
      if (r === 'missed') return 'missed';
      return undefined;
    }
    if (isMastered(progress.mastery[masteryKey(id, topic)])) return 'mastered';
    return undefined;
  };

  const showLabels = labelsOn && (!running || mode === 'practice');
  const labels: MapLabel[] = useMemo(
    () =>
      showLabels
        ? allIds.map((id) => ({ id, text: getEntity(id).name }))
        : flash.map((f) => ({ id: f.id, text: getEntity(f.id).name, always: true })), // name the tapped / revealed country
    [showLabels, allIds, flash],
  );
  const capitals: CapitalMark[] = useMemo(
    () =>
      topic === 'capitals' || showLabels
        ? allIds.flatMap((id) => acceptedCapitals(getEntity(id)).map((c) => ({ id, name: showLabels ? c.name : '', coord: c.coord })))
        : [],
    [topic, showLabels, allIds],
  );

  const sel = selected ? getEntity(selected) : null;
  const back = href('continent', scope.kind === 'continent' ? scope.id : getRegion(scope.id).continent);
  const question = target ? (topic === 'capitals' ? capitalName(target) : getEntity(target).name) : '';

  return (
    <div className="explore quiz">
      {error && <p className="screen">{error}</p>}
      {!world && !error && <p className="screen muted">Loading map…</p>}
      {world && (
        <WorldMap
          world={world}
          selected={!running ? selected : null}
          onSelect={onTap}
          handle={mapRef}
          fillOf={(id) => (idSet.has(id) ? countryColour(id) : undefined)}
          classOf={classOf}
          labels={labels}
          capitals={capitals}
          preferId={running ? target : null}
          ringIds={idSet}
        />
      )}

      <div className="quiz-top">
        <a className="map-back" href={back} aria-label="Back to the map">‹</a>
        <div className="question-card" aria-live="polite">
          {running && target ? (
            <>
              <div className="label">
                Question {questionNumber(quiz)} of {quiz.total} · {score(quiz)} points
                {` · for ${3 - quiz.wrong} ${3 - quiz.wrong === 1 ? 'point' : 'points'}`}
              </div>
              <div className="question">Where is {question}?</div>
              {message && <div className="feedback">{message}</div>}
            </>
          ) : finished ? (
            <>
              <div className="label">{scopeName(scope)} · {topic}</div>
              <div className="question">{Math.round((score(quiz) / maxScore(quiz)) * 100)}% · {score(quiz)} of {maxScore(quiz)}</div>
              <div className="feedback">
                {missedIds(quiz).length === 0 ? 'Perfect: all right first time!' : `${quiz.total - missedIds(quiz).length} right first time.`}
              </div>
            </>
          ) : sel ? (
            <>
              <div className="sel-head">
                <img className="flag" src={flagUrl(sel)} alt={`Flag of ${sel.name}`} />
                <div className="grow">
                  <div className="label">{sel.kind === 'territory' ? sel.statusLabel : getRegion(sel.region).name}</div>
                  <div className="question">{sel.name}</div>
                </div>
              </div>
              <div className="feedback">Capital: {acceptedCapitals(sel).map((c) => c.name).join(' / ') || '—'}</div>
            </>
          ) : (
            <>
              <div className="label">{scopeName(scope)} · {goldCount}/{ids.length} gold</div>
              <div className="question">{topic === 'countries' ? 'Countries' : 'Capitals'}</div>
              <div className="feedback">Tap a country to see its name. Then start a quiz.</div>
            </>
          )}
        </div>
      </div>

      <section className="quiz-panel">
        {running ? (
          <div className="row-btns">
            {mode === 'practice' && <button type="button" className="btn small" onClick={onShowMe}>Show me</button>}
            <button type="button" className="btn small secondary" onClick={() => quiz && !busy && (setQuiz(skip(quiz)), setMessage(''))}>Skip</button>
            {mode === 'practice' && (
              <button type="button" className="btn small secondary" onClick={() => setLabelsOn(!labelsOn)}>{labelsOn ? 'Names off' : 'Names on'}</button>
            )}
            <button type="button" className="btn small secondary" onClick={stop}>Stop</button>
          </div>
        ) : finished ? (
          <div className="row-btns">
            {missedIds(quiz).length > 0 && (
              <button type="button" className="btn small" onClick={() => start('practice', missedIds(quiz))}>
                Practise {missedIds(quiz).length} missed
              </button>
            )}
            <button type="button" className="btn small secondary" onClick={() => start(quiz.mode)}>Again</button>
            <button type="button" className="btn small secondary" onClick={stop}>Done</button>
          </div>
        ) : (
          <>
            <div className="seg" role="group" aria-label="Topic">
              {(['countries', 'capitals'] as Topic[]).map((t) => (
                <button key={t} type="button" className={t === topic ? 'on' : ''} onClick={() => setTopic(t)}>
                  {t === 'countries' ? 'Countries' : 'Capitals'}
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="Mode">
              {MODES.map((m) => (
                <button key={m.id} type="button" className={m.id === mode ? 'on' : ''} onClick={() => setMode(m.id)}>{m.label}</button>
              ))}
            </div>
            <div className="muted small">{MODES.find((m) => m.id === mode)!.info}</div>
            {mode === 'study' ? (
              <button type="button" className="btn secondary" onClick={() => setLabelsOn(!labelsOn)}>
                {labelsOn ? 'Hide names' : 'Show all names'}
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => start(mode as QuizMode)}>Start quiz · {ids.length} questions</button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
