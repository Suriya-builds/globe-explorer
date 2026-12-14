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
