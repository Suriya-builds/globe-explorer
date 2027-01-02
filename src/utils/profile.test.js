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
      xp: 0, played: { flags: 2 }, stamps: { daily: '2026-01-01' }, daily: { last: null, streak: 0 }, tour: { legs: {}, done: {} },
      coins: 0,
      owned: { 'globe-classic': true, 'pin-sun': true, 'card-airmail': true, 'sky-night': true },
      equipped: { globe: 'globe-classic', pin: 'pin-sun', card: 'card-airmail', sky: 'sky-night' },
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

describe('coins and the skin shop', () => {
  it('pays coins for score, streak, the daily trip and new stamps', async () => {
    const { coinsFor } = await import('./shop');
    expect(coinsFor({ score: 5000 })).toBe(50);
    expect(coinsFor({ score: 5099, bestStreak: 3 })).toBe(56);
    expect(coinsFor({ score: 0, bestStreak: 40 })).toBe(20); // streak part tops out at 10 answers
    expect(coinsFor({ score: 1000, daily: true, newStamps: 2 })).toBe(10 + 25 + 20);
    expect(coinsFor({ score: -50 })).toBe(0);
  });

  it('adds coins when a game finishes and says how many in the gain', () => {
    const { profile, gain } = award(emptyProfile(), { mode: 'flags', results: [{ correct: true }], score: 4200, grade: 'C', bestStreak: 1, today: '2026-12-14' });
    // 42 for the score, 2 for the streak, 10 each for the First trip and Bullseye stamps
    expect(gain.newStamps).toEqual(['first-trip', 'bullseye']);
    expect(gain.coins).toBe(64);
    expect(profile.coins).toBe(64);
    const again = award(profile, { mode: 'flags', results: [{ correct: false }], score: 1000, grade: 'D', bestStreak: 0, today: '2026-12-14' });
    expect(again.profile.coins).toBe(64 + 10);
  });

  it('a first skin is in reach after two or three ordinary games', async () => {
    const { SKINS, coinsFor } = await import('./shop');
    const cheapest = Math.min(...SKINS.filter((s) => s.price > 0).map((s) => s.price));
    const perGame = coinsFor({ score: 4000, bestStreak: 3 });
    expect(Math.ceil(cheapest / perGame)).toBeLessThanOrEqual(3);
  });

  it('buys a skin, takes the coins, puts it on, and refuses what it cannot afford or already owns', async () => {
    const { buySkin, equipSkin } = await import('./shop');
    const rich = { ...emptyProfile(), coins: 260 };
    const bought = buySkin(rich, 'pin-candy');
    expect(bought.ok).toBe(true);
    expect(bought.profile.coins).toBe(160);
    expect(bought.profile.owned['pin-candy']).toBe(true);
    expect(bought.profile.equipped.pin).toBe('pin-candy');
    expect(buySkin(bought.profile, 'pin-candy')).toMatchObject({ ok: false, reason: 'owned' });
    expect(buySkin(bought.profile, 'globe-neon')).toMatchObject({ ok: false, reason: 'coins', profile: bought.profile });
    expect(buySkin(bought.profile, 'nope')).toMatchObject({ ok: false, reason: 'unknown' });
    // switch back to a free skin, and ignore skins not owned
    const back = equipSkin(bought.profile, 'pin-sun');
    expect(back.equipped.pin).toBe('pin-sun');
    expect(equipSkin(back, 'globe-neon')).toBe(back);
  });

  it('cleans stored shop data: no negative or fake coins, no skins that were never bought', () => {
    const p = cleanProfile({ coins: -20, owned: { 'globe-neon': 'yes', 'card-sunset': true, hack: true }, equipped: { globe: 'globe-neon', card: 'card-sunset', pin: 'card-sunset' } });
    expect(p.coins).toBe(0);
    expect(p.owned).toEqual({ 'globe-classic': true, 'pin-sun': true, 'card-airmail': true, 'sky-night': true, 'card-sunset': true });
    expect(p.equipped).toEqual({ globe: 'globe-classic', pin: 'pin-sun', card: 'card-sunset', sky: 'sky-night' });
    expect(cleanProfile({ coins: 123.9 }).coins).toBe(123);
  });
});
