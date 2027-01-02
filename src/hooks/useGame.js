import { useCallback, useEffect, useMemo, useReducer } from 'react';
import {
  GAME_MODES,
  KINDS,
  MAX_CLUES,
  choicePoints,
  dateKey,
  distanceKm,
  globePoints,
  grade,
  makeGame,
  questionSeconds,
  cappedPoints,
  dailyKey,
  rememberAsked,
} from '../utils/game';
import { award, cleanProfile, levelOf, markChallengeSent } from '../utils/profile';
import { verdictOf } from '../utils/challenge';
import { atlasSummary, cleanMastery, dueForReview, markFound, newlyMasteredContinents, recordAnswers } from '../utils/mastery';
import { legTitle, makeLeg } from '../utils/tour';
import { buySkin, equipSkin } from '../utils/shop';

const BEST_KEY = 'globe-explorer:best';
const RECENT_KEY = 'globe-explorer:recent';
const PROFILE_KEY = 'globe-explorer:profile';
const MASTERY_KEY = 'globe-explorer:mastery';

function readJson(key) {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null');
  } catch {
    return null; // storage blocked (private mode, sandboxed page): just don't remember
  }
}

function writeJson(key, value) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // storage is optional
  }
}

const fresh = {
  phase: 'idle',
  mode: null,
  questions: [],
  index: 0,
  results: [],
  clues: 1,
  startedAt: 0,
  streak: 0,
  bestStreak: 0,
  today: null,
  leg: null, // { continent, leg } on a World Tour leg
  against: null, // { name, score, rounds } when playing a friend's challenge
  verdict: null, // { outcome, by } after a challenge
  newBest: false,
  gain: null,
};

/** Adds a game's answers to the atlas, and what that changed, for rewards. */
function learn(state, now) {
  const { mastery, newlyMastered } = recordAnswers(state.mastery, state.results, now);
  const atlas = state.atlas ?? [];
  const summary = atlasSummary(mastery, atlas);
  return {
    mastery,
    report: {
      newCountries: newlyMastered,
      newContinents: newlyMasteredContinents(state.mastery, mastery, atlas),
      mastered: summary.mastered,
      found: summary.found,
      continentsDone: summary.continents.filter((c) => c.done).length,
    },
  };
}

function finish(state) {
  const total = state.results.reduce((s, r) => s + r.points, 0);
  const prev = state.best[state.mode] ?? 0;
  const learnt = learn(state, state.startedAt || Date.now());
  const { profile, gain } = award(state.profile, {
    mode: state.mode,
    results: state.results,
    score: total,
    grade: grade(total).letter,
    bestStreak: state.bestStreak,
    today: state.today,
    leg: state.leg,
    challenge: state.against ? verdictOf(total, state.against.score) : null,
    mastery: learnt.report,
  });
  // A tour leg keeps its best score in the tour progress, not in the menu's best scores
  const legPrev = state.leg ? (state.profile.tour?.legs?.[`${state.leg.continent}-${state.leg.leg}`]?.best ?? 0) : 0;
  return {
    ...state,
    recent: rememberAsked(state.recent, state.results),
    mastery: learnt.mastery,
    phase: 'summary',
    verdict: state.against ? verdictOf(total, state.against.score) : null,
    newBest: state.leg ? legPrev > 0 && total > legPrev : total > prev,
    best: state.leg ? state.best : { ...state.best, [state.mode]: Math.max(prev, total) },
    profile,
    gain,
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'start':
      if (!action.questions.length) return state;
      return {
        ...fresh,
        best: state.best,
        profile: state.profile,
        recent: state.recent,
        mastery: state.mastery,
        atlas: state.atlas,
        phase: 'playing',
        mode: action.mode,
        questions: action.questions,
        startedAt: action.now,
        today: action.today,
        leg: action.leg ?? null,
        against: action.against ?? null,
      };
    case 'result': {
      if (state.phase !== 'playing') return state;
      const streak = action.result.correct ? state.streak + 1 : 0;
      const soFar = state.results.reduce((s, r) => s + r.points, 0);
      const { base, bonus, points, capped } = cappedPoints(soFar, action.result.points, streak);
      const result = { ...action.result, base, bonus, points, capped, streak };
      const moved = { ...state, results: [...state.results, result], streak, bestStreak: Math.max(state.bestStreak, streak) };
      if (GAME_MODES[state.mode].blitz) {
        // Map Blitz keeps going with no pause; the clock runs for the whole game
        if (state.index + 1 >= state.questions.length) return finish(moved);
        return { ...moved, index: state.index + 1 };
      }
      return { ...moved, phase: 'reveal' };
    }
    case 'clue':
      if (state.phase !== 'playing') return state;
      return { ...state, clues: Math.min(state.clues + 1, MAX_CLUES, state.questions[state.index]?.clues?.length ?? 1) };
    case 'next':
      if (state.phase !== 'reveal') return state;
      if (state.index + 1 < state.questions.length) {
        return { ...state, phase: 'playing', index: state.index + 1, clues: 1, startedAt: action.now };
      }
      return finish(state);
    case 'end':
      return state.phase === 'playing' ? finish(state) : state;
    case 'quit':
      // Rounds already played still count as asked.
      return {
        ...fresh,
        best: state.best,
        profile: state.profile,
        atlas: state.atlas,
        recent: state.phase === 'summary' ? state.recent : rememberAsked(state.recent, state.results),
        // answers from a quit game still teach the atlas, without rewards
        mastery: state.phase === 'summary' ? state.mastery : recordAnswers(state.mastery, state.results, action.now ?? Date.now()).mastery,
      };
    case 'buy':
      return { ...state, profile: buySkin(state.profile, action.id).profile };
    case 'equip':
      return { ...state, profile: equipSkin(state.profile, action.id) };
    case 'atlas':
      return { ...state, atlas: action.list };
    case 'found':
      return { ...state, mastery: markFound(state.mastery, action.code) };
    case 'challengeSent':
      return { ...state, profile: markChallengeSent(state.profile, action.today) };
    default:
      return state;
  }
}

/** Stored recent lists: only arrays of country codes survive. */
function cleanRecent(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [kind, list] of Object.entries(raw)) {
    if (Array.isArray(list)) out[kind] = list.filter((c) => typeof c === 'string' && /^[A-Z]{3}$/.test(c));
  }
  return out;
}

function init() {
  const best = readJson(BEST_KEY);
  return {
    ...fresh,
    best: best && typeof best === 'object' ? best : {},
    profile: cleanProfile(readJson(PROFILE_KEY)),
    mastery: cleanMastery(readJson(MASTERY_KEY)),
    atlas: [],
    recent: cleanRecent(readJson(RECENT_KEY)),
  };
}

/**
 * Game state for App: start a mode, answer (by option or by tapping the globe),
 * time out, take clues, move on, and see the summary with XP and stamps.
 * Best scores and the passport are kept in localStorage when the browser allows it.
 * `shapes` (a Map of country code to outline) is needed for Shape Shifter.
 */
export function useGame(entries, index, { rng = Math.random, now = Date.now, shapes } = {}) {
  const [state, dispatch] = useReducer(reducer, undefined, init);

  useEffect(() => writeJson(BEST_KEY, state.best), [state.best]);
  useEffect(() => writeJson(PROFILE_KEY, state.profile), [state.profile]);
  useEffect(() => writeJson(RECENT_KEY, state.recent), [state.recent]);
  useEffect(() => writeJson(MASTERY_KEY, state.mastery), [state.mastery]);
  // the countries an atlas counts, for mastery rewards
  useEffect(() => dispatch({ type: 'atlas', list: entries }), [entries]);

  const question = state.phase === 'playing' || state.phase === 'reveal' ? state.questions[state.index] : null;
  const cfg = state.mode ? GAME_MODES[state.mode] : null;
  const kind = question?.mode ?? null;
  const onGlobe = Boolean(kind && KINDS[kind]?.onGlobe);
  const limitMs = cfg ? (cfg.blitz ? cfg.seconds : questionSeconds(state.mode, kind)) * 1000 : 0;

  const start = useCallback(
    (mode, extra = null) => {
      const t = now();
      const today = dateKey(t);
      if (extra?.questions) {
        // a friend's challenge: their exact questions, and their score to beat
        dispatch({ type: 'start', mode, today, questions: extra.questions, against: extra.against ?? null, now: t });
        return;
      }
      const leg = extra;
      if (GAME_MODES[mode]?.tour) {
        if (!leg) return;
        const questions = makeLeg(leg.continent, leg.leg, entries, rng, { shapes, recent: state.recent, review: dueForReview(state.mastery, t) });
        dispatch({ type: 'start', mode, today, leg: { continent: leg.continent, leg: leg.leg }, questions, now: t });
        return;
      }
      // the daily trip is seeded by the shared UTC day; `today` (local) is kept for streaks and dates on screen
      dispatch({ type: 'start', mode, today, questions: makeGame(mode, entries, rng, { shapes, today: dailyKey(t), recent: state.recent, review: dueForReview(state.mastery, t) }), now: t });
    },
    [entries, rng, now, shapes, state.recent, state.mastery],
  );

  const answer = useCallback(
    (code) => {
      if (state.phase !== 'playing' || !question) return;
      const msLeft = Math.max(0, limitMs - (now() - state.startedAt));
      const correct = code === question.answer;
      const base = { guess: code, correct, kind, subject: question.subject ?? question.answer, answer: question.answer, msLeft, clues: state.clues };
      let result;
      if (onGlobe) {
        const km = correct ? 0 : distanceKm(index.get(code)?.center, index.get(question.answer)?.center);
        result = { ...base, km, points: globePoints(state.mode, { correct, km, cluesUsed: state.clues, kind }) };
      } else {
        result = { ...base, points: choicePoints(state.mode, { correct, msLeft, kind }) };
      }
      dispatch({ type: 'result', result });
    },
    [state.phase, state.mode, state.startedAt, state.clues, question, kind, onGlobe, limitMs, index, now],
  );

  const timeout = useCallback(() => {
    if (state.phase !== 'playing' || !question) return;
    if (cfg?.blitz) {
      dispatch({ type: 'end' });
      return;
    }
    dispatch({
      type: 'result',
      result: {
        guess: null,
        correct: false,
        timedOut: true,
        points: 0,
        km: null,
        msLeft: 0,
        kind,
        subject: question.subject ?? question.answer,
        answer: question.answer,
        clues: state.clues,
      },
    });
  }, [state.phase, state.clues, question, cfg, kind]);

  const clue = useCallback(() => dispatch({ type: 'clue' }), []);
  const next = useCallback(() => dispatch({ type: 'next', now: now() }), [now]);
  const quit = useCallback(() => dispatch({ type: 'quit', now: now() }), [now]);
  const found = useCallback((code) => dispatch({ type: 'found', code }), []);
  const buy = useCallback((id) => dispatch({ type: 'buy', id }), []);
  const equip = useCallback((id) => dispatch({ type: 'equip', id }), []);
  const challengeSent = useCallback(() => dispatch({ type: 'challengeSent', today: dateKey(now()) }), [now]);

  const score = state.results.reduce((s, r) => s + r.points, 0);
  const result = state.phase === 'reveal' ? state.results[state.results.length - 1] : null;
  const lastResult = state.results[state.results.length - 1] ?? null;
  const awaitingGlobe = state.phase === 'playing' && onGlobe;
  const level = levelOf(state.profile.xp);
  const title = state.leg ? legTitle(state.leg.continent, state.leg.leg) : (cfg?.label ?? '');

  return useMemo(
    () => ({
      ...state,
      cfg,
      kind,
      question,
      result,
      lastResult,
      score,
      limitMs,
      level,
      title,
      total: state.questions.length,
      awaitingGlobe,
      start,
      answer,
      timeout,
      clue,
      next,
      quit,
      buy,
      equip,
      challengeSent,
      found,
    }),
    [state, cfg, kind, question, result, lastResult, score, limitMs, level, title, awaitingGlobe, start, answer, timeout, clue, next, quit, buy, equip, challengeSent, found],
  );
}
