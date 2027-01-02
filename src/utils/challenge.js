/**
 * Friend challenges with no server and no accounts: a link carries the game,
 * its questions in a compact form (so the friend gets exactly the same ones,
 * see packQuestions in game.js), the sender's name, score and round scores. Pure functions. Anyone can edit a link by hand, so
 * this is for fun between friends, not a leaderboard.
 */
import { GAME_MODES, MAX_SCORE, MODE_ORDER } from './game';

export const CHALLENGE_PARAM = 'c';
export const NAME_KEY = 'globe-explorer:name';
const MAX_NAME = 20;

/** A player name safe to show: trimmed, no control or direction characters, at most 20 characters. */
export function cleanName(raw) {
  if (typeof raw !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const text = raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trim();
  return [...text].slice(0, MAX_NAME).join('');
}

/** Games that can be sent as challenges (the daily trip is already the same for everyone; the tour has its own rules). */
export const canChallenge = (mode) => MODE_ORDER.includes(mode);

const toBase64Url = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (code) => {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/** The challenge code for a finished game. */
export function encodeChallenge({ mode, questions, name, score, rounds = [] }) {
  return toBase64Url(
    JSON.stringify({ v: 1, m: mode, q: questions, n: cleanName(name), p: Math.round(score), r: rounds.slice(0, 80).map((x) => Math.round(x)) }),
  );
}

/** Reads a challenge code; returns null for anything broken, unknown or out of range. */
export function decodeChallenge(code) {
  if (typeof code !== 'string' || code.length > 4000 || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  let raw;
  try {
    raw = JSON.parse(fromBase64Url(code));
  } catch {
    return null;
  }
  if (!raw || raw.v !== 1 || !canChallenge(raw.m)) return null;
  if (!Array.isArray(raw.q) || raw.q.length === 0 || raw.q.length > 80) return null;
  if (!Number.isFinite(raw.p)) return null;
  const rounds = Array.isArray(raw.r) ? raw.r.filter(Number.isFinite).slice(0, 80).map((x) => Math.max(0, Math.min(MAX_SCORE, Math.round(x)))) : [];
  return {
    mode: raw.m,
    questions: raw.q,
    name: cleanName(raw.n) || 'A friend',
    score: Math.max(0, Math.min(MAX_SCORE, Math.round(raw.p))),
    rounds,
  };
}

/** The link to send: this page with the challenge after a #, so it never reaches a server. */
export function challengeUrl(code, href = globalThis.location?.href ?? '') {
  const base = href.split('#')[0];
  return `${base}#${CHALLENGE_PARAM}=${code}`;
}

/** The challenge in a page address, if any. */
export function challengeFromHash(hash = globalThis.location?.hash ?? '') {
  const match = /^#?c=([A-Za-z0-9_-]+)$/.exec(hash);
  return match ? decodeChallenge(match[1]) : null;
}

/** Who won: 'win', 'lose' or 'tie', and by how much. */
export function verdictOf(mine, theirs) {
  if (mine > theirs) return { outcome: 'win', by: mine - theirs };
  if (mine < theirs) return { outcome: 'lose', by: theirs - mine };
  return { outcome: 'tie', by: 0 };
}

/** The message that goes with a shared link. */
export function shareText({ mode, score, name }) {
  const who = cleanName(name);
  return `${who ? `${who} scored` : 'I scored'} ${score.toLocaleString('en-US')} in ${GAME_MODES[mode].label} on Globe Explorer. Same questions, your turn: can you beat it?`;
}

/** The player's name for challenges, remembered on this device. */
export function readName() {
  try {
    return cleanName(globalThis.localStorage?.getItem(NAME_KEY) ?? '');
  } catch {
    return '';
  }
}

export function saveName(name) {
  try {
    globalThis.localStorage?.setItem(NAME_KEY, cleanName(name));
  } catch {
    // storage is optional
  }
}
