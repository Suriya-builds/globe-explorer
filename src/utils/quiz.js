/**
 * Quiz questions built from the country data. Pure functions: pass a random
 * number generator (rng) so tests can use a seeded one.
 */

export const QUIZ_MODES = {
  flags: { label: 'Flags', blurb: 'Name the country from its flag' },
  capitals: { label: 'Capitals', blurb: 'Pick the right capital city' },
  find: { label: 'Find it', blurb: 'Tap the country on the globe' },
  population: { label: 'Bigger crowd', blurb: 'Which country has more people?' },
};

export const ROUND_LENGTH = 10;
const MIN_POPULATION = 250_000; // leaves out tiny territories few people would know

/** Small seeded random generator (mulberry32), for tests and repeatable rounds. */
export function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Puts the countries a player hasn't been asked about recently first (in a
 * random order), then the ones they have, oldest first. `recent` is a list of
 * country codes, oldest first, so a long pool is worked through before any
 * country comes back.
 */
export function freshFirst(pool, rng = Math.random, recent = [], review = []) {
  if (review?.length) {
    // countries due for review (ones the player missed) come first, then the usual order
    const byCode = new Map(pool.map((e) => [e.code, e]));
    const first = [...new Set(review)].map((c) => byCode.get(c)).filter(Boolean);
    const skip = new Set(first.map((e) => e.code));
    return [...first, ...freshFirst(pool.filter((e) => !skip.has(e.code)), rng, recent)];
  }
  if (!recent?.length) return shuffle(pool, rng);
  const seenAt = new Map(recent.map((code, i) => [code, i]));
  const unseen = shuffle(pool.filter((e) => !seenAt.has(e.code)), rng);
  const seen = pool.filter((e) => seenAt.has(e.code)).sort((a, b) => seenAt.get(a.code) - seenAt.get(b.code));
  return [...unseen, ...seen];
}

const hasFlag = (e) => Boolean(e.flag?.emoji || e.flag?.svg || e.flag?.png);

/** The countries that can be asked about in a mode. */
export function quizPool(entries, mode) {
  const known = entries.filter((e) => e.hasDetails && e.name && e.population >= MIN_POPULATION);
  switch (mode) {
    case 'flags':
      return known.filter(hasFlag);
    case 'capitals':
      return known.filter((e) => e.capital?.[0]);
    case 'find':
      return known.filter((e) => e.hasShape);
    case 'population':
      return known;
    default:
      return [];
  }
}

/** Picks n distractors, preferring the same region so questions aren't too easy. */
function distractors(answer, pool, n, rng, distinct = (e) => e.code) {
  const seen = new Set([distinct(answer)]);
  const out = [];
  const sameRegion = shuffle(pool.filter((e) => e.region === answer.region), rng);
  const others = shuffle(pool.filter((e) => e.region !== answer.region), rng);
  for (const e of [...sameRegion, ...others]) {
    if (out.length >= n) break;
    const key = distinct(e);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}

const option = (e, label = e.name) => ({ code: e.code, label });

function makeQuestion(mode, answer, pool, rng, reverse = false) {
  if (mode === 'flags' && reverse) {
    // The other way round: a country's name and four flags to pick from.
    const opts = shuffle([answer, ...distractors(answer, pool, 3, rng, (e) => e.name)], rng);
    return {
      mode,
      answer: answer.code,
      reverse: true,
      prompt: `Which flag belongs to ${answer.name}?`,
      options: opts.map((e, i) => ({ code: e.code, label: `Flag ${i + 1}`, flag: e.flag, flagOnly: true })),
    };
  }
  if (mode === 'capitals' && reverse) {
    // The other way round: a capital city and four countries.
    const opts = shuffle([answer, ...distractors(answer, pool, 3, rng, (e) => e.name)], rng);
    return {
      mode,
      answer: answer.code,
      reverse: true,
      prompt: `${answer.capital[0]} is the capital of which country?`,
      options: opts.map((e) => option(e)),
    };
  }
  if (mode === 'flags') {
    const opts = shuffle([answer, ...distractors(answer, pool, 3, rng, (e) => e.name)], rng);
    return { mode, answer: answer.code, prompt: 'Which country has this flag?', flag: answer.flag, options: opts.map((e) => option(e)) };
  }
  if (mode === 'capitals') {
    const opts = shuffle([answer, ...distractors(answer, pool, 3, rng, (e) => e.capital?.[0])], rng);
    return {
      mode,
      answer: answer.code,
      prompt: `What is the capital of ${answer.name}?`,
      flag: answer.flag,
      options: opts.map((e) => option(e, e.capital[0])),
    };
  }
  if (mode === 'find') {
    return { mode, answer: answer.code, prompt: `Find ${answer.name} on the globe`, flag: answer.flag, options: [] };
  }
  // population: two countries whose populations differ by at least 10%
  const rivals = shuffle(pool, rng).filter(
    (e) => e.code !== answer.code && Math.abs(e.population - answer.population) / Math.max(e.population, answer.population) >= 0.1,
  );
  const other = rivals.find((e) => e.region === answer.region) ?? rivals[0];
  if (!other) return null;
  const pair = shuffle([answer, other], rng);
  const bigger = answer.population > other.population ? answer : other;
  return {
    mode,
    answer: bigger.code,
    prompt: 'Which country has more people?',
    options: pair.map((e) => ({ ...option(e), flag: e.flag })),
  };
}

/**
 * A round of up to ROUND_LENGTH questions, each about a different country.
 * Countries in `recent` (codes, oldest first) come last, so the same ones
 * don't keep coming back. With `variety`, every third Capital Rush question
 * and every fourth Flag Frenzy question is asked the other way round.
 */
export function makeRound(mode, entries, rng = Math.random, length = ROUND_LENGTH, { recent = [], variety = true, review = [] } = {}) {
  const pool = quizPool(entries, mode);
  const round = [];
  for (const answer of freshFirst(pool, rng, recent, review)) {
    if (round.length >= length) break;
    const n = round.length;
    const reverse = variety && ((mode === 'capitals' && n % 3 === 2) || (mode === 'flags' && n % 4 === 3));
    const q = makeQuestion(mode, answer, pool, rng, reverse);
    if (q && (mode === 'find' || mode === 'population' || q.options.length >= 2)) round.push({ ...q, id: `${mode}-${round.length}` });
  }
  return round;
}

/** A short line after the round, by score. */
export function verdict(score, total) {
  if (!total) return '';
  const r = score / total;
  if (r === 1) return 'Perfect round. Geography genius!';
  if (r >= 0.8) return 'Brilliant, you know the world well.';
  if (r >= 0.5) return 'Solid. Another round?';
  return 'Good practice. Explore the globe and try again.';
}
