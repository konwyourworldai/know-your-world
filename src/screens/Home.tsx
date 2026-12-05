import { REGIONS, regionEntities } from '../data';
import { href } from '../lib/router';

export function Home() {
  const continents = [...new Set(REGIONS.map((r) => r.continent))];
  return (
    <div className="screen stack">
      <span className="chip">Round 1 · Atlas preview</span>
      <h1>Know Your World</h1>
      <p className="muted">All 197 countries and 46 territories, by region. Tap a region to look around.</p>
      {continents.map((c) => (
        <section key={c} className="stack">
          <h2>{c}</h2>
          {REGIONS.filter((r) => r.continent === c).map((r) => {
            const ents = regionEntities(r.id);
            const countries = ents.filter((e) => e.kind === 'country').length;
            const territories = ents.length - countries;
            return (
              <a key={r.id} className="row" href={href('region', r.id)}>
                <div className="grow">
                  <div className="title">{r.name}</div>
                  <div className="muted small">
                    {countries} countries{territories ? ` · ${territories} ${territories === 1 ? 'territory' : 'territories'}` : ''}
                  </div>
                </div>
                <span className="chev" aria-hidden>›</span>
              </a>
            );
          })}
        </section>
      ))}
    </div>
  );
}
