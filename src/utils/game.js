/**
 * The game: five modes, each a run of rounds that score points.
 * Pure functions only (pass an rng so tests can repeat a game).
 */
import { makeRound, quizPool, shuffle } from './quiz';
import { formatArea, formatList, formatPopulationWords } from './format';

export const MAX_SCORE = 10_000;

export const GAME_MODES = {
  pinpoint: {
    label: 'Pinpoint',
    icon: '📍',
    blurb: 'We name a country. You tap it on the globe. The closer, the more points.',
    rounds: 5,
    seconds: 30,
    onGlobe: true,
  },
  mystery: {
    label: 'Mystery Country',
    icon: '🕵️',
    blurb: 'Read the clues, then tap the country. Every extra clue costs points.',
    rounds: 5,
    seconds: 60,
    onGlobe: true,
  },
  flags: {
    label: 'Flag Frenzy',
    icon: '🚩',
    blurb: 'Name the country from its flag. Answer fast for a speed bonus.',
    rounds: 10,
    seconds: 15,
  },
  capitals: {
    label: 'Capital Rush',
    icon: '🏛️',
    blurb: 'Pick the capital city before the clock runs out.',
    rounds: 10,
    seconds: 15,
  },
  population: {
    label: 'Bigger Crowd',
    icon: '👥',
    blurb: 'Two countries. Which one has more people?',
    rounds: 10,
    seconds: 10,
  },
};

export const MODE_ORDER = ['pinpoint', 'mystery', 'flags', 'capitals', 'population'];
export const MAX_CLUES = 5;

export const roundMax = (mode) => MAX_SCORE / GAME_MODES[mode].rounds;

const toRad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in km between two {lat, lng} points. */
export function distanceKm(a, b) {
  if (!a || !b) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** Points for a tap on the globe: full marks for the right country, then less the further away. */
export function globePoints(mode, { correct, km, cluesUsed = 1 }) {
  const max = roundMax(mode);
  let points = correct ? max : km == null ? 0 : Math.round(max * 0.8 * Math.exp(-km / 1500));
  if (mode === 'mystery') points = Math.round(points * (1 - 0.15 * (Math.min(cluesUsed, MAX_CLUES) - 1)));
  return Math.max(0, points);
}

/** Points for a multiple-choice answer: half for being right, the rest for speed. */
export function choicePoints(mode, { correct, msLeft }) {
  if (!correct) return 0;
  const max = roundMax(mode);
  const limit = GAME_MODES[mode].seconds * 1000;
  const speed = Math.max(0, Math.min(1, msLeft / limit));
  return Math.round(max / 2 + (max / 2) * speed);
}

/** Letter grade for a final score. */
export function grade(total) {
  const r = total / MAX_SCORE;
  if (r >= 0.9) return { letter: 'S', line: 'World-class. You could teach geography.' };
  if (r >= 0.75) return { letter: 'A', line: 'Brilliant. You really know your world.' };
  if (r >= 0.55) return { letter: 'B', line: 'Solid run. A few more and you’ll be unstoppable.' };
  if (r >= 0.35) return { letter: 'C', line: 'Not bad. Explore the globe and come back stronger.' };
  return { letter: 'D', line: 'Every explorer starts somewhere. Go again!' };
}

/** Hides the country's name (and words built on it, like "Indian") in a clue. */
export function redact(text, entry) {
  const names = [entry.name, entry.officialName].filter(Boolean);
  let out = text;
  for (const name of names) {
    for (const word of name.split(/[\s,()'-]+/)) {
      if (word.length < 4 || /^(the|and|of|republic|kingdom|state|states|islands?|united|democratic|people's)$/i.test(word)) continue;
      const stem = word.slice(0, Math.max(4, word.length - 2)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`\\b${stem}\\p{L}*`, 'giu'), '▇▇▇');
    }
  }
  return out;
}

/** Up to five clues for a mystery country, hardest first. */
export function mysteryClues(entry) {
  const clues = [];
  if (entry.population > 0 && entry.area > 0) {
    clues.push(`About ${formatPopulationWords(entry.population)} people live here, on ${formatArea(entry.area)}.`);
  } else if (entry.population > 0) {
    clues.push(`About ${formatPopulationWords(entry.population)} people live here.`);
  }
  if (entry.languages?.length) {
    // A language named after the country ("French" for France) would give it away.
    const stem = (entry.name ?? '').slice(0, 3).toLowerCase();
    const langs = entry.languages.slice(0, 3).map((l) => (stem.length === 3 && l.toLowerCase().startsWith(stem) ? '▇▇▇' : l));
    clues.push(`People here speak ${formatList(langs)}${entry.languages.length > 3 ? ' and more' : ''}.`);
  }
  if (entry.region) clues.push(`It’s in ${/^(Americas|Antarctic)$/.test(entry.region) ? `the ${entry.region}` : entry.region}.`);
  if (entry.subregion) clues.push(`More exactly, it’s in ${entry.subregion}.`);
  if (entry.capital?.[0]) clues.push(`Its capital starts with “${entry.capital[0][0]}” and has ${entry.capital[0].replace(/\s/g, '').length} letters.`);
  return clues.slice(0, MAX_CLUES).map((c) => redact(c, entry));
}

/** The questions for one game. */
export function makeGame(mode, entries, rng = Math.random) {
  const cfg = GAME_MODES[mode];
  if (!cfg) return [];
  if (mode === 'pinpoint') return makeRound('find', entries, rng, cfg.rounds).map((q) => ({ ...q, mode }));
  if (mode === 'mystery') {
    const pool = quizPool(entries, 'find').filter((e) => e.region && e.languages?.length && e.capital?.[0] && e.area > 0);
    return shuffle(pool, rng)
      .slice(0, cfg.rounds)
      .map((e, i) => ({ id: `mystery-${i}`, mode, answer: e.code, prompt: 'Which country is this?', clues: mysteryClues(e), options: [] }));
  }
  return makeRound(mode, entries, rng, cfg.rounds);
}
