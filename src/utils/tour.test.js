import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CONTINENTS,
  LEGS,
  canFly,
  cleanTour,
  continentOf,
  legTitle,
  makeLeg,
  recordLeg,
  starsFor,
  tourView,
} from './tour';
import { award, cleanProfile, emptyProfile } from './profile';
import { buySkin, cleanShop } from './shop';
import { buildCountryIndex } from './countryIndex';
import { outlineMap } from './outline';
import { seededRng } from './quiz';

const passAll = (tour, continent, today, score = 8000) => {
  let t = tour;
  let last = null;
  for (let leg = 1; leg <= LEGS.length; leg++) {
    last = recordLeg(t, { continent, leg, score, today });
    t = last.tour;
  }
  return { tour: t, last };
};

describe('World Tour rules', () => {
  it('puts each country on one continent, splitting the Americas at South America', () => {
    expect(continentOf({ region: 'Europe' })).toBe('europe');
    expect(continentOf({ region: 'Americas', subregion: 'South America' })).toBe('south-america');
    expect(continentOf({ region: 'Americas', subregion: 'Caribbean' })).toBe('north-america');
    expect(continentOf({ region: 'Americas', subregion: 'Central America' })).toBe('north-america');
    expect(continentOf({ region: 'Antarctic' })).toBeNull();
    expect(continentOf(undefined)).toBeNull();
  });

  it('gives stars at 5,000, 7,000 and 8,500', () => {
    expect([0, 4999, 5000, 6999, 7000, 8499, 8500, 10000].map(starsFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('starts in Europe on leg 1, with everything else locked', () => {
    const view = tourView(cleanTour(null), '2027-01-02');
    expect(view.current.id).toBe('europe');
    expect(view.continents.map((c) => c.state)).toEqual(['open', 'locked', 'locked', 'locked', 'locked', 'locked']);
    expect(view.continents[0].legs.map((l) => l.state)).toEqual(['open', 'locked', 'locked', 'locked', 'locked']);
    expect(view.maxStars).toBe(90);
    expect(canFly(cleanTour(null), '2027-01-02', 'europe', 1)).toBe(true);
    expect(canFly(cleanTour(null), '2027-01-02', 'europe', 2)).toBe(false);
    expect(canFly(cleanTour(null), '2027-01-02', 'africa', 1)).toBe(false);
  });

  it('opens the next leg only after a pass (5,000 or more), and keeps the best score', () => {
    let r = recordLeg(cleanTour(null), { continent: 'europe', leg: 1, score: 4200, today: '2027-01-02' });
    expect(r.passed).toBe(false);
    expect(tourView(r.tour, '2027-01-02').continents[0].legs[1].state).toBe('locked');
    r = recordLeg(r.tour, { continent: 'europe', leg: 1, score: 7300, today: '2027-01-02' });
    expect(r).toMatchObject({ passed: true, stars: 2 });
    r = recordLeg(r.tour, { continent: 'europe', leg: 1, score: 5100, today: '2027-01-02' });
    expect(r.tour.legs['europe-1']).toEqual({ best: 7300, stars: 2 });
    expect(tourView(r.tour, '2027-01-02').continents[0].legs.map((l) => l.state)).toEqual(['done', 'open', 'locked', 'locked', 'locked']);
  });

  it('stamps a continent when its last leg is passed; the next visa comes the following day', () => {
    const { tour, last } = passAll(cleanTour(null), 'europe', '2027-01-02');
    expect(last.continentDone).toBe('europe');
    expect(last.worldExplorer).toBe(false);
    expect(tour.done.europe).toBe('2027-01-02');
    expect(tourView(tour, '2027-01-02').continents[1].state).toBe('visa');
    expect(canFly(tour, '2027-01-02', 'africa', 1)).toBe(false);
    expect(tourView(tour, '2027-01-03').continents[1].state).toBe('open');
    expect(canFly(tour, '2027-01-03', 'africa', 1)).toBe(true);
    // replaying a stamped leg is always allowed, for stars
    expect(canFly(tour, '2027-01-02', 'europe', 3)).toBe(true);
  });

  it('takes at least six days to finish, and the last continent makes a World Explorer', () => {
    let tour = cleanTour(null);
    let last = null;
    const days = ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'];
    CONTINENTS.forEach((c, i) => {
      expect(tourView(tour, days[i]).current.id).toBe(c.id);
      ({ tour, last } = passAll(tour, c.id, days[i]));
    });
    expect(last.worldExplorer).toBe(true);
    const view = tourView(tour, '2027-01-08');
    expect(view.worldExplorer).toBe(true);
    expect(view.done).toBe(6);
  });

  it('cleans stored progress: unknown legs, broken scores and bad dates are dropped', () => {
    expect(cleanTour({ legs: { 'europe-1': { best: 12000 }, 'mars-1': { best: 9000 }, 'asia-9': { best: 9000 }, 'africa-2': { best: 'x' } }, done: { europe: 'yesterday', asia: '2027-01-01' } })).toEqual({
      legs: { 'europe-1': { best: 10000, stars: 3 } },
      done: { asia: '2027-01-01' },
    });
    expect(cleanTour('junk')).toEqual({ legs: {}, done: {} });
  });

  it('names legs for the top bar', () => {
    expect(legTitle('south-america', 4)).toBe('South America · Leg 4: Shapes and sizes');
  });
});

describe('World Tour rewards', () => {
  const leg = (profile, continent, n, score = 8000, today = '2027-01-02') =>
    award(profile, { mode: 'tour', leg: { continent, leg: n }, results: [], score, grade: 'A', bestStreak: 0, today }).profile;

  it('a finished continent gives its stamp, its globe and 100 coins', () => {
    let p = emptyProfile();
    for (let n = 1; n < LEGS.length; n++) p = leg(p, 'europe', n);
    const before = p.coins;
    const { profile, gain } = award(p, { mode: 'tour', leg: { continent: 'europe', leg: 5 }, results: [], score: 8000, grade: 'A', bestStreak: 0, today: '2027-01-02' });
    expect(profile.stamps['tour-europe']).toBe('2027-01-02');
    expect(profile.owned['globe-alpine']).toBe(true);
    expect(gain.newSkins).toEqual(['globe-alpine']);
    expect(gain.leg).toMatchObject({ continentDone: 'europe', passed: true });
    // 80 for the score, 10 for the new stamp, 100 for the continent
    expect(profile.coins - before).toBe(80 + 10 + 100);
  });

  it('the whole tour gives the World Explorer stamp and the golden globe', () => {
    let p = emptyProfile();
    const days = ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'];
    CONTINENTS.forEach((c, i) => {
      for (let n = 1; n <= LEGS.length; n++) p = leg(p, c.id, n, 9000, days[i]);
    });
    expect(p.stamps['world-explorer']).toBe('2027-01-07');
    expect(p.owned['globe-gold']).toBe(true);
    expect(Object.keys(p.tour.done)).toHaveLength(6);
    // survives a reload
    expect(cleanProfile(JSON.parse(JSON.stringify(p))).owned['globe-gold']).toBe(true);
  });

  it('tour globes can’t be bought, and stored ones need their stamp', () => {
    const rich = { ...emptyProfile(), coins: 99999 };
    expect(buySkin(rich, 'globe-gold')).toMatchObject({ ok: false, reason: 'earned' });
    expect(cleanShop({ owned: { 'globe-jade': true } }).owned['globe-jade']).toBe(true); // owned flag kept
    expect(cleanShop({ stamps: { 'tour-asia': '2027-01-04' } }).owned['globe-jade']).toBe(true);
    expect(cleanShop({}).owned['globe-jade']).toBeUndefined();
  });
});

describe('World Tour legs on the live site data', () => {
  const root = process.cwd();
  const snapshot = JSON.parse(readFileSync(resolve(root, 'snapshot/countries-snapshot.json'), 'utf8'));
  const shapesF = JSON.parse(readFileSync(resolve(root, 'snapshot/countries.geojson'), 'utf8')).features;
  const index = buildCountryIndex(shapesF, snapshot);
  const entries = [...index.values()];
  const shapes = outlineMap(shapesF);

  it('every leg of every continent has six questions about that continent, no country twice', () => {
    for (const c of CONTINENTS) {
      for (let n = 1; n <= LEGS.length; n++) {
        for (const seed of [1, 7]) {
          const qs = makeLeg(c.id, n, entries, seededRng(seed * 10 + n), { shapes });
          expect(qs, `${c.id} leg ${n}`).toHaveLength(6);
          const who = qs.map((q) => q.subject ?? q.answer);
          expect(new Set(who).size, `${c.id} leg ${n}`).toBe(6);
          for (const code of who) expect(continentOf(index.get(code)), `${c.id} leg ${n} ${code}`).toBe(c.id);
          // multiple-choice options stay on the continent too
          for (const q of qs) for (const o of q.options ?? []) if (index.has(o.code)) expect(continentOf(index.get(o.code))).toBe(c.id);
        }
      }
    }
  });

  it('each leg asks the kinds of question it promises', () => {
    const kinds = (c, n) => makeLeg(c, n, entries, seededRng(n), { shapes }).map((q) => q.mode);
    expect(kinds('asia', 1)).toEqual(Array(6).fill('flags'));
    expect(kinds('asia', 3)).toEqual(Array(6).fill('pinpoint'));
    expect(kinds('africa', 4)).toEqual(['silhouette', 'silhouette', 'silhouette', 'higherlower', 'higherlower', 'higherlower']);
    expect(kinds('europe', 5)).toEqual(['mystery', 'mystery', 'pinpoint', 'silhouette', 'capitals', 'flags']);
  });
});
