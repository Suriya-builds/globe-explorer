import { describe, expect, it } from 'vitest';
import {
  GAME_MODES, MAX_SCORE, MODE_ORDER, choicePoints, distanceKm, globePoints, grade, makeGame, mysteryClues, redact, roundMax,
} from './game';
import { seededRng } from './quiz';

const country = (code, name, extra = {}) => ({
  code, name, hasDetails: true, hasShape: true, population: 5_000_000, area: 100_000, region: 'Europe',
  subregion: 'Western Europe', capital: ['Capital'], languages: ['Esperanto'], flag: { emoji: '🏳️' },
  center: { lat: 0, lng: 0 }, ...extra,
});
const pool = [
  country('FRA', 'France', { officialName: 'French Republic', languages: ['French'], capital: ['Paris'], area: 551_695 }),
  country('DEU', 'Germany', { population: 84_000_000, languages: ['German'], capital: ['Berlin'] }),
  country('ESP', 'Spain', { population: 48_000_000, languages: ['Spanish'], capital: ['Madrid'] }),
  country('ITA', 'Italy', { population: 59_000_000, languages: ['Italian'], capital: ['Rome'] }),
  country('POL', 'Poland', { population: 37_000_000, languages: ['Polish'], capital: ['Warsaw'], region: 'Europe', subregion: 'Central Europe' }),
  country('IND', 'India', { population: 1_400_000_000, languages: ['Hindi', 'English'], capital: ['New Delhi'], region: 'Asia', subregion: 'Southern Asia' }),
];

describe('game scoring', () => {
  it('every game is worth the same total', () => {
    for (const mode of MODE_ORDER) expect(roundMax(mode) * GAME_MODES[mode].rounds).toBe(MAX_SCORE);
  });

  it('measures great-circle distance', () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 0 })).toBe(0);
    // Paris to New Delhi is about 6,590 km
    expect(distanceKm({ lat: 48.86, lng: 2.35 }, { lat: 28.61, lng: 77.21 })).toBeGreaterThan(6500);
    expect(distanceKm({ lat: 48.86, lng: 2.35 }, { lat: 28.61, lng: 77.21 })).toBeLessThan(6700);
    expect(distanceKm(null, { lat: 0, lng: 0 })).toBeNull();
  });

  it('gives full points for the right country and fewer the further away', () => {
    expect(globePoints('pinpoint', { correct: true })).toBe(2000);
    const near = globePoints('pinpoint', { correct: false, km: 300 });
    const far = globePoints('pinpoint', { correct: false, km: 5000 });
    expect(near).toBeLessThan(2000);
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
    expect(globePoints('pinpoint', { correct: false, km: null })).toBe(0);
  });

  it('takes 15% off for each extra mystery clue', () => {
    expect(globePoints('mystery', { correct: true, cluesUsed: 1 })).toBe(2000);
    expect(globePoints('mystery', { correct: true, cluesUsed: 3 })).toBe(1400);
    expect(globePoints('mystery', { correct: true, cluesUsed: 9 })).toBe(800);
  });

  it('rewards fast right answers, gives nothing for wrong ones', () => {
    expect(choicePoints('flags', { correct: true, msLeft: 15_000 })).toBe(1000);
    expect(choicePoints('flags', { correct: true, msLeft: 0 })).toBe(500);
    expect(choicePoints('flags', { correct: true, msLeft: 7500 })).toBe(750);
    expect(choicePoints('flags', { correct: false, msLeft: 15_000 })).toBe(0);
  });

  it('grades a final score', () => {
    expect(grade(9500).letter).toBe('S');
    expect(grade(8000).letter).toBe('A');
    expect(grade(6000).letter).toBe('B');
    expect(grade(4000).letter).toBe('C');
    expect(grade(0).letter).toBe('D');
  });
});

describe('mystery clues', () => {
  it('hide the country name and words built on it', () => {
    expect(redact('The Indian Ocean is near India.', { name: 'India' })).toBe('The ▇▇▇ Ocean is near ▇▇▇.');
    expect(redact('Ordinary text', { name: 'Chad' })).toBe('Ordinary text');
  });

  it('never give the country away through its language', () => {
    for (const e of pool) {
      const text = mysteryClues(e).join(' ');
      expect(text).not.toMatch(new RegExp(e.name, 'i'));
    }
    const france = mysteryClues(pool[0]).join(' ');
    expect(france).not.toMatch(/French/);
    expect(mysteryClues(pool[4]).join(' ')).not.toMatch(/Polish/);
    // other languages stay
    expect(mysteryClues(pool[5]).join(' ')).toMatch(/Hindi, English/);
  });

  it('starts vague and ends with the capital hint, five at most', () => {
    const clues = mysteryClues(pool[0]);
    expect(clues.length).toBeLessThanOrEqual(5);
    expect(clues[0]).toMatch(/people live here/);
    expect(clues.at(-1)).toMatch(/starts with “P” and has 5 letters/);
  });
});

describe('makeGame', () => {
  it('builds a game for every mode', () => {
    for (const mode of MODE_ORDER) {
      const qs = makeGame(mode, pool, seededRng(3));
      expect(qs.length).toBeGreaterThan(0);
      expect(qs.length).toBeLessThanOrEqual(GAME_MODES[mode].rounds);
      if (mode !== 'population') expect(new Set(qs.map((q) => q.answer)).size).toBe(qs.length);
      for (const q of qs) expect(q.mode).toBe(mode);
    }
  });

  it('mystery rounds carry clues and no options', () => {
    const [q] = makeGame('mystery', pool, seededRng(1));
    expect(q.clues.length).toBeGreaterThan(2);
    expect(q.options).toEqual([]);
  });

  it('the same seed gives the same game', () => {
    expect(makeGame('flags', pool, seededRng(9))).toEqual(makeGame('flags', pool, seededRng(9)));
    expect(makeGame('nope', pool)).toEqual([]);
  });
});

describe('mystery clue wording', () => {
  it('says "the Americas"', () => {
    expect(mysteryClues({ name: 'Peru', region: 'Americas' }).join(' ')).toMatch(/It’s in the Americas\./);
  });
});
