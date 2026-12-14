/**
 * Builds the country encyclopedia (one JSON file per country) from
 * The World Factbook, which is in the public domain (CC0 in the factbook.json repo).
 *
 * Inputs:
 *   1. a checkout of https://github.com/factbook/factbook.json
 *   2. countries.json from https://github.com/mledoze/countries (to match Factbook
 *      entries to ISO 3166 alpha-3 codes through their internet domain or name)
 *
 * Usage: node scripts/make-encyclopedia.mjs <factbook.json checkout> <countries.json>
 * Output: public/data/encyclopedia/<CCA3>.json and public/data/encyclopedia/index.json
 *
 * All text is turned into plain text here (tags removed, entities decoded), and the
 * app shows it as text, never as HTML.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { capFirst, capLines, clip, toText } from './factbook-text.mjs';

const [factbookDir, countriesPath] = process.argv.slice(2);
if (!factbookDir || !countriesPath) {
  console.error('Usage: node scripts/make-encyclopedia.mjs <factbook.json checkout> <countries.json>');
  process.exit(1);
}

// ---------- Reading Factbook fields ----------
const isYearKey = (k) => /\b(19|20)\d\d$/.test(k.trim());

/** One field -> plain text. Sub-fields become "label: text" lines; only the newest year is kept. */
function fieldText(value, max = 900) {
  if (!value || typeof value !== 'object') return '';
  if (typeof value.text === 'string') return capLines(clip(toText(value.text), max));
  const lines = [];
  let sawYear = false;
  for (const [key, sub] of Object.entries(value)) {
    if (key === 'note' || !sub || typeof sub !== 'object' || typeof sub.text !== 'string') continue;
    if (isYearKey(key)) {
      if (sawYear) continue;
      sawYear = true;
      lines.push(toText(sub.text));
      continue;
    }
    const text = toText(sub.text);
    if (text) lines.push(`${key.trim()}: ${text}`);
  }
  return capLines(clip(lines.join('\n'), max));
}

const get = (doc, section, field, sub) => {
  const v = doc?.[section]?.[field];
  if (!v) return '';
  if (sub) return v[sub]?.text ? toText(v[sub].text) : '';
  return fieldText(v);
};

/** First item of a "; "-separated list, e.g. the longest river. */
const firstItem = (text) => text.split(/;|\n/)[0].trim();
/** Drops a trailing "(2024 est.)". */
const noEst = (text) => text.replace(/\s*\((?:\d{4}\s*)?est\.\)\s*$/, '').trim();

// The article sections: [title, [[label, Factbook section, Factbook field], ...]]
const SECTIONS = [
  ['Geography', 'Geography', [
    ['Location', 'Location'], ['Area', 'Area'], ['Size compared', 'Area - comparative'], ['Land borders', 'Land boundaries'],
    ['Coastline', 'Coastline'], ['Climate', 'Climate'], ['Terrain', 'Terrain'], ['Elevation', 'Elevation'],
    ['Major rivers', 'Major rivers (by length in km)'], ['Major lakes', 'Major lakes (area sq km)'],
    ['Natural resources', 'Natural resources'], ['Natural hazards', 'Natural hazards'], ['Geography note', 'Geography - note'],
  ]],
  ['People and society', 'People and Society', [
    ['Population', 'Population'], ['Nationality', 'Nationality'], ['Ethnic groups', 'Ethnic groups'], ['Languages', 'Languages'],
    ['Religions', 'Religions'], ['Median age', 'Median age'], ['Population growth', 'Population growth rate'],
    ['Urbanization', 'Urbanization'], ['Major cities', 'Major urban areas - population'],
    ['Life expectancy', 'Life expectancy at birth'], ['Literacy', 'Literacy'],
  ]],
  ['Government', 'Government', [
    ['Government type', 'Government type'], ['Capital', 'Capital'], ['Leaders', 'Executive branch'], ['Independence', 'Independence'],
    ['National holiday', 'National holiday'], ['Constitution', 'Constitution'], ['Legislature', 'Legislative branch'],
    ['Administrative divisions', 'Administrative divisions'], ['Flag', 'Flag'], ['National symbols', 'National symbol(s)'],
    ['National colours', 'National color(s)'], ['National anthem', 'National anthem(s)'], ['World Heritage', 'National heritage'],
  ]],
  ['Economy', 'Economy', [
    ['Overview', 'Economic overview'], ['GDP (PPP)', 'Real GDP (purchasing power parity)'],
    ['GDP per person (PPP)', 'Real GDP per capita'], ['GDP (official rate)', 'GDP (official exchange rate)'],
    ['Growth', 'Real GDP growth rate'], ['Inflation', 'Inflation rate (consumer prices)'], ['Unemployment', 'Unemployment rate'],
    ['Farm products', 'Agricultural products'], ['Industries', 'Industries'], ['Exports', 'Exports - commodities'],
    ['Export partners', 'Exports - partners'], ['Imports', 'Imports - commodities'], ['Exchange rates', 'Exchange rates'],
  ]],
  ['Energy and environment', null, [
    ['Electricity access', 'Electricity access', 'Energy'], ['Power sources', 'Electricity generation sources', 'Energy'],
    ['Environmental issues', 'Environmental issues', 'Environment'], ['Climate', 'Climate', 'Environment'],
  ]],
  ['Communications and transport', null, [
    ['Internet users', 'Internet users', 'Communications'], ['Mobile phones', 'Telephones - mobile cellular', 'Communications'],
    ['Broadcast media', 'Broadcast media', 'Communications'], ['Airports', 'Airports', 'Transportation'],
    ['Railways', 'Railways', 'Transportation'], ['Ports', 'Ports', 'Transportation'],
  ]],
  ['Space', 'Space', [
    ['Space agency', 'Space agency/agencies'], ['Launch sites', 'Space launch site(s)'], ['Programme', 'Space program overview'],
    ['Milestones', 'Key space-program milestones'],
  ]],
];

function buildSections(doc) {
  const out = [];
  for (const [title, defaultSection, fields] of SECTIONS) {
    const items = [];
    for (const [label, field, section = defaultSection] of fields) {
      const text = fieldText(doc?.[section]?.[field]);
      if (text) items.push({ label, text });
    }
    if (items.length) out.push({ title, items });
  }
  return out;
}

function buildInfobox(doc) {
  const rows = [
    ['Capital', get(doc, 'Government', 'Capital', 'name')],
    ['Government', get(doc, 'Government', 'Government type')],
    ['Head of state', get(doc, 'Government', 'Executive branch', 'chief of state')],
    ['Head of government', get(doc, 'Government', 'Executive branch', 'head of government')],
    ['Independence', get(doc, 'Government', 'Independence')],
    ['National holiday', get(doc, 'Government', 'National holiday')],
    ['Area', get(doc, 'Geography', 'Area', 'total ') || get(doc, 'Geography', 'Area', 'total')],
    ['Population', get(doc, 'People and Society', 'Population', 'total')],
    ['People', get(doc, 'People and Society', 'Nationality', 'noun')],
    ['Median age', get(doc, 'People and Society', 'Median age', 'total')],
    ['Life expectancy', get(doc, 'People and Society', 'Life expectancy at birth', 'total population')],
    ['GDP (PPP)', firstYear(doc, 'Economy', 'Real GDP (purchasing power parity)')],
    ['GDP per person', firstYear(doc, 'Economy', 'Real GDP per capita')],
    ['Internet domain', get(doc, 'Communications', 'Internet country code')],
  ];
  // Some countries have one person as head of state and of government: show them once.
  if (rows[2][1] && rows[2][1] === rows[3][1]) rows[3][1] = '';
  return rows
    .map(([label, value]) => ({ label, value: capLines(clip(value.split('\n')[0], 220)) }))
    .filter((r) => r.value && !/^NA\b/.test(r.value) && r.value.toLowerCase() !== 'none');
}

function firstYear(doc, section, field) {
  const v = doc?.[section]?.[field];
  if (!v) return '';
  const key = Object.keys(v).find(isYearKey);
  return key && v[key]?.text ? toText(v[key].text) : '';
}

/** "Did you know?" lines taken straight from the Factbook text. */
function buildFacts(doc, name) {
  const facts = [];
  const add = (lead, text) => {
    const t = capLines(clip(text.replace(/\s+/g, ' ').trim(), 300));
    if (t && !/^(NA|none)\b/i.test(t)) facts.push({ lead, text: t });
  };
  const etym = get(doc, 'Government', 'Country name', 'etymology');
  if (etym) add('Where the name comes from', etym);
  const high = get(doc, 'Geography', 'Elevation', 'highest point');
  if (high) add('Highest point', high);
  const low = get(doc, 'Geography', 'Elevation', 'lowest point');
  if (low && !/^(Atlantic|Pacific|Indian|Arctic|Caribbean|Mediterranean)\b/.test(low) && !/\b0 m$/.test(low)) add('Lowest point', low);
  const rivers = get(doc, 'Geography', 'Major rivers (by length in km)');
  if (rivers) add('Longest river', firstItem(rivers).replace(/\s*\[[sm]\]/g, '').replace(/ river (source|mouth)\b/g, ''));
  const coast = get(doc, 'Geography', 'Coastline');
  if (/^0 km/.test(coast)) add('No coastline', `${name} is landlocked: it has no sea coast at all.`);
  const compare = get(doc, 'Geography', 'Area - comparative');
  if (compare) add('Size compared', compare.split('\n')[0]);
  const note = get(doc, 'Geography', 'Geography - note');
  if (note) add('Geography', note.replace(/^note \d+:\s*/i, '').split('\n')[0]);
  const city = get(doc, 'People and Society', 'Major urban areas - population');
  const top = city && city.replace(/\s*\(\d{4}\)\s*$/, '').split(/,\s(?=\d)/)[0];
  const m = top && top.match(/^([\d.,]+(?: million| thousand)?)\s+(.+?)(\s*\(capital\))?$/i);
  if (m) {
    const place = m[2].replace(/[A-Z][A-Z'’.-]+/g, (w) => (w.length > 1 ? w[0] + w.slice(1).toLowerCase() : w));
    add('Biggest city', `${place}${m[3] ? ' (the capital)' : ''}, about ${m[1]} people`);
  }
  const symbols = get(doc, 'Government', 'National symbol(s)');
  if (symbols) add('National symbols', symbols);
  const colours = get(doc, 'Government', 'National color(s)');
  if (colours) add('National colours', colours);
  const anthem = get(doc, 'Government', 'National anthem(s)', 'title');
  const anthemNote = get(doc, 'Government', 'National anthem(s)', 'history');
  if (anthem) add('National anthem', anthemNote ? `${anthem}. ${capFirst(anthemNote)}` : anthem);
  const heritage = get(doc, 'Government', 'National heritage', 'total World Heritage Sites');
  if (heritage && !/^0\b/.test(heritage)) add('World Heritage Sites', heritage);
  const capitalName = get(doc, 'Government', 'Capital', 'etymology');
  if (capitalName) add('The capital’s name', capitalName);
  const median = get(doc, 'People and Society', 'Median age', 'total');
  if (median) add('Median age', noEst(median));
  const milestones = get(doc, 'Space', 'Key space-program milestones');
  if (milestones) add('In space', milestones.split('\n').filter(Boolean)[0]);
  return facts;
}

// ---------- Matching Factbook files to country codes ----------
const countries = JSON.parse(readFileSync(countriesPath, 'utf8'));
const byTld = new Map();
const byName = new Map();
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
for (const c of countries) {
  for (const t of c.tld ?? []) if (!byTld.has(t)) byTld.set(t, c);
  for (const n of [c.name.common, c.name.official, ...(c.altSpellings ?? [])]) byName.set(norm(n), c);
}
// Factbook names that differ from every spelling in the countries dataset.
const NAME_FIXES = { burma: 'MMR', czechia: 'CZE', 'turkey(turkiye)': 'TUR', 'turkiye': 'TUR', holysee: 'VAT', curacao: 'CUW', virginislands: 'VIR' };

function matchCountry(doc) {
  const tldText = get(doc, 'Communications', 'Internet country code');
  const tld = (tldText.match(/\.[a-z]{2}\b/) ?? [])[0];
  const short = get(doc, 'Government', 'Country name', 'conventional short form');
  const long = get(doc, 'Government', 'Country name', 'conventional long form');
  const byFix = NAME_FIXES[norm(short)];
  if (byFix) return countries.find((c) => c.cca3 === byFix);
  for (const n of [short, long]) {
    const hit = n && byName.get(norm(n));
    if (hit) return hit;
  }
  return tld ? byTld.get(tld) : undefined;
}

const usable = (t) => (t && !/^(none|NA)$/i.test(t) ? t.split(/;\s*note\b/i)[0].trim() : '');

// ---------- Main ----------
const root = resolve(import.meta.dirname, '..');
const out = join(root, 'public', 'data', 'encyclopedia');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

let updated = '';
try {
  updated = execFileSync('git', ['-C', factbookDir, 'log', '-1', '--format=%cs'], { encoding: 'utf8' }).trim();
} catch {
  updated = '';
}

const SKIP_DIRS = new Set(['meta', 'oceans', 'world', '.git', 'node_modules']);
const written = new Map();
const unmatched = [];
for (const dir of readdirSync(factbookDir, { withFileTypes: true })) {
  if (!dir.isDirectory() || SKIP_DIRS.has(dir.name)) continue;
  for (const file of readdirSync(join(factbookDir, dir.name))) {
    if (!/^[a-z]{2}\.json$/.test(file)) continue;
    const doc = JSON.parse(readFileSync(join(factbookDir, dir.name, file), 'utf8'));
    const country = matchCountry(doc);
    const shortName = get(doc, 'Government', 'Country name', 'conventional short form');
    if (!country) {
      unmatched.push(`${dir.name}/${file} ${shortName}`);
      continue;
    }
    const code = country.cca3;
    const background = toText(doc?.Introduction?.Background?.text ?? '').split(/\n\n+/).filter(Boolean);
    const record = {
      code,
      name: country.name.common,
      longName: usable(get(doc, 'Government', 'Country name', 'conventional long form')) || country.name.official,
      localName: usable(get(doc, 'Government', 'Country name', 'local short form')),
      summary: background,
      infobox: buildInfobox(doc),
      sections: buildSections(doc),
      facts: buildFacts(doc, country.name.common),
      source: { name: 'The World Factbook', file: `${dir.name}/${file}`, updated },
    };
    // Some codes appear twice (e.g. a territory filed under two regions): keep the longer one.
    const prev = written.get(code);
    if (prev && JSON.stringify(prev).length >= JSON.stringify(record).length) continue;
    written.set(code, record);
  }
}

for (const [code, record] of written) writeFileSync(join(out, `${code}.json`), JSON.stringify(record));
writeFileSync(join(out, 'index.json'), JSON.stringify({ updated, codes: [...written.keys()].sort() }));
console.log(`Wrote ${written.size} articles to public/data/encyclopedia/ (Factbook data from ${updated || 'unknown date'})`);
if (unmatched.length) console.log(`No country code for ${unmatched.length}: ${unmatched.join(', ')}`);
