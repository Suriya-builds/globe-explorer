import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { makeRound } from '../utils/quiz';

const BEST_KEY = 'globe-explorer:quiz-best';

function readBest() {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(BEST_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {}; // storage blocked (private mode, sandboxed page): just don't remember
  }
}

const initial = { open: false, mode: null, round: [], index: 0, picked: null, score: 0, streak: 0, finished: false, best: {} };

function reducer(state, action) {
  switch (action.type) {
    case 'open':
      return { ...initial, open: true, best: state.best };
    case 'close':
      return { ...initial, best: state.best };
    case 'start':
      return { ...initial, open: true, best: state.best, mode: action.mode, round: action.round, finished: action.round.length === 0 };
    case 'answer': {
      const q = state.round[state.index];
      if (!q || state.picked) return state;
      const right = action.code === q.answer;
      return { ...state, picked: action.code, score: state.score + (right ? 1 : 0), streak: right ? state.streak + 1 : 0 };
    }
    case 'next': {
      if (!state.picked) return state;
      if (state.index + 1 >= state.round.length) {
        const prev = state.best[state.mode] ?? 0;
        return { ...state, finished: true, best: { ...state.best, [state.mode]: Math.max(prev, state.score) } };
      }
      return { ...state, index: state.index + 1, picked: null };
    }
    case 'menu':
      return { ...initial, open: true, best: state.best };
    default:
      return state;
  }
}

/**
 * Quiz state for App. Questions are made when a round starts (outside the
 * reducer, so the reducer stays pure). The best score per mode is kept in
 * localStorage when the browser allows it.
 */
export function useQuiz(entries, rng = Math.random) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ ...initial, best: readBest() }));

  useEffect(() => {
    try {
      globalThis.localStorage?.setItem(BEST_KEY, JSON.stringify(state.best));
    } catch {
      // ignore: storage is optional
    }
  }, [state.best]);

  const show = useCallback(() => dispatch({ type: 'open' }), []);
  const close = useCallback(() => dispatch({ type: 'close' }), []);
  const menu = useCallback(() => dispatch({ type: 'menu' }), []);
  const start = useCallback((mode) => dispatch({ type: 'start', mode, round: makeRound(mode, entries, rng) }), [entries, rng]);
  const answer = useCallback((code) => dispatch({ type: 'answer', code }), []);
  const next = useCallback(() => dispatch({ type: 'next' }), []);

  const question = state.round[state.index] ?? null;
  const awaitingGlobe = state.open && !state.finished && question?.mode === 'find' && !state.picked;

  return useMemo(
    () => ({ ...state, question, total: state.round.length, awaitingGlobe, show, close, menu, start, answer, next }),
    [state, question, awaitingGlobe, show, close, menu, start, answer, next],
  );
}
