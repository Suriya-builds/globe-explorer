import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { GAME_MODES, MAX_CLUES, choicePoints, distanceKm, globePoints, makeGame } from '../utils/game';

const BEST_KEY = 'globe-explorer:best';

function readBest() {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(BEST_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {}; // storage blocked (private mode, sandboxed page): just don't remember
  }
}

const fresh = { phase: 'idle', mode: null, questions: [], index: 0, results: [], clues: 1, startedAt: 0, newBest: false };

function reducer(state, action) {
  switch (action.type) {
    case 'start':
      if (!action.questions.length) return state;
      return { ...fresh, best: state.best, phase: 'playing', mode: action.mode, questions: action.questions, startedAt: action.now };
    case 'result':
      if (state.phase !== 'playing') return state;
      return { ...state, phase: 'reveal', results: [...state.results, action.result] };
    case 'clue':
      if (state.phase !== 'playing') return state;
      return { ...state, clues: Math.min(state.clues + 1, MAX_CLUES, state.questions[state.index]?.clues?.length ?? 1) };
    case 'next': {
      if (state.phase !== 'reveal') return state;
      if (state.index + 1 < state.questions.length) {
        return { ...state, phase: 'playing', index: state.index + 1, clues: 1, startedAt: action.now };
      }
      const total = state.results.reduce((s, r) => s + r.points, 0);
      const prev = state.best[state.mode] ?? 0;
      return { ...state, phase: 'summary', newBest: total > prev, best: { ...state.best, [state.mode]: Math.max(prev, total) } };
    }
    case 'quit':
      return { ...fresh, best: state.best };
    default:
      return state;
  }
}

/**
 * Game state for App: start a mode, answer (by option or by tapping the globe),
 * time out, take clues, move on, and see the summary. Best scores per mode are
 * kept in localStorage when the browser allows it.
 */
export function useGame(entries, index, { rng = Math.random, now = Date.now } = {}) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ ...fresh, best: readBest() }));

  useEffect(() => {
    try {
      globalThis.localStorage?.setItem(BEST_KEY, JSON.stringify(state.best));
    } catch {
      // ignore: storage is optional
    }
  }, [state.best]);

  const question = state.phase === 'playing' || state.phase === 'reveal' ? state.questions[state.index] : null;
  const cfg = state.mode ? GAME_MODES[state.mode] : null;
  const limitMs = cfg ? cfg.seconds * 1000 : 0;

  const start = useCallback((mode) => dispatch({ type: 'start', mode, questions: makeGame(mode, entries, rng), now: now() }), [entries, rng, now]);

  const answer = useCallback(
    (code) => {
      if (state.phase !== 'playing' || !question) return;
      const msLeft = Math.max(0, limitMs - (now() - state.startedAt));
      const correct = code === question.answer;
      let result;
      if (cfg.onGlobe) {
        const km = correct ? 0 : distanceKm(index.get(code)?.center, index.get(question.answer)?.center);
        result = { guess: code, correct, km, points: globePoints(state.mode, { correct, km, cluesUsed: state.clues }) };
      } else {
        result = { guess: code, correct, points: choicePoints(state.mode, { correct, msLeft }) };
      }
      dispatch({ type: 'result', result: { ...result, answer: question.answer, msLeft, clues: state.clues } });
    },
    [state.phase, state.mode, state.startedAt, state.clues, question, cfg, limitMs, index, now],
  );

  const timeout = useCallback(() => {
    if (state.phase !== 'playing' || !question) return;
    dispatch({ type: 'result', result: { guess: null, correct: false, timedOut: true, points: 0, km: null, msLeft: 0, answer: question.answer, clues: state.clues } });
  }, [state.phase, state.clues, question]);

  const clue = useCallback(() => dispatch({ type: 'clue' }), []);
  const next = useCallback(() => dispatch({ type: 'next', now: now() }), [now]);
  const quit = useCallback(() => dispatch({ type: 'quit' }), []);

  const score = state.results.reduce((s, r) => s + r.points, 0);
  const result = state.phase === 'reveal' ? state.results[state.results.length - 1] : null;
  const awaitingGlobe = state.phase === 'playing' && Boolean(cfg?.onGlobe);

  return useMemo(
    () => ({ ...state, cfg, question, result, score, limitMs, total: state.questions.length, awaitingGlobe, start, answer, timeout, clue, next, quit }),
    [state, cfg, question, result, score, limitMs, awaitingGlobe, start, answer, timeout, clue, next, quit],
  );
}
