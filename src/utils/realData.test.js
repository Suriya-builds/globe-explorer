import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getFeatureCenter, getFeatureCode } from './countryCodes';
import { buildCountryIndex } from './countryIndex';

// Checks against the real shapes file that ships in public/data.
const file = resolve(process.cwd(), 'public/data/countries.geojson');
const { features } = JSON.parse(readFileSync(file, 'utf8'));

describe('bundled countries.geojson', () => {
  it('has the expected number of shapes', () => {
    expect(features.length).toBe(177);
  });
  it('every shape gets a valid, unique 3-letter code', () => {
    const codes = features.map(getFeatureCode);
    expect(codes.every((c) => /^[A-Z]{3}$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toEqual(expect.arrayContaining(['IND', 'FRA', 'NOR', 'UNK', 'USA', 'CHN', 'BRA']));
  });
  it('every shape has a centre on the globe', () => {
    for (const f of features) {
      const c = getFeatureCenter(f);
      expect(c.lat).toBeGreaterThanOrEqual(-90);
      expect(c.lat).toBeLessThanOrEqual(90);
      expect(c.lng).toBeGreaterThanOrEqual(-180);
      expect(c.lng).toBeLessThanOrEqual(180);
    }
  });
  it('builds an index entry for every shape even without API data', () => {
    expect(buildCountryIndex(features, []).size).toBe(177);
  });
});

describe('question pools on the live site data', async () => {
  const { makeGame, rememberAsked, MODE_ORDER, GAME_MODES } = await import('./game');
  const { outlineMap } = await import('./outline');
  const snapshot = JSON.parse(readFileSync(resolve(process.cwd(), 'snapshot/countries-snapshot.json'), 'utf8'));
  const siteShapes = JSON.parse(readFileSync(resolve(process.cwd(), 'snapshot/countries.geojson'), 'utf8')).features;
  const entries = [...buildCountryIndex(siteShapes, snapshot).values()];
  const shapes = outlineMap(siteShapes);

  // Plays many games of one mode in a row, remembering what was asked, and
  // returns every subject in order.
  function playMany(mode, games, seed = 1) {
    let recent = {};
    const asked = [];
    let s = seed;
    const rng = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let g = 0; g < games; g++) {
      const qs = makeGame(mode, entries, rng, { shapes, recent }).slice(0, GAME_MODES[mode].blitz ? 20 : undefined);
      const results = qs.map((q) => ({ kind: q.mode, subject: q.subject ?? q.answer }));
      asked.push(...results.map((r) => r.subject));
      recent = rememberAsked(recent, results);
    }
    return asked;
  }

  it('every game has at least 50 different countries to ask about', () => {
    for (const mode of MODE_ORDER) {
      const seen = new Set(playMany(mode, 30));
      expect(seen.size, mode).toBeGreaterThanOrEqual(50);
    }
  });

  it('no country comes back in the same game until the pool runs out, game after game', () => {
    for (const mode of MODE_ORDER) {
      const asked = playMany(mode, 5);
      // five games in a row: 50 questions (100 in Map Blitz), all about different countries
      expect(new Set(asked).size, mode).toBe(asked.length);
    }
  });
});
