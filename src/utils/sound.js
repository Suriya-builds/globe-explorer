/**
 * Little game sounds, made on the fly with Web Audio (no sound files, so no
 * licences to worry about). Every call is safe when audio isn't available.
 */
let ctx = null;

function audio() {
  if (ctx) return ctx;
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) return null;
  try {
    ctx = new Ctx();
  } catch {
    return null;
  }
  return ctx;
}

function tone(ac, { freq, to = freq, start = 0, length = 0.15, type = 'triangle', volume = 0.18 }) {
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

const SOUNDS = {
  tap: [{ freq: 660, length: 0.06, type: 'square', volume: 0.06 }],
  tick: [{ freq: 1200, length: 0.04, type: 'square', volume: 0.04 }],
  right: [
    { freq: 784, length: 0.1 },
    { freq: 1175, start: 0.08, length: 0.18 },
  ],
  wrong: [{ freq: 220, to: 130, length: 0.3, type: 'sawtooth', volume: 0.1 }],
  win: [523, 659, 784, 1047].map((freq, i) => ({ freq, start: i * 0.09, length: 0.22 })),
  stamp: [
    { freq: 140, to: 60, length: 0.18, type: 'square', volume: 0.2 },
    { freq: 1568, start: 0.1, length: 0.25, volume: 0.08 },
  ],
  levelup: [523, 784, 1047, 1568].map((freq, i) => ({ freq, start: i * 0.07, length: 0.3, type: 'square', volume: 0.07 })),
};

/** Plays a named sound, unless muted or audio isn't available. */
export function play(name, muted = false) {
  if (muted || !SOUNDS[name]) return;
  const ac = audio();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') ac.resume();
    for (const note of SOUNDS[name]) tone(ac, note);
  } catch {
    // a sound is never worth an error
  }
}

const MUTE_KEY = 'globe-explorer:muted';

export function readMuted() {
  try {
    return globalThis.localStorage?.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted) {
  try {
    globalThis.localStorage?.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // optional
  }
}
