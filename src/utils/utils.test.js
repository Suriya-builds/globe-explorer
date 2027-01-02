import { describe, expect, it } from 'vitest';
import { getFeatureCenter, getFeatureCode, getFeatureName } from './countryCodes';
import { buildCountryIndex } from './countryIndex';
import { formatArea, formatCompact, formatCurrencies, formatList, formatNumber, shortText } from './format';
import { normalize, searchCountries } from './search';
import { countryColor, legendFor, populationColor, regionColor, REGION_COLORS, UNKNOWN_COLOR, withAlpha } from './colors';
import { countryLabelHtml, escapeHtml } from './html';
import { apiCountries, features } from '../test/fixtures';

const byName = (name) => features.find((f) => f.properties.ADMIN === name);

describe('countryCodes', () => {
  it('reads the ISO code', () => {
    expect(getFeatureCode(byName('India'))).toBe('IND');
  });
  it('falls back to ADM0_A3 when ISO_A3 is -99 (France)', () => {
    expect(getFeatureCode(byName('France'))).toBe('FRA');
  });
  it('maps Kosovo to the REST Countries code UNK', () => {
    expect(getFeatureCode(byName('Kosovo'))).toBe('UNK');
  });
  it('returns null when there is no usable code', () => {
    expect(getFeatureCode({ properties: { ISO_A3: '-99', ADM0_A3: '-99' } })).toBeNull();
    expect(getFeatureCode(null)).toBeNull();
  });
  it('gets a display name with fallbacks', () => {
    expect(getFeatureName(byName('India'))).toBe('India');
    expect(getFeatureName({ properties: { NAME: 'X' } })).toBe('X');
    expect(getFeatureName({})).toBe('Unknown territory');
  });
  it('finds the centre of the largest polygon', () => {
    // France's mainland square (-4..6, 42..52) is bigger than French Guiana's
    expect(getFeatureCenter(byName('France'))).toEqual({ lat: 47, lng: 1 });
    expect(getFeatureCenter(byName('India'))).toEqual({ lat: 20, lng: 80 });
    expect(getFeatureCenter({ geometry: { type: 'Point', coordinates: [0, 0] } })).toBeNull();
    expect(getFeatureCenter({})).toBeNull();
  });
});

describe('buildCountryIndex', () => {
  const index = buildCountryIndex(features, apiCountries);

  it('merges API data with globe shapes', () => {
    const india = index.get('IND');
    expect(india).toMatchObject({
      name: 'India', officialName: 'Republic of India', capital: ['New Delhi'],
      region: 'Asia', hasShape: true, hasDetails: true, center: { lat: 20, lng: 77 },
    });
    expect(india.languages).toEqual(['English', 'Hindi', 'Tamil']);
  });
  it('keeps API-only countries (no shape) so they can be searched', () => {
    expect(index.get('SGP')).toMatchObject({ hasShape: false, hasDetails: true, center: { lat: 1.37, lng: 103.8 } });
  });
  it('adds shape-only territories with a computed centre', () => {
    expect(index.get('SOL')).toMatchObject({ name: 'Somaliland', hasShape: true, hasDetails: false, region: 'Africa' });
    expect(index.get('SOL').center).toEqual({ lat: 9.5, lng: 44.5 });
  });
  it('works when the API failed (no API data)', () => {
    const shapesOnly = buildCountryIndex(features, []);
    expect(shapesOnly.get('IND')).toMatchObject({ hasDetails: false, hasShape: true, center: { lat: 20, lng: 80 } });
    expect(shapesOnly.size).toBe(5);
  });
  it('ignores bad API rows and handles defaults', () => {
    const idx = buildCountryIndex([], [{ name: { common: 'No code' } }, { cca3: 'XXX' }]);
    expect(idx.size).toBe(1);
    expect(idx.get('XXX')).toMatchObject({ name: 'XXX', population: null, center: null, languages: [] });
    expect(buildCountryIndex().size).toBe(0);
  });
});

describe('format', () => {
  it('formats numbers', () => {
    expect(formatNumber(1417492000)).toBe('1,417,492,000');
    expect(formatNumber(null)).toBe('—');
    expect(formatNumber(NaN)).toBe('—');
  });
  it('formats compact numbers', () => {
    expect(formatCompact(1417492000)).toBe('1.4B');
    expect(formatCompact(66351959)).toBe('66.4M');
    expect(formatCompact(undefined)).toBe('—');
  });
  it('formats areas', () => {
    expect(formatArea(3287263)).toBe('3,287,263 km²');
    expect(formatArea(0.44)).toBe('0 km²');
    expect(formatArea(null)).toBe('—');
  });
  it('formats lists', () => {
    expect(formatList(['Hindi', 'English'])).toBe('Hindi, English');
    expect(formatList([])).toBe('—');
    expect(formatList(null)).toBe('—');
    expect(formatList(['', 'A'])).toBe('A');
  });
  it('formats currencies', () => {
    expect(formatCurrencies({ INR: { name: 'Indian rupee', symbol: '₹' } })).toBe('Indian rupee (₹)');
    expect(formatCurrencies({ EUR: { name: 'Euro', symbol: '€' }, CHF: { name: 'Swiss franc' } })).toBe('Euro (€), Swiss franc');
    expect(formatCurrencies({ XYZ: null })).toBe('XYZ');
    expect(formatCurrencies(undefined)).toBe('—');
  });
});

describe('search', () => {
  const entries = [...buildCountryIndex(features, apiCountries).values()];
  const names = (q) => searchCountries(entries, q).map((e) => e.name);

  it('normalizes accents and case', () => {
    expect(normalize('  Côte D’Ivoire ')).toBe('cote d’ivoire');
    expect(normalize(null)).toBe('');
  });
  it('returns nothing for an empty query', () => {
    expect(searchCountries(entries, '   ')).toEqual([]);
  });
  it('ranks exact and prefix matches first', () => {
    expect(names('india')[0]).toBe('India');
    expect(names('ind')).toEqual(['India']);
    expect(names('pak')[0]).toBe('Pakistan');
  });
  it('matches by 3-letter code', () => {
    expect(names('sgp')).toEqual(['Singapore']);
  });
  it('matches the official name without accents', () => {
    expect(names('cote')).toEqual(['Ivory Coast']);
  });
  it('matches by capital', () => {
    expect(names('paris')).toEqual(['France']);
    expect(names('new delhi')).toEqual(['India']);
  });
  it('matches a word inside the name', () => {
    expect(names('coast')).toEqual(['Ivory Coast']);
  });
  it('respects the limit', () => {
    expect(searchCountries(entries, 'a', 2)).toHaveLength(2);
  });
  it('returns nothing when no country matches', () => {
    expect(names('zzzz')).toEqual([]);
  });
});

describe('colors', () => {
  it('colours regions', () => {
    expect(regionColor('Asia')).toBe(REGION_COLORS.Asia);
    expect(regionColor('Atlantis')).toBe(UNKNOWN_COLOR);
  });
  it('makes bigger populations brighter, clamped to the scale', () => {
    expect(populationColor(1e5)).toBe('#1e3a8a');
    expect(populationColor(1.5e9)).toBe('#5eead4');
    expect(populationColor(1e12)).toBe('#5eead4');
    expect(populationColor(10)).toBe('#1e3a8a');
    expect(populationColor(0)).toBe(UNKNOWN_COLOR);
    expect(populationColor(null)).toBe(UNKNOWN_COLOR);
    expect(populationColor(1e6)).not.toBe(populationColor(1e8));
  });
  it('picks a colour per mode', () => {
    const india = { region: 'Asia', population: 1.4e9 };
    expect(countryColor(india, 'region')).toBe(REGION_COLORS.Asia);
    expect(countryColor(india, 'population')).toBe(populationColor(1.4e9));
    expect(countryColor(undefined, 'region')).toBe(UNKNOWN_COLOR);
  });
  it('adds alpha', () => {
    expect(withAlpha('#ff8000', 0.5)).toBe('rgba(255, 128, 0, 0.5)');
  });
  it('builds legends', () => {
    expect(legendFor('region').map((l) => l.label)).toContain('Europe');
    expect(legendFor('population').map((l) => l.label)).toEqual(['100K', '1M', '10M', '100M', '1B+']);
  });
});

describe('html', () => {
  it('escapes HTML', () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe('&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
    expect(escapeHtml(undefined)).toBe('');
  });
  it('builds a safe hover label', () => {
    const html = countryLabelHtml({ name: '<b>Evil</b>', flag: { png: 'https://flagcdn.com/in.png' } }, null, '1.4B');
    expect(html).toContain('&lt;b&gt;Evil&lt;/b&gt;');
    expect(html).toContain('src="https://flagcdn.com/in.png"');
    expect(html).toContain('Population 1.4B');
  });
  it('allows plain relative flag paths from the demo build', () => {
    expect(countryLabelHtml({ name: 'India', flag: { png: 'flags/ind.svg' } })).toContain('src="flags/ind.svg"');
    expect(countryLabelHtml({ name: 'X', flag: { png: '//evil.example/x.svg' } })).not.toContain('<img');
    expect(countryLabelHtml({ name: 'X', flag: { png: '../secret.svg' } })).not.toContain('<img');
  });
  it('drops non-https flag URLs and uses the fallback name', () => {
    const html = countryLabelHtml({ flag: { png: 'javascript:alert(1)' } }, 'Somaliland');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('javascript');
    expect(countryLabelHtml(undefined, 'Somaliland')).toContain('Somaliland');
    expect(countryLabelHtml(undefined)).toContain('Unknown');
  });
});

describe('emojiToCode', () => {
  it('turns a flag emoji into its two-letter code', async () => {
    const { emojiToCode } = await import('./flagCode');
    expect(emojiToCode('🇮🇳')).toBe('IN');
    expect(emojiToCode('🇬🇲')).toBe('GM');
    expect(emojiToCode('🏳️')).toBeNull();
    expect(emojiToCode(undefined)).toBeNull();
  });
});

describe('sourceLine', () => {
  it('says how old the facts are and where the population comes from', async () => {
    const { sourceLine } = await import('./dataInfo');
    expect(sourceLine({ updated: '2026-09-11' })).toBe('Facts: The World Factbook, as of 11 September 2026. Population: REST Countries, live.');
    expect(sourceLine(null)).toBe('Population: REST Countries, live.');
  });
});

describe('shortText', () => {
  it('keeps short text as it is', () => {
    expect(shortText('Named after a river.')).toBe('Named after a river.');
  });
  it('keeps whole sentences that fit', () => {
    const text = `${'A'.repeat(80)}. ${'B'.repeat(60)}. ${'C'.repeat(80)}.`;
    expect(shortText(text, 170)).toBe(`${'A'.repeat(80)}. ${'B'.repeat(60)}.`);
  });
  it('cuts one long sentence at a word with an ellipsis', () => {
    const out = shortText('word '.repeat(60), 100);
    expect(out.length).toBeLessThanOrEqual(101);
    expect(out.endsWith('word…')).toBe(true);
  });
});
