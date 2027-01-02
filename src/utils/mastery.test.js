import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  MAX_BOX,
  REVIEW_GAP_MS,
  addDays,
  atlasSummary,
  cleanMastery,
  dueForReview,
  isFound,
  markFound,
  masteryColor,
  masteryPct,
  newlyMasteredContinents,
  recordAnswers,
} from './mastery';
import { makeGame } from './game';
import { makeLeg } from './tour';
import { award, emptyProfile } from './profile';
import { buildCountryIndex } from './countryIndex';
import { outlineMap } from './outline';
import { seededRng } from './quiz';

const day = (key, h = 12) => Date.parse(`${key}T${String(h).padStart(2, '0')}:00:00`);
const right = (code) => ({ subject: code, correct: true });
const wrong = (code) => ({ subject: code, correct: false });

describe('country mastery', () => {
  it('counts answers and climbs a step per right answer, but only when the country is due', () => {
    let m = {};
    ({ mastery: m } = recordAnswers(m, [right('FRA')], day('2027-01-02')));
    expect(m.FRA).toMatchObject({ seen: 1, right: 1, box: 1, due: '2027-01-02' });
    ({ mastery: m } = recordAnswers(m, [right('FRA')], day('2027-01-02', 13)));
    expect(m.FRA).toMatchObject({ box: 2, due: '2027-01-03' });
    // again the same day: counted, but not due, so no step
    ({ mastery: m } = recordAnswers(m, [right('FRA')], day('2027-01-02', 14)));
    expect(m.FRA).toMatchObject({ seen: 3, right: 3, box: 2 });
    expect(masteryPct(m.FRA)).toBe(40);
  });

  it('takes several days to master a country, and says when it happens', () => {
    let m = {};
    let mastered = [];
    const days = ['2027-01-02', '2027-01-02', '2027-01-03', '2027-01-06', '2027-01-13'];
    for (const d of days) ({ mastery: m, newlyMastered: mastered } = recordAnswers(m, [right('PER')], day(d)));
    expect(m.PER.box).toBe(MAX_BOX);
    expect(mastered).toEqual(['PER']);
    expect(m.PER.mastered).toBe('2027-01-13');
    expect(masteryPct(m.PER)).toBe(100);
    // a later right answer doesn't master it a second time
    expect(recordAnswers(m, [right('PER')], day('2027-02-01')).newlyMastered).toEqual([]);
  });

  it('a wrong answer drops two steps and makes the country due again', () => {
    let m = { IND: { seen: 4, right: 4, box: 4, due: '2027-01-20', last: 0 } };
    ({ mastery: m } = recordAnswers(m, [wrong('IND')], day('2027-01-05')));
    expect(m.IND).toMatchObject({ seen: 5, right: 4, box: 2, due: '2027-01-05' });
  });

  it('brings missed countries back in a later game, weakest first, but not in the very next minutes', () => {
    const now = day('2027-01-05');
    const m = {
      AAA: { seen: 2, right: 0, box: 0, due: '2027-01-05', last: now - REVIEW_GAP_MS - 1 },
      BBB: { seen: 3, right: 2, box: 2, due: '2027-01-04', last: now - 86_400_000 },
      CCC: { seen: 1, right: 0, box: 0, due: '2027-01-05', last: now - 1000 }, // just missed: not yet
      DDD: { seen: 5, right: 5, box: 5, due: '2027-01-01', last: 0 }, // mastered
      EEE: { seen: 1, right: 1, box: 1, due: '2027-01-09', last: 0 }, // not due
    };
    expect(dueForReview(m, now)).toEqual(['AAA', 'BBB']);
  });

  it('remembers countries found on the globe without counting them as answers', () => {
    const m = markFound({}, 'JPN');
    expect(isFound(m.JPN)).toBe(true);
    expect(m.JPN.seen).toBe(0);
    expect(markFound(m, 'JPN')).toBe(m);
  });

  it('cleans stored data', () => {
    expect(
      cleanMastery({ FRA: { seen: 3, right: 9, box: 12, due: 'soon', found: 'yes' }, bad: { seen: 1 }, ITA: { seen: 0 }, ESP: { found: true } }),
    ).toEqual({ FRA: { seen: 3, right: 3, box: 5, last: 0 }, ESP: { seen: 0, right: 0, box: 0, last: 0, found: true } });
    expect(cleanMastery('junk')).toEqual({});
  });

  it('colours: grey when not met, warmer to greener as it’s learnt, gold when mastered', () => {
    expect(masteryColor(undefined)).toBe('#8a8fbd');
    expect(masteryColor({ seen: 1, box: 0 })).toBe('#f0384a');
    expect(masteryColor({ seen: 5, box: 5 })).toBe('#ffd700');
  });

  it('dates step over month ends', () => {
    expect(addDays('2027-01-30', 3)).toBe('2027-02-02');
  });
});

describe('mastery on the live site data', () => {
  const root = process.cwd();
  const snapshot = JSON.parse(readFileSync(resolve(root, 'snapshot/countries-snapshot.json'), 'utf8'));
  const shapesF = JSON.parse(readFileSync(resolve(root, 'snapshot/countries.geojson'), 'utf8')).features;
  const index = buildCountryIndex(shapesF, snapshot);
  const entries = [...index.values()];
  const shapes = outlineMap(shapesF);

  it('review countries come first in a game, at most 30% of it, then the usual no-repeat order', () => {
    const review = ['PER', 'KEN', 'NOR', 'VNM', 'CHL'];
    const flags = makeGame('flags', entries, seededRng(3), { shapes, review }).map((q) => q.answer);
    expect(flags.slice(0, 3)).toEqual(['PER', 'KEN', 'NOR']);
    expect(flags.filter((c) => review.includes(c))).toHaveLength(3);
    expect(new Set(flags).size).toBe(flags.length);
    // and the same seed without review is a normal game
    const plain = makeGame('flags', entries, seededRng(3), { shapes }).map((q) => q.answer);
    expect(plain.slice(0, 3)).not.toEqual(['PER', 'KEN', 'NOR']);
  });

  it('works for every kind of question, and World Tour legs only take their own continent’s', () => {
    for (const mode of ['pinpoint', 'silhouette', 'capitals', 'mystery']) {
      const qs = makeGame(mode, entries, seededRng(5), { shapes, review: ['BRA'] });
      expect(qs[0].subject ?? qs[0].answer, mode).toBe('BRA');
    }
    const leg = makeLeg('europe', 1, entries, seededRng(2), { shapes, review: ['BRA', 'NOR', 'PER', 'ITA'] });
    expect(leg.slice(0, 2).map((q) => q.answer)).toEqual(['NOR', 'ITA']);
  });

  it('sums up the atlas, and spots a continent mastered just now', () => {
    const before = {};
    const s0 = atlasSummary(before, entries);
    expect(s0.total).toBeGreaterThan(150);
    expect(s0.found).toBe(0);
    expect(s0.accuracy).toBeNull();
    const sa = s0.continents.find((c) => c.id === 'south-america');
    const after = {};
    for (const e of entries.filter((x) => x.region === 'Americas' && x.subregion === 'South America' && x.population >= 250_000 && x.hasDetails)) {
      after[e.code] = { seen: 5, right: 5, box: 5, last: 0 };
    }
    expect(Object.keys(after)).toHaveLength(sa.total);
    expect(newlyMasteredContinents(before, after, entries)).toEqual(['south-america']);
    const s1 = atlasSummary(after, entries);
    expect(s1.mastered).toBe(sa.total);
    expect(s1.accuracy).toBe(100);
  });
});

describe('mastery rewards', () => {
  const base = { mode: 'flags', results: [], score: 5000, grade: 'B', bestStreak: 0, today: '2027-01-02' };
  it('5 coins per country mastered, 50 per continent, and stamps', () => {
    const plain = award(emptyProfile(), base);
    const { profile, gain } = award(emptyProfile(), { ...base, mastery: { newCountries: ['FRA', 'PER'], newContinents: ['south-america'], mastered: 25, found: 50 } });
    expect(profile.stamps['master-1']).toBeTruthy();
    expect(profile.stamps['master-25']).toBeTruthy();
    expect(profile.stamps['collector-50']).toBeTruthy();
    expect(profile.stamps['continent-master']).toBeTruthy();
    // 10 + 50 for mastery, plus 10 for each of the 4 new stamps
    expect(gain.coins - plain.gain.coins).toBe(10 + 50 + 40);
  });
});
