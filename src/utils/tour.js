/**
 * World Tour: a trip round the world, one continent at a time. Each continent
 * has five legs (short games of six questions about that continent only).
 * Pass a leg with 5,000 or more to open the next one; stars for 7,000 and
 * 8,500. Finish every leg to stamp the continent; the next continent's visa
 * comes through the next day, so the whole trip takes at least six days.
 * Pure functions; the progress lives in the player's profile.
 */
import { questionsOf } from './game';

export const CONTINENTS = [
  { id: 'europe', name: 'Europe', icon: '🏰', hub: { lat: 50, lng: 12 }, color: '#2d5bff', skin: 'globe-alpine' },
  { id: 'africa', name: 'Africa', icon: '🦒', hub: { lat: 4, lng: 20 }, color: '#ff8a3d', skin: 'globe-savanna' },
  { id: 'asia', name: 'Asia', icon: '🏯', hub: { lat: 32, lng: 92 }, color: '#f0384a', skin: 'globe-jade' },
  { id: 'oceania', name: 'Oceania', icon: '🐨', hub: { lat: -24, lng: 140 }, color: '#05bfdb', skin: 'globe-reef' },
  { id: 'south-america', name: 'South America', icon: '🦜', hub: { lat: -14, lng: -60 }, color: '#2fd99b', skin: 'globe-rainforest' },
  { id: 'north-america', name: 'North America', icon: '🦅', hub: { lat: 38, lng: -98 }, color: '#a06bff', skin: 'globe-maple' },
];

export const CONTINENT_BY_ID = new Map(CONTINENTS.map((c) => [c.id, c]));

/** The gold globe for finishing the whole tour. */
export const WORLD_SKIN = 'globe-gold';

/** Which tour continent a country belongs to (the Americas split at South America). */
export function continentOf(entry) {
  switch (entry?.region) {
    case 'Europe':
      return 'europe';
    case 'Africa':
      return 'africa';
    case 'Asia':
      return 'asia';
    case 'Oceania':
      return 'oceania';
    case 'Americas':
      return entry.subregion === 'South America' ? 'south-america' : 'north-america';
    default:
      return null;
  }
}

/** The five legs of every continent: which questions, and how many of each (six in all). */
export const LEGS = [
  { name: 'Flag parade', icon: '🚩', kinds: [['flags', 6]] },
  { name: 'Capital hop', icon: '🏛️', kinds: [['capitals', 6]] },
  { name: 'Map room', icon: '📍', kinds: [['pinpoint', 6]] },
  { name: 'Shapes and sizes', icon: '🧩', kinds: [['silhouette', 3], ['higherlower', 3]] },
  { name: 'Border crossing', icon: '🛂', kinds: [['mystery', 2], ['pinpoint', 1], ['silhouette', 1], ['capitals', 1], ['flags', 1]] },
];

export const LEG_LENGTH = 6;
export const PASS_SCORE = 5000;

/** Stars for a leg's score: 1 to pass (5,000), 2 from 7,000, 3 from 8,500. */
export function starsFor(score) {
  if (score >= 8500) return 3;
  if (score >= 7000) return 2;
  if (score >= PASS_SCORE) return 1;
  return 0;
}

const legKey = (continent, leg) => `${continent}-${leg}`;

/** Tour progress from storage, with anything unknown or broken left out. */
export function cleanTour(raw) {
  const tour = { legs: {}, done: {} };
  if (!raw || typeof raw !== 'object') return tour;
  for (const c of CONTINENTS) {
    for (let leg = 1; leg <= LEGS.length; leg++) {
      const saved = raw.legs?.[legKey(c.id, leg)];
      if (saved && Number.isFinite(saved.best) && saved.best > 0) {
        const best = Math.min(10_000, Math.floor(saved.best));
        tour.legs[legKey(c.id, leg)] = { best, stars: starsFor(best) };
      }
    }
    const day = raw.done?.[c.id];
    if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) tour.done[c.id] = day;
  }
  return tour;
}

/**
 * Where the player stands, for the tour screen: each continent's state
 * ('done', 'open', 'visa' = opens tomorrow, 'locked'), its legs ('done',
 * 'open', 'locked') with best scores and stars, and totals.
 */
export function tourView(tour, today) {
  let current = null;
  const continents = CONTINENTS.map((c, i) => {
    const prev = CONTINENTS[i - 1];
    let state;
    if (tour.done[c.id]) state = 'done';
    else if (!prev) state = 'open';
    else if (!tour.done[prev.id]) state = 'locked';
    else state = tour.done[prev.id] < today ? 'open' : 'visa';
    let open = state === 'open';
    const legs = LEGS.map((leg, j) => {
      const saved = tour.legs[legKey(c.id, j + 1)];
      const passed = (saved?.stars ?? 0) > 0;
      let legState = 'locked';
      if (passed) legState = 'done';
      else if (open) {
        legState = 'open';
        open = false; // only the first unpassed leg is open
      }
      if (state === 'locked' || state === 'visa') legState = 'locked';
      return { ...leg, number: j + 1, state: legState, best: saved?.best ?? 0, stars: saved?.stars ?? 0 };
    });
    const stars = legs.reduce((s, l) => s + l.stars, 0);
    const item = { ...c, state, legs, stars, passed: legs.filter((l) => l.state === 'done').length };
    if (!current && (state === 'open' || state === 'visa')) current = item;
    return item;
  });
  const done = continents.filter((c) => c.state === 'done').length;
  return {
    continents,
    current,
    done,
    stars: continents.reduce((s, c) => s + c.stars, 0),
    maxStars: CONTINENTS.length * LEGS.length * 3,
    worldExplorer: done === CONTINENTS.length,
  };
}

/** Can this leg be flown now? */
export function canFly(tour, today, continent, leg) {
  const c = tourView(tour, today).continents.find((x) => x.id === continent);
  const l = c?.legs[leg - 1];
  return Boolean(l && (l.state === 'open' || l.state === 'done'));
}

/**
 * Saves a flown leg. Returns the new progress and what it unlocked:
 * { tour, stars, passed, continentDone (id or null), worldExplorer }.
 */
export function recordLeg(tour, { continent, leg, score, today }) {
  const key = legKey(continent, leg);
  const prev = tour.legs[key]?.best ?? 0;
  const best = Math.max(prev, Math.min(10_000, Math.round(score)));
  const legs = best > 0 ? { ...tour.legs, [key]: { best, stars: starsFor(best) } } : tour.legs;
  const stars = starsFor(score);
  let done = tour.done;
  let continentDone = null;
  if (!done[continent] && LEGS.every((_, j) => (legs[legKey(continent, j + 1)]?.stars ?? 0) > 0)) {
    done = { ...done, [continent]: today };
    continentDone = continent;
  }
  const next = { legs, done };
  const worldExplorer = Boolean(continentDone) && CONTINENTS.every((c) => next.done[c.id]);
  return { tour: next, stars, passed: stars > 0, continentDone, worldExplorer };
}

/** The countries a continent's questions can be about. */
export function continentEntries(entries, continent) {
  return entries.filter((e) => continentOf(e) === continent);
}

/**
 * The six questions of one leg, all about countries in that continent, with
 * no country asked twice. A kind that runs short (a small continent) is
 * topped up with flag and capital questions.
 */
export function makeLeg(continent, leg, entries, rng = Math.random, { shapes, recent = {}, review = [] } = {}) {
  const spec = LEGS[leg - 1];
  if (!spec || !CONTINENT_BY_ID.has(continent)) return [];
  const pool = continentEntries(entries, continent);
  const used = new Set();
  const out = [];
  const inPool = new Set(pool.map((e) => e.code));
  const due = review.filter((c) => inPool.has(c)).slice(0, 2); // a couple of missed countries from this continent come back
  const take = (kind, n) => {
    const got = questionsOf(kind, pool, rng, n + 4, shapes, recent[kind], due);
    for (const q of got) {
      if (n <= 0 || out.length >= LEG_LENGTH) break;
      const who = q.subject ?? q.answer;
      if (used.has(who) || (q.a && used.has(q.a) && kind !== 'higherlower')) continue;
      used.add(who);
      out.push(q);
      n--;
    }
  };
  for (const [kind, n] of spec.kinds) take(kind, n);
  for (const kind of ['flags', 'capitals']) if (out.length < LEG_LENGTH) take(kind, LEG_LENGTH - out.length);
  return out.map((q, i) => ({ ...q, id: `tour-${continent}-${leg}-${i}` }));
}

/** Title for a leg, as shown in the game's top bar and summary. */
export function legTitle(continent, leg) {
  const c = CONTINENT_BY_ID.get(continent);
  return c && LEGS[leg - 1] ? `${c.name} · Leg ${leg}: ${LEGS[leg - 1].name}` : 'World Tour';
}
