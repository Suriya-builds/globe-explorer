#!/usr/bin/env node
/**
 * Builds an offline data snapshot for the "demo" build (npm run build:demo).
 *
 * Why: some places the app is hosted (like a sandboxed preview page) block
 * calls to other websites, so the live REST Countries API can't be reached.
 * The demo build reads this snapshot instead, in the same shape as the API.
 *
 * Inputs (download them first, see README "Demo build"):
 *   1. countries.json from github.com/mledoze/countries  (the dataset REST Countries is built on)
 *   2. ne_50m_admin_0_countries.geojson from Natural Earth (for population estimates)
 *
 * Flags are emoji here (no image files), and only the fields the app uses are
 * kept, so the output is small and contains nothing but plain data.
 *
 * Usage: node scripts/make-demo-data.mjs <countries.json> <ne_50m.geojson>
 * Output: public-demo/ (the favicon, the Earth textures, the encyclopedia articles, a trimmed copy of
 * the shapes, and data/countries-snapshot.json)
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [countriesPath, popPath] = process.argv.slice(2);
if (!countriesPath || !popPath) {
  console.error('Usage: node scripts/make-demo-data.mjs <countries.json> <ne_50m.geojson>');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const out = join(root, 'public-demo');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'data'), { recursive: true });
cpSync(join(root, 'public', 'favicon.svg'), join(out, 'favicon.svg'));
cpSync(join(root, 'public', 'textures'), join(out, 'textures'), { recursive: true });
cpSync(join(root, 'public', 'data', 'encyclopedia'), join(out, 'data', 'encyclopedia'), { recursive: true });

// Shapes: keep only the properties the app reads, and coordinates as numbers.
const KEEP = ['ADMIN', 'NAME', 'ISO_A3', 'ISO_A3_EH', 'ADM0_A3', 'CONTINENT'];
const text = (v) => (typeof v === 'string' ? v.replace(/[<>]/g, '') : undefined);
const nums = (v) => (Array.isArray(v) ? v.map(nums) : Number(v));
const shapes = JSON.parse(readFileSync(join(root, 'public', 'data', 'countries.geojson'), 'utf8'));
const trimmed = {
  type: 'FeatureCollection',
  features: shapes.features.map((f) => ({
    type: 'Feature',
    properties: Object.fromEntries(KEEP.map((k) => [k, text(f.properties[k])]).filter(([, v]) => v !== undefined)),
    geometry: { type: f.geometry.type === 'MultiPolygon' ? 'MultiPolygon' : 'Polygon', coordinates: nums(f.geometry.coordinates) },
  })),
};
writeFileSync(join(out, 'data', 'countries.geojson'), JSON.stringify(trimmed));

// Population estimates by 3-letter code from Natural Earth.
const population = new Map();
for (const f of JSON.parse(readFileSync(popPath, 'utf8')).features) {
  const p = f.properties;
  const code = [p.ISO_A3, p.ISO_A3_EH, p.ADM0_A3].find((c) => c && c !== '-99');
  if (code && p.POP_EST > 0 && !population.has(code)) population.set(code, p.POP_EST);
}
population.set('UNK', population.get('KOS') ?? population.get('UNK')); // Kosovo

const countries = JSON.parse(readFileSync(countriesPath, 'utf8'));
const strings = (list) => (list ?? []).map(text).filter(Boolean);
const textValues = (obj) => Object.fromEntries(Object.entries(obj ?? {}).map(([k, v]) => [k, text(v)]));
// Flag emoji: two "regional indicator" letters made from the 2-letter code.
const flagEmoji = (cca2) =>
  /^[A-Z]{2}$/.test(cca2 ?? '') ? String.fromCodePoint(...[...cca2].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : null;

const snapshot = countries.map((c) => {
  const emoji = flagEmoji(c.cca2);
  return {
    cca3: c.cca3,
    name: { common: text(c.name.common), official: text(c.name.official) },
    flags: emoji ? { emoji, alt: `Flag of ${text(c.name.common)}` } : null,
    capital: strings(c.capital),
    population: population.get(c.cca3) ?? null,
    region: text(c.region) ?? '',
    subregion: text(c.subregion) ?? '',
    languages: textValues(c.languages),
    latlng: (c.latlng ?? []).map(Number),
    area: typeof c.area === 'number' ? c.area : null,
    currencies: Object.fromEntries(
      Object.entries(c.currencies ?? {}).map(([k, v]) => [k, { name: text(v?.name), symbol: text(v?.symbol) }]),
    ),
    borders: (c.borders ?? []).filter((b) => /^[A-Z]{3}$/.test(b)),
  };
});

writeFileSync(join(out, 'data', 'countries-snapshot.json'), JSON.stringify(snapshot));
console.log(`Wrote ${snapshot.length} countries (${snapshot.filter((c) => c.population).length} with population) and ${trimmed.features.length} shapes to public-demo/`);
