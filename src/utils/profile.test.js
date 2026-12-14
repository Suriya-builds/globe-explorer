import { describe, expect, it } from 'vitest';
import { LEVELS, STAMPS, award, cleanProfile, emptyProfile, levelOf, xpFor } from './profile';
import { outlinePath } from './outline';

const game = (extra = {}) => ({ mode: 'flags', results: [{ correct: true }, { correct: false }], score: 4000, grade: 'C', bestStreak: 1, today: '2026-12-14', ...extra });

describe('levels', () => {
  it('starts at level 1 and climbs with XP', () => {
    expect(levelOf(0)).toMatchObject({ level: 1, title: 'Day tripper', next: 300 });
    expect(levelOf(300).level).toBe(2);
    expect(levelOf(1000)).toMatchObject({ level: 3, title: 'Explorer', toNext: 500 });
    expect(levelOf(10 ** 7)).toMatchObject({ level: LEVELS.length, next: null, progress: 1 });
  });

  it('gives XP for playing as well as for scoring', () => {
    expect(xpFor(0)).toBe(20);
    expect(xpFor(10000)).toBe(270);
  });
});

describe('award', () => {
  it('gives the first stamp and XP after any game', () => {
    const { profile, gain } = award(emptyProfile(), game());
    expect(gain.xp).toBe(120);
    expect(gain.newStamps).toEqual(['first-trip']);
    expect(profile.played.flags).toBe(1);
    expect(award(profile, game()).gain.newStamps).toEqual([]);
  });

  it('stamps a perfect game, long streaks and an S grade', () => {
    const { gain } = award(emptyProfile(), game({ results: Array(10).fill({ correct: true }), bestStreak: 10, grade: 'S', score: 9800 }));
    expect(gain.newStamps).toEqual(expect.arrayContaining(['bullseye', 'streak-5', 'streak-10', 'grade-s']));
  });

  it('counts daily trips on days in a row', () => {
    let p = emptyProfile();
    for (const day of ['2026-12-12', '2026-12-13', '2026-12-14']) p = award(p, game({ mode: 'daily', today: day })).profile;
    expect(p.daily).toEqual({ last: '2026-12-14', streak: 3 });
    expect(p.stamps['daily-3']).toBeTruthy();
    // a gap starts the streak again; replaying the same day changes nothing
    p = award(p, game({ mode: 'daily', today: '2026-12-16' })).profile;
    expect(p.daily.streak).toBe(1);
    expect(award(p, game({ mode: 'daily', today: '2026-12-16' })).profile.daily.streak).toBe(1);
  });

  it('a level up is reported', () => {
    const { gain } = award({ ...emptyProfile(), xp: 290 }, game());
    expect(gain.levelUp).toBe(true);
    expect(gain.after.level).toBe(2);
  });

  it('every stamp can be described', () => {
    for (const s of STAMPS) expect(s.how).toMatch(/\.$/);
  });
});

describe('cleanProfile', () => {
  it('repairs broken or hostile stored data', () => {
    expect(cleanProfile(null)).toEqual(emptyProfile());
    expect(cleanProfile({ xp: 'lots', played: { hack: 3, flags: 2 }, stamps: { bogus: 'x', daily: '2026-01-01' }, daily: 5 })).toEqual({
      xp: 0, played: { flags: 2 }, stamps: { daily: '2026-01-01' }, daily: { last: null, streak: 0 },
    });
  });
});

describe('outline', () => {
  const square = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] };

  it('fits a shape inside the box', () => {
    const d = outlinePath(square, 200, 150, 8);
    const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
    expect(Math.min(...nums)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...nums)).toBeLessThanOrEqual(192);
    expect(d.startsWith('M')).toBe(true);
  });

  it('joins shapes split by the 180° line and drops far-off islands', () => {
    const russia = {
      type: 'MultiPolygon',
      coordinates: [
        [[[170, 60], [180, 60], [180, 70], [170, 70], [170, 60]]],
        [[[-180, 60], [-170, 60], [-170, 70], [-180, 70], [-180, 60]]],
        [[[0, -50], [1, -50], [1, -49], [0, -50]]],
      ],
    };
    const d = outlinePath(russia);
    expect(d.match(/M/g)).toHaveLength(2);
    expect(outlinePath(null)).toBeNull();
  });
});
