import { MASTERY_COLORS, masteryColor } from './mastery';
/**
 * How countries are coloured on the globe. Three modes:
 *   - "satellite":  no colour, the real Earth shows through (only borders drawn)
 *   - "region":     one colour per continent/region
 *   - "population": darker -> brighter as population grows (log scale)
 */

export const COLOR_MODES = {
  satellite: 'Satellite',
  region: 'Region',
  population: 'Population',
  mastery: 'Mastery',
};

export const QUIZ_RIGHT_COLOR = '#2fd99b';
export const QUIZ_WRONG_COLOR = '#f0384a';

export const REGION_COLORS = {
  Africa: '#f59e0b',
  Americas: '#ef4444',
  Asia: '#22c55e',
  Europe: '#3b82f6',
  Oceania: '#a855f7',
  Antarctic: '#e2e8f0',
};

export const UNKNOWN_COLOR = '#64748b';
export const HOVER_COLOR = '#ffc83d';
export const SELECTED_COLOR = '#ff6fb5';

// Population scale endpoints (people) and colours.
export const POPULATION_MIN = 1e5;
export const POPULATION_MAX = 1.5e9;
const LOW = [30, 58, 138]; // deep blue
const HIGH = [94, 234, 212]; // bright teal

function toHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** Maps a population to a colour between LOW and HIGH on a log scale. */
export function populationColor(population) {
  if (typeof population !== 'number' || population <= 0) return UNKNOWN_COLOR;
  const min = Math.log10(POPULATION_MIN);
  const max = Math.log10(POPULATION_MAX);
  const t = Math.min(1, Math.max(0, (Math.log10(population) - min) / (max - min)));
  return toHex(LOW.map((low, i) => low + (HIGH[i] - low) * t));
}

export function regionColor(region) {
  return REGION_COLORS[region] ?? UNKNOWN_COLOR;
}

/** Colour for one country entry (or undefined entry) in the given mode. */
export function countryColor(entry, mode, masteryEntry) {
  if (mode === 'mastery') return masteryColor(masteryEntry);
  if (!entry) return UNKNOWN_COLOR;
  return mode === 'population' ? populationColor(entry.population) : regionColor(entry.region);
}

/** Adds transparency to a #rrggbb colour: withAlpha('#ff0000', 0.5) -> 'rgba(255, 0, 0, 0.5)' */
export function withAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Legend rows for the current mode. */
export function legendFor(mode) {
  if (mode === 'satellite') return [];
  if (mode === 'mastery') {
    return [
      { label: 'Not met', color: masteryColor(null) },
      { label: 'Learning', color: MASTERY_COLORS[1] },
      { label: 'Good', color: MASTERY_COLORS[3] },
      { label: 'Strong', color: MASTERY_COLORS[4] },
      { label: 'Mastered', color: MASTERY_COLORS[5] },
    ];
  }
  if (mode === 'population') {
    return [1e5, 1e6, 1e7, 1e8, 1e9].map((p) => ({
      label: p >= 1e9 ? '1B+' : p >= 1e6 ? `${p / 1e6}M` : `${p / 1e3}K`,
      color: populationColor(p),
    }));
  }
  return Object.entries(REGION_COLORS).map(([label, color]) => ({ label, color }));
}
