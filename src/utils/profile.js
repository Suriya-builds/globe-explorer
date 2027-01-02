/**
 * The player's passport: XP, level, stamps and the daily streak. Pure
 * functions; useGame keeps the profile in localStorage.
 */
import { GAME_MODES, MODE_ORDER } from './game';
import { cleanShop, coinsFor, SKINS } from './shop';
import { CONTINENTS, cleanTour, recordLeg } from './tour';

export const LEVELS = [
  { xp: 0, title: 'Day tripper' },
  { xp: 300, title: 'Backpacker' },
  { xp: 800, title: 'Explorer' },
  { xp: 1500, title: 'Navigator' },
  { xp: 2500, title: 'Voyager' },
  { xp: 4000, title: 'Cartographer' },
  { xp: 6000, title: 'Globetrotter' },
  { xp: 9000, title: 'Atlas keeper' },
  { xp: 13000, title: 'World legend' },
  { xp: 18000, title: 'Earth master' },
];

/** Level number (from 1), title, and progress towards the next level. */
export function levelOf(xp = 0) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const here = LEVELS[i].xp;
  const next = LEVELS[i + 1]?.xp ?? null;
  return {
    level: i + 1,
    title: LEVELS[i].title,
    xp,
    next,
    toNext: next == null ? 0 : next - xp,
    progress: next == null ? 1 : (xp - here) / (next - here),
  };
}

export const STAMPS = [
  { id: 'first-trip', icon: '✈️', name: 'First trip', how: 'Finish any game.' },
  { id: 'bullseye', icon: '🎯', name: 'Bullseye', how: 'Get every round of a game right.' },
  { id: 'streak-5', icon: '🔥', name: 'On fire', how: 'Get 5 right in a row.' },
  { id: 'streak-10', icon: '☄️', name: 'Unstoppable', how: 'Get 10 right in a row.' },
  { id: 'grade-s', icon: '👑', name: 'Top marks', how: 'Earn an S grade.' },
  { id: 'blitz-10', icon: '⚡', name: 'Lightning', how: 'Find 10 countries in one Map Blitz.' },
  { id: 'detective', icon: '🔎', name: 'Detective', how: 'Solve a Mystery Country on the first clue.' },
  { id: 'all-modes', icon: '🧭', name: 'Grand tour', how: 'Finish every game at least once.' },
  { id: 'daily', icon: '🗓️', name: 'Day one', how: 'Finish a daily trip.' },
  { id: 'daily-3', icon: '📆', name: 'Regular', how: 'Finish the daily trip three days running.' },
  { id: 'level-5', icon: '🌍', name: 'Voyager', how: 'Reach level 5.' },
  { id: 'challenger', icon: '📨', name: 'Challenger', how: 'Send a friend a challenge.' },
  { id: 'master-1', icon: '🎓', name: 'Know-it', how: 'Master your first country.' },
  { id: 'master-25', icon: '📚', name: 'Scholar', how: 'Master 25 countries.' },
  { id: 'collector-50', icon: '🗺️', name: 'Collector', how: 'Find 50 countries for your atlas.' },
  { id: 'continent-master', icon: '🌐', name: 'Continent master', how: 'Master every country of one continent.' },
  { id: 'rival', icon: '🥊', name: 'Rival', how: 'Beat a friend’s challenge.' },
  ...CONTINENTS.map((c) => ({ id: `tour-${c.id}`, icon: c.icon, name: c.name, how: `Finish ${c.name} on the World Tour.`, tour: true })),
  { id: 'world-explorer', icon: '🏆', name: 'World Explorer', how: 'Finish every continent on the World Tour.', tour: true },
];

export const emptyProfile = () => ({ xp: 0, played: {}, stamps: {}, daily: { last: null, streak: 0 }, tour: cleanTour(null), ...cleanShop(null) });

/** Reads a stored profile, filling in anything missing or broken. */
export function cleanProfile(raw) {
  const p = emptyProfile();
  if (!raw || typeof raw !== 'object') return p;
  Object.assign(p, cleanShop(raw));
  if (Number.isFinite(raw.xp) && raw.xp > 0) p.xp = Math.floor(raw.xp);
  if (raw.played && typeof raw.played === 'object') {
    for (const [k, v] of Object.entries(raw.played)) if (GAME_MODES[k] && Number.isFinite(v)) p.played[k] = v;
  }
  if (raw.stamps && typeof raw.stamps === 'object') {
    for (const s of STAMPS) if (typeof raw.stamps[s.id] === 'string') p.stamps[s.id] = raw.stamps[s.id];
  }
  p.tour = cleanTour(raw.tour);
  if (raw.daily && typeof raw.daily === 'object') {
    p.daily.last = typeof raw.daily.last === 'string' ? raw.daily.last : null;
    p.daily.streak = Number.isFinite(raw.daily.streak) ? raw.daily.streak : 0;
  }
  return p;
}

export const xpFor = (score) => Math.round(score / 40) + 20;

/** The day before a YYYY-MM-DD key. */
function dayBefore(key) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - 1));
  return t.toISOString().slice(0, 10);
}

/**
 * What a finished game earns. `game` is { mode, results, score, grade, bestStreak, today },
 * plus `leg: { continent, leg }` for a World Tour leg and `challenge: { outcome }`
 * for a friend's challenge, and `mastery: { newCountries, newContinents, mastered, found }`
 * from the atlas.
 * Returns the new profile and what changed, for the summary screen.
 */
export function award(profile, game) {
  const before = levelOf(profile.xp);
  const xp = xpFor(game.score);
  const played = { ...profile.played, [game.mode]: (profile.played[game.mode] ?? 0) + 1 };
  let daily = profile.daily;
  if (GAME_MODES[game.mode]?.daily && game.today && daily.last !== game.today) {
    daily = { last: game.today, streak: daily.last === dayBefore(game.today) ? daily.streak + 1 : 1 };
  }
  let tour = profile.tour ?? cleanTour(null);
  let legResult = null;
  if (GAME_MODES[game.mode]?.tour && game.leg) {
    legResult = recordLeg(tour, { ...game.leg, score: game.score, today: game.today ?? 'today' });
    tour = legResult.tour;
  }
  const next = { ...profile, xp: profile.xp + xp, played, daily, tour };
  const after = levelOf(next.xp);
  const right = game.results.filter((r) => r.correct).length;
  const earned = {
    'first-trip': true,
    bullseye: !GAME_MODES[game.mode]?.blitz && game.results.length > 0 && right === game.results.length,
    'streak-5': game.bestStreak >= 5,
    'streak-10': game.bestStreak >= 10,
    'grade-s': game.grade === 'S',
    'blitz-10': Boolean(GAME_MODES[game.mode]?.blitz) && right >= 10,
    detective: game.results.some((r) => r.kind === 'mystery' && r.correct && r.clues === 1),
    'all-modes': MODE_ORDER.every((m) => played[m]),
    daily: daily.streak >= 1 && Boolean(GAME_MODES[game.mode]?.daily),
    'daily-3': daily.streak >= 3,
    'level-5': after.level >= 5,
    'world-explorer': CONTINENTS.every((c) => tour.done[c.id]),
    rival: game.challenge?.outcome === 'win',
    'master-1': (game.mastery?.mastered ?? 0) >= 1,
    'master-25': (game.mastery?.mastered ?? 0) >= 25,
    'collector-50': (game.mastery?.found ?? 0) >= 50,
    'continent-master': (game.mastery?.newContinents?.length ?? 0) > 0 || (game.mastery?.continentsDone ?? 0) > 0,
  };
  for (const c of CONTINENTS) earned[`tour-${c.id}`] = Boolean(tour.done[c.id]);
  const stamps = { ...profile.stamps };
  const newStamps = [];
  for (const s of STAMPS) {
    if (earned[s.id] && !stamps[s.id]) {
      stamps[s.id] = game.today ?? 'yes';
      newStamps.push(s.id);
    }
  }
  const coins = coinsFor({
    score: game.score,
    bestStreak: game.bestStreak,
    daily: Boolean(GAME_MODES[game.mode]?.daily),
    newStamps: newStamps.length,
    continents: legResult?.continentDone ? 1 : 0,
    challengeWin: game.challenge?.outcome === 'win',
    mastered: game.mastery?.newCountries?.length ?? 0,
    masteredContinents: game.mastery?.newContinents?.length ?? 0,
  });
  // A finished continent (and the whole tour) gives its globe skin
  const owned = { ...profile.owned };
  const newSkins = [];
  for (const s of SKINS) {
    if (s.earn && stamps[s.earn] && !owned[s.id]) {
      owned[s.id] = true;
      newSkins.push(s.id);
    }
  }
  return {
    profile: { ...next, stamps, owned, coins: (profile.coins ?? 0) + coins },
    gain: { xp, coins, levelUp: after.level > before.level, before, after, newStamps, newSkins, leg: legResult, mastery: game.mastery ?? null },
  };
}

/** Stamps the passport the first time the player sends a challenge. */
export function markChallengeSent(profile, today) {
  if (profile.stamps.challenger) return profile;
  return { ...profile, stamps: { ...profile.stamps, challenger: today ?? 'yes' } };
}
