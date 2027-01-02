/**
 * Country mastery: what the player knows about each country, kept on this
 * device. Each country climbs five steps (a "Leitner box"): a right answer
 * moves it up one step, but only when it's due, so real mastery takes a few
 * days; a wrong answer drops it two steps and makes it due again, so it comes
 * back in a later game. Pure functions; useGame keeps the record.
 */
import { CONTINENTS, continentOf } from './tour';
import { dateKey } from './game';

export const MAX_BOX = 5;
/** Days until a country is due again after reaching each step. */
export const INTERVALS = [0, 0, 1, 3, 7, 14];
/** A missed country waits this long before it can come back, so it doesn't repeat in the very next game. */
export const REVIEW_GAP_MS = 10 * 60 * 1000;
/** At most this share of a game is review questions; the rest follow the no-repeat order. */
export const REVIEW_SHARE = 0.3;

/** The day `days` after a YYYY-MM-DD key. */
export function addDays(key, days) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Mastery from storage, keeping only sane entries. */
export function cleanMastery(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [code, e] of Object.entries(raw)) {
    if (!/^[A-Z]{3}$/.test(code) || !e || typeof e !== 'object') continue;
    const int = (v, max = 1e6) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    const seen = int(e.seen);
    const right = Math.min(int(e.right), seen);
    const entry = { seen, right, box: int(e.box, MAX_BOX), last: int(e.last, 1e15) };
    if (typeof e.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.due)) entry.due = e.due;
    if (e.found === true) entry.found = true;
    if (typeof e.mastered === 'string') entry.mastered = e.mastered;
    if (seen || entry.found) out[code] = entry;
  }
  return out;
}

/** How well a country is known, 0 to 100. */
export const masteryPct = (entry) => Math.round(((entry?.box ?? 0) / MAX_BOX) * 100);
export const isMastered = (entry) => (entry?.box ?? 0) >= MAX_BOX;
export const isFound = (entry) => Boolean(entry && (entry.found || entry.seen > 0));

/**
 * Adds a finished game's answers. Returns the new record and the countries
 * that became mastered just now.
 */
export function recordAnswers(mastery, results, now) {
  const today = dateKey(now);
  const next = { ...mastery };
  const newlyMastered = [];
  for (const r of results) {
    const code = r.subject ?? r.answer;
    if (!code || !/^[A-Z]{3}$/.test(code)) continue;
    const e = { seen: 0, right: 0, box: 0, last: 0, ...next[code] };
    e.seen += 1;
    e.last = now;
    if (r.correct) {
      e.right += 1;
      const due = !e.due || e.due <= today;
      if (due && e.box < MAX_BOX) {
        e.box += 1;
        e.due = addDays(today, INTERVALS[e.box]);
        if (e.box === MAX_BOX && !e.mastered) {
          e.mastered = today;
          newlyMastered.push(code);
        }
      }
    } else {
      e.box = Math.max(0, e.box - 2);
      e.due = today; // back in a later game
    }
    next[code] = e;
  }
  return { mastery: next, newlyMastered };
}

/** Marks a country as found (opened on the globe), without changing how well it's known. */
export function markFound(mastery, code) {
  if (!code || mastery[code]?.found) return mastery;
  return { ...mastery, [code]: { seen: 0, right: 0, box: 0, last: 0, ...mastery[code], found: true } };
}

/**
 * Countries due for review, weakest first: ones missed or not yet mastered
 * whose review day has come, and that weren't asked in the last few minutes.
 */
export function dueForReview(mastery, now) {
  const today = dateKey(now);
  return Object.entries(mastery)
    .filter(([, e]) => e.seen > 0 && e.box < MAX_BOX && e.due && e.due <= today && now - (e.last ?? 0) >= REVIEW_GAP_MS)
    .sort(([, a], [, b]) => a.box - b.box || a.right / a.seen - b.right / b.seen)
    .map(([code]) => code);
}

/** The countries that count for an atlas: every country the games can ask about. */
export const atlasCountries = (entries) => entries.filter((e) => e.hasDetails && e.name && e.population >= 250_000 && continentOf(e));

/** Totals for the atlas screen and for continent rewards. */
export function atlasSummary(mastery, entries) {
  const all = atlasCountries(entries);
  const continents = CONTINENTS.map((c) => {
    const list = all.filter((e) => continentOf(e) === c.id);
    const mastered = list.filter((e) => isMastered(mastery[e.code])).length;
    return { ...c, total: list.length, found: list.filter((e) => isFound(mastery[e.code])).length, mastered, done: list.length > 0 && mastered === list.length };
  });
  const seen = Object.values(mastery).reduce((s, e) => s + e.seen, 0);
  const right = Object.values(mastery).reduce((s, e) => s + e.right, 0);
  return {
    total: all.length,
    found: all.filter((e) => isFound(mastery[e.code])).length,
    mastered: all.filter((e) => isMastered(mastery[e.code])).length,
    accuracy: seen ? Math.round((right / seen) * 100) : null,
    continents,
  };
}

/** Continents whose every country is mastered now but wasn't before. */
export function newlyMasteredContinents(before, after, entries) {
  const was = new Set(atlasSummary(before, entries).continents.filter((c) => c.done).map((c) => c.id));
  return atlasSummary(after, entries).continents.filter((c) => c.done && !was.has(c.id)).map((c) => c.id);
}

/** Colour for the globe's mastery view: grey unmet, red to green as it's learnt, gold when mastered. */
export const MASTERY_COLORS = ['#f0384a', '#ff6b3d', '#ffa94d', '#b6e34a', '#2fd99b', '#ffd700'];
export function masteryColor(entry) {
  if (!isFound(entry)) return '#8a8fbd';
  return MASTERY_COLORS[Math.min(entry.box ?? 0, MAX_BOX)];
}
