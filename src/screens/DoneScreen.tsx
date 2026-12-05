import { href } from '../lib/router';
import { scopeEntityIds, scopeName, type Scope } from '../learn/scope';
import { getRegion } from '../data';

export function DoneScreen({ scope }: { scope: Scope }) {
  const n = scopeEntityIds(scope).length;
  const continent = scope.kind === 'continent' ? scope.id : getRegion(scope.id).continent;
  return (
    <div className="screen stack center-screen">
      <span className="chip">Round complete</span>
      <h1>{scopeName(scope)} learned!</h1>
      <p className="muted">You went through all {n} countries and territories with their capitals. They will come back later in pub-quiz rounds, so you keep remembering them.</p>
      <a className="btn" href={href('continent', continent)}>Back to the map</a>
    </div>
  );
}
