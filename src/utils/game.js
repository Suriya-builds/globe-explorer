/**
 * The game: five modes, each a run of rounds that score points.
 * Pure functions only (pass an rng so tests can repeat a game).
 */
import { freshFirst, makeRound, quizPool, seededRng } from './quiz';
import { formatArea, formatList, formatPopulationWords } from './format';

export const MAX_SCORE = 10_000;

/**
 * Kinds of question. A game is a run of questions of one kind, except the
 * daily trip, which mixes them. `seconds` is the time for one question.
 */
export const KINDS = {
  pinpoint: { seconds: 30, onGlobe: true },
  mystery: { seconds: 60, onGlobe: true },
  silhouette: { seconds: 20 },
  flags: { seconds: 15 },
  capitals: { seconds: 15 },
  higherlower: { seconds: 10 },
};

export const GAME_MODES = {
  pinpoint: {
    label: 'Pinpoint',
    icon: '📍',
    color: 'blue',
    blurb: 'We name a country, you tap it on the globe. Closer taps score more.',
    rounds: 5,
    seconds: 30,
    onGlobe: true,
  },
  silhouette: {
    label: 'Shape Shifter',
    icon: '🧩',
    color: 'mint',
    blurb: 'Name the country from its outline alone.',
    rounds: 8,
    seconds: 20,
  },
  flags: {
    label: 'Flag Frenzy',
    icon: '🚩',
    color: 'red',
    blurb: 'Name the country from its flag. Fast answers earn a speed bonus.',
    rounds: 10,
    seconds: 15,
  },
  higherlower: {
    label: 'Higher or Lower',
    icon: '📈',
    color: 'sun',
    blurb: 'More people or fewer? Bigger or smaller? Keep the chain going.',
    rounds: 10,
    seconds: 10,
  },
  capitals: {
    label: 'Capital Rush',
    icon: '🏛️',
    color: 'pink',
    blurb: 'Pick the capital city before the clock runs out.',
    rounds: 10,
    seconds: 15,
  },
  mystery: {
    label: 'Mystery Country',
    icon: '🕵️',
    color: 'violet',
    blurb: 'Read the clues, then tap the country. Every extra clue costs points.',
    rounds: 5,
    seconds: 60,
    onGlobe: true,
  },
  blitz: {
    label: 'Map Blitz',
    icon: '⚡',
    color: 'orange',
    blurb: 'One minute. Find as many countries on the globe as you can.',
    rounds: 20, // points per find = 10,000 / 20; you can find more than 20
    seconds: 60,
    onGlobe: true,
    blitz: true,
  },
  daily: {
    label: 'Daily trip',
    icon: '🗓️',
    color: 'blue',
    blurb: 'Six mixed rounds, the same for everyone today.',
    rounds: 6,
    seconds: 0, // each round uses its own kind's time
    daily: true,
    mixed: true,
  },
  tour: {
    label: 'World Tour',
    icon: '✈️',
    color: 'sun',
    blurb: 'Fly round the world, one continent at a time.',
    rounds: 6, // every leg of the tour is six questions
    seconds: 0,
    tour: true,
    mixed: true,
  },
};

/** The games on the menu, in order (the daily trip has its own card). */
export const MODE_ORDER = ['pinpoint', 'silhouette', 'flags', 'higherlower', 'capitals', 'mystery', 'blitz'];
export const MAX_CLUES = 5;

export const roundMax = (mode) => MAX_SCORE / GAME_MODES[mode].rounds;

/** Seconds for one question in a mode (the daily trip and the tour time each kind on its own). */
export const questionSeconds = (mode, kind) => (GAME_MODES[mode]?.mixed ? KINDS[kind]?.seconds ?? 15 : GAME_MODES[mode].seconds);

/** Streak bonus: from 3 right in a row, +10% per extra answer in the streak, up to +50%. */
export function streakBonus(points, streak) {
  if (streak < 3 || points <= 0) return 0;
  return Math.round(points * 0.1 * Math.min(streak - 2, 5));
}

/**
 * Points a round actually adds: its base points plus the streak bonus, but
 * never past MAX_SCORE for the game, so "out of 10,000" is the real top score
 * (a fast, perfect run reaches it a little early; Map Blitz tops out at 20 finds).
 */
export function cappedPoints(scoreSoFar, base, streak) {
  const room = Math.max(0, MAX_SCORE - scoreSoFar);
  const kept = Math.min(Math.max(0, base), room);
  const bonus = Math.min(streakBonus(base, streak), room - kept);
  return { base: kept, bonus, points: kept + bonus, capped: kept + bonus < base + streakBonus(base, streak) };
}

/** The daily trip's day as YYYY-MM-DD in UTC, so everyone in the world gets the same trip at the same moment. */
export function dailyKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today's date as YYYY-MM-DD in the player's own time zone (for display and daily streaks). */
export function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A number from a string, to seed the daily trip. */
export function hashString(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h;
}

const toRad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in km between two {lat, lng} points. */
export function distanceKm(a, b) {
  if (!a || !b) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))));
}

/**
 * Points for a tap on the globe: full marks for the right country, then less
 * the further away. Mystery rounds lose 15% per extra clue; Map Blitz only
 * scores exact finds.
 */
export function globePoints(mode, { correct, km, cluesUsed = 1, kind = mode }) {
  const max = roundMax(mode);
  if (GAME_MODES[mode]?.blitz) return correct ? max : 0;
  let points = correct ? max : km == null ? 0 : Math.round(max * 0.8 * Math.exp(-km / 1500));
  if (kind === 'mystery') points = Math.round(points * (1 - 0.15 * (Math.min(cluesUsed, MAX_CLUES) - 1)));
  return Math.max(0, points);
}

/** Points for a multiple-choice answer: half for being right, the rest for speed. */
export function choicePoints(mode, { correct, msLeft, kind = mode }) {
  if (!correct) return 0;
  const max = roundMax(mode);
  const limit = questionSeconds(mode, kind) * 1000;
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

// Words inside official names that say nothing about which country it is. Hiding them
// would blank out ordinary clue words ("people", "South-eastern Asia", "Arabic").
const GENERIC_NAME_WORDS = /^(the|and|of|republic|kingdom|state|states|islands?|united|democratic|people|federal|federation|federative|commonwealth|socialist|islamic|arab|union|central|north|south|east|west|northern|southern|eastern|western|new|great|grand|principality|sovereign|independent|plurinational|bolivarian|oriental|cooperative|hashemite|territory|special|administrative|region)$/i;

/** Hides the country's name (and words built on it, like "Indian") in a clue. */
export function redact(text, entry) {
  const names = [entry.name, entry.officialName].filter(Boolean);
  let out = text;
  for (const name of names) {
    for (const word of name.split(/[\s,()'-]+/)) {
      if (word.length < 4 || GENERIC_NAME_WORDS.test(word)) continue;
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
const known = (entries) => entries.filter((e) => e.hasDetails && e.name && e.population >= 250_000);

/** Countries whose outline is worth guessing: a shape we can draw, not too tiny. */
function silhouettePool(entries, shapes) {
  return known(entries).filter((e) => shapes?.has?.(e.code) && e.area >= 15_000);
}

function silhouetteQuestions(entries, shapes, rng, n, recent, review) {
  const pool = silhouettePool(entries, shapes);
  // Flag questions give four names from the same region; swap the flag for the outline.
  return makeRound('flags', pool, rng, n, { recent, variety: false, review }).map((q) => ({
    id: q.id.replace('flags', 'silhouette'),
    mode: 'silhouette',
    answer: q.answer,
    prompt: 'Which country has this shape?',
    options: q.options,
  }));
}

const STATS = {
  population: {
    label: 'people',
    more: (name) => `${name} has more people`,
    less: (name) => `${name} has fewer people`,
    format: (e) => formatPopulationWords(e.population),
  },
  area: {
    label: 'size',
    more: (name) => `${name} is bigger`,
    less: (name) => `${name} is smaller`,
    format: (e) => formatArea(e.area),
  },
};

/** A chain: country A is shown with its number; is B higher or lower? Then B becomes A. */
function higherLowerQuestions(entries, rng, n, recent, review) {
  const pool = freshFirst(known(entries).filter((e) => e.area > 0), rng, recent, review);
  const out = [];
  let a = pool[0];
  for (const b of pool.slice(1)) {
    if (out.length >= n || !a) break;
    const stat = out.length % 3 === 2 ? 'area' : 'population';
    const va = a[stat];
    const vb = b[stat];
    if (!va || !vb || Math.abs(va - vb) / Math.max(va, vb) < 0.05) continue;
    const s = STATS[stat];
    out.push({
      id: `higherlower-${out.length}`,
      mode: 'higherlower',
      a: a.code,
      b: b.code,
      subject: b.code,
      stat,
      answer: vb > va ? 'higher' : 'lower',
      prompt: stat === 'population' ? `Does ${b.name} have more or fewer people than ${a.name}?` : `Is ${b.name} bigger or smaller than ${a.name}?`,
      // The buttons name the country being asked about, so nobody has to guess
      // which of the two "more" or "bigger" refers to.
      options: [
        { code: 'higher', label: s.more(b.name) },
        { code: 'lower', label: s.less(b.name) },
      ],
    });
    a = b;
  }
  return out;
}

function mysteryQuestions(entries, rng, n, recent, review) {
  const pool = quizPool(entries, 'find').filter((e) => e.region && e.languages?.length && e.capital?.[0] && e.area > 0);
  return freshFirst(pool, rng, recent, review)
    .slice(0, n)
    .map((e, i) => ({ id: `mystery-${i}`, mode: 'mystery', answer: e.code, prompt: 'Which country is this?', clues: mysteryClues(e), options: [] }));
}

export function questionsOf(kind, entries, rng, n, shapes, recent = [], review = []) {
  switch (kind) {
    case 'pinpoint':
      return makeRound('find', entries, rng, n, { recent, review }).map((q) => ({ ...q, mode: 'pinpoint' }));
    case 'mystery':
      return mysteryQuestions(entries, rng, n, recent, review);
    case 'silhouette':
      return silhouetteQuestions(entries, shapes, rng, n, recent, review);
    case 'higherlower':
      return higherLowerQuestions(entries, rng, n, recent, review);
    case 'flags':
    case 'capitals':
      return makeRound(kind, entries, rng, n, { recent, review });
    default:
      return [];
  }
}

const DAILY_KINDS = ['pinpoint', 'flags', 'silhouette', 'capitals', 'higherlower', 'mystery'];

/** How many recently asked countries are remembered for each kind of question. */
export const RECENT_LIMIT = 120;

/**
 * Adds the countries asked about in a game to the player's recent list for
 * each kind of question (oldest first, at most RECENT_LIMIT each), so the
 * next games ask about others first.
 */
export function rememberAsked(recent = {}, results = []) {
  const next = { ...recent };
  for (const r of results) {
    const kind = r.kind;
    const code = r.subject ?? r.answer;
    if (!kind || !code) continue;
    const list = (next[kind] ?? []).filter((c) => c !== code);
    list.push(code);
    next[kind] = list.slice(-RECENT_LIMIT);
  }
  return next;
}

/**
 * Builds the questions for a game. `shapes` (a Map or Set of country codes
 * with an outline) is needed for Shape Shifter; `today` (YYYY-MM-DD) seeds
 * the daily trip so everyone gets the same one; `recent` (from rememberAsked)
 * puts countries the player saw lately at the back of the queue; `review`
 * (country codes, weakest first) brings back a few the player has missed,
 * at most 30% of the game.
 */
export function makeGame(mode, entries, rng = Math.random, { shapes, today, recent = {}, review = [] } = {}) {
  const cfg = GAME_MODES[mode];
  if (!cfg) return [];
  const due = review.slice(0, Math.ceil(cfg.rounds * 0.3));
  if (cfg.blitz) return questionsOf('pinpoint', entries, rng, 80, shapes, recent.pinpoint, due).map((q, i) => ({ ...q, id: `blitz-${i}` }));
  if (cfg.daily) {
    const dayRng = seededRng(hashString(today ?? dateKey(Date.now())));
    const used = new Set();
    const out = [];
    for (const kind of DAILY_KINDS) {
      const q = questionsOf(kind, entries, dayRng, 6, shapes).find((c) => !used.has(c.subject ?? c.answer));
      if (!q) continue;
      used.add(q.subject ?? q.answer);
      out.push({ ...q, id: `daily-${out.length}` });
    }
    return out;
  }
  return questionsOf(mode, entries, rng, cfg.rounds, shapes, recent[mode], due);
}

/*
 * Challenge links carry the questions themselves in a compact form, so a
 * friend gets exactly the same game whatever they've played before:
 *   flags ['f', answer, [options], reverse], capitals ['c', ...],
 *   silhouette ['s', answer, [options]], pinpoint ['p', answer],
 *   mystery ['m', answer], higher or lower ['h', a, b, 'p' | 'a'].
 */
const PACK_KIND = { flags: 'f', capitals: 'c', silhouette: 's', pinpoint: 'p', mystery: 'm', higherlower: 'h' };

/** Questions of a game in the compact form used in challenge links. */
export function packQuestions(questions) {
  return questions.map((q) => {
    const k = PACK_KIND[q.mode];
    if (q.mode === 'higherlower') return [k, q.a, q.b, q.stat === 'area' ? 'a' : 'p'];
    if (q.mode === 'pinpoint' || q.mode === 'mystery') return [k, q.answer];
    const opts = q.options.map((o) => o.code);
    return q.mode === 'silhouette' ? [k, q.answer, opts] : [k, q.answer, opts, q.reverse ? 1 : 0];
  });
}

/**
 * Builds the questions back from their compact form, using this site's
 * country data. Returns null if anything doesn't fit (a code this data
 * doesn't know, a missing capital), so a broken link can't start a broken game.
 */
export function unpackQuestions(mode, packed, index) {
  if (!Array.isArray(packed) || packed.length === 0 || packed.length > 80) return null;
  const get = (code) => (typeof code === 'string' && /^[A-Z]{3}$/.test(code) ? index.get(code) : null);
  const out = [];
  for (const [i, p] of packed.entries()) {
    if (!Array.isArray(p)) return null;
    const [k, first, second, third] = p;
    const id = GAME_MODES[mode]?.blitz ? `blitz-${i}` : `${mode === 'pinpoint' ? 'find' : mode}-${i}`;
    if (k === 'h') {
      const a = get(first);
      const b = get(second);
      const stat = third === 'a' ? 'area' : 'population';
      if (!a?.name || !b?.name || !a[stat] || !b[stat]) return null;
      const s = STATS[stat];
      out.push({
        id,
        mode: 'higherlower',
        a: a.code,
        b: b.code,
        subject: b.code,
        stat,
        answer: b[stat] > a[stat] ? 'higher' : 'lower',
        prompt: stat === 'population' ? `Does ${b.name} have more or fewer people than ${a.name}?` : `Is ${b.name} bigger or smaller than ${a.name}?`,
        options: [
          { code: 'higher', label: s.more(b.name) },
          { code: 'lower', label: s.less(b.name) },
        ],
      });
      continue;
    }
    const answer = get(first);
    if (!answer?.name) return null;
    if (k === 'p') {
      out.push({ id, mode: 'pinpoint', answer: answer.code, prompt: `Find ${answer.name} on the globe`, flag: answer.flag, options: [] });
      continue;
    }
    if (k === 'm') {
      out.push({ id, mode: 'mystery', answer: answer.code, prompt: 'Which country is this?', clues: mysteryClues(answer), options: [] });
      continue;
    }
    if (!Array.isArray(second) || second.length < 2 || second.length > 4 || !second.includes(answer.code)) return null;
    const opts = second.map(get);
    if (opts.some((e) => !e?.name)) return null;
    if (k === 's') {
      out.push({ id, mode: 'silhouette', answer: answer.code, prompt: 'Which country has this shape?', options: opts.map((e) => ({ code: e.code, label: e.name })) });
    } else if (k === 'f' && third === 1) {
      out.push({
        id,
        mode: 'flags',
        answer: answer.code,
        reverse: true,
        prompt: `Which flag belongs to ${answer.name}?`,
        options: opts.map((e, j) => ({ code: e.code, label: `Flag ${j + 1}`, flag: e.flag, flagOnly: true })),
      });
    } else if (k === 'f') {
      out.push({ id, mode: 'flags', answer: answer.code, prompt: 'Which country has this flag?', flag: answer.flag, options: opts.map((e) => ({ code: e.code, label: e.name })) });
    } else if (k === 'c' && third === 1) {
      if (!answer.capital?.[0]) return null;
      out.push({
        id,
        mode: 'capitals',
        answer: answer.code,
        reverse: true,
        prompt: `${answer.capital[0]} is the capital of which country?`,
        options: opts.map((e) => ({ code: e.code, label: e.name })),
      });
    } else if (k === 'c') {
      if (opts.some((e) => !e.capital?.[0])) return null;
      out.push({
        id,
        mode: 'capitals',
        answer: answer.code,
        prompt: `What is the capital of ${answer.name}?`,
        flag: answer.flag,
        options: opts.map((e) => ({ code: e.code, label: e.capital[0] })),
      });
    } else return null;
  }
  // every question must be one this game asks
  const kinds = GAME_MODES[mode]?.blitz ? ['pinpoint'] : [mode];
  return out.every((q) => kinds.includes(q.mode)) ? out : null;
}
