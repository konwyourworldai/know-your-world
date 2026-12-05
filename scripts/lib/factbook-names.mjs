// Names the CIA World Factbook uses in "border countries" that differ from its own short names.
export const FACTBOOK_NAME_FIXES = {
  UK: 'GB', 'Czech Republic': 'CZ', 'Holy See': 'VA', Macedonia: 'MK', 'Gaza Strip': 'PS', 'West Bank': 'PS',
  UAE: 'AE', 'Central African Republic': 'CF', "Cote d'Ivoire": 'CI', 'Democratic Republic of the Congo': 'CD',
  'Republic of the Congo': 'CG', US: 'US', 'Dominican Republic': 'DO', 'French Guiana': 'GF',
  // Not entities in the app: recorded so differences can be explained.
  'US Naval Base at Guantanamo Bay': '#GUANTANAMO', Akrotiri: '#AKROTIRI', Dhekelia: '#DHEKELIA',
};

export function parseFactbookBorders(text, nameToCode) {
  if (!text) return [];
  const out = [];
  for (const part of text.replace(/<[^>]+>/g, '').split(/(?<=km)\s*(?:[;,]|and)\s*|;\s*/)) {
    const name = part.replace(/\s*\(.*?\)\s*/g, ' ').replace(/[\d,.]+\s*km.*$/, '').trim();
    if (!name) continue;
    const code = FACTBOOK_NAME_FIXES[name] ?? nameToCode[name];
    out.push(code ?? '?' + name);
  }
  return [...new Set(out)].sort();
}
