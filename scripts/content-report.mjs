#!/usr/bin/env node
// Writes data/review/REVIEW.md: a readable overview of the content check for the owner.
import { writeFileSync } from 'node:fs';
import { loadAll, structuralErrors, differences, TRICKY_CASES } from './lib/content-check.mjs';

const data = loadAll();
const byId = Object.fromEntries(data.master.entities.map((e) => [e.id, e]));
const errors = structuralErrors(data);
const diffs = differences(data);
const decisions = data.decisions.decisions;
const keyTo = new Map(decisions.flatMap((d) => d.keys.map((k) => [k, d])));
const uncovered = diffs.filter((d) => !keyTo.has(d.key));
const tricky = TRICKY_CASES.map((t) => ({ ...t, ok: t.check(byId) }));
const ents = data.master.entities;

const L = [];
L.push('# Know Your World – feitencontrole', '');
L.push(`Bronnen opgehaald op ${data.sources.meta.fetchedAt}: Wikidata, CIA World Factbook, mledoze/countries, Natural Earth (kaart).`, '');
L.push('## Samenvatting', '');
L.push(`- ${ents.filter((e) => e.kind === 'country').length} landen en ${ents.filter((e) => e.kind === 'territory').length} territoria`);
L.push(`- Structuurfouten (naam/hoofdstad/vlag/kaart/regio/symmetrie): **${errors.length}**`);
L.push(`- Lastige gevallen: **${tricky.filter((t) => t.ok).length}/${tricky.length}** kloppen`);
L.push(`- Verschillen met bronnen: **${diffs.length}**, waarvan ${uncovered.length} nog zonder beslissing`);
L.push(`- Beslissingen: ${decisions.filter((d) => d.status === 'approved').length} goedgekeurd, ${decisions.filter((d) => d.status !== 'approved').length} wachten op jou`, '');
if (errors.length) L.push('## Structuurfouten', '', ...errors.map((e) => `- ${e}`), '');
L.push('## Beslissingen', '');
let group = '';
decisions.forEach((d, i) => {
  if (d.group !== group) L.push(`### ${(group = d.group)}`, '');
  L.push(`**${i + 1}. ${d.question}** ${d.status === 'approved' ? `✅ gekozen: ${d.choice ?? d.proposal}` : '⏳ wacht op jou'}`, '');
  L.push(d.context, '');
  for (const [k, v] of Object.entries(d.options)) L.push(`- **${k}**: ${v}${k === d.proposal ? ' _(voorstel)_' : ''}`);
  const items = diffs.filter((x) => d.keys.includes(x.key));
  if (items.length) L.push('', '<details><summary>Verschillen in de bronnen</summary>', '', ...items.map((x) => `- ${x.text}`), '', '</details>');
  L.push('');
});
if (uncovered.length) L.push('## Verschillen zonder beslissing', '', ...uncovered.map((x) => `- \`${x.key}\` ${x.text}`), '');
L.push('## Lastige gevallen', '', ...tricky.map((t) => `- ${t.ok ? '✅' : '❌'} ${t.text}`), '');
writeFileSync(new URL('../data/review/REVIEW.md', import.meta.url), L.join('\n') + '\n');
console.log(`REVIEW.md: ${errors.length} errors, ${diffs.length} differences (${uncovered.length} uncovered), ${decisions.filter((d) => d.status !== 'approved').length} open decisions`);
