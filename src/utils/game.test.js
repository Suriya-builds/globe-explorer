import { describe, expect, it } from 'vitest';
import {
  GAME_MODES, MAX_SCORE, MODE_ORDER, choicePoints, distanceKm, globePoints, grade, makeGame, mysteryClues, redact, roundMax,
  streakBonus, questionSeconds, dateKey,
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
    // "People's" in an official name must not blank out the word "people" in a clue
    const dprk = { name: 'North Korea', officialName: "Democratic People's Republic of Korea" };
    expect(redact('About 25.7 million people live here.', dprk)).toBe('About 25.7 million people live here.');
    expect(redact('People here speak Korean.', dprk)).toBe('People here speak ▇▇▇.');
    expect(redact('It’s in South-eastern Asia.', { name: 'South Korea' })).toBe('It’s in South-eastern Asia.');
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
    const shapes = new Set(pool.map((e) => e.code));
    for (const mode of MODE_ORDER) {
      const qs = makeGame(mode, pool, seededRng(3), { shapes });
      expect(qs.length).toBeGreaterThan(0);
      if (mode === 'blitz') {
        for (const q of qs) expect(q.mode).toBe('pinpoint');
        continue;
      }
      expect(qs.length).toBeLessThanOrEqual(GAME_MODES[mode].rounds);
      const subjects = qs.map((q) => q.subject ?? q.answer);
      expect(new Set(subjects).size).toBe(qs.length);
      for (const q of qs) expect(q.mode).toBe(mode);
    }
  });

  it('Shape Shifter needs outlines and never shows a flag', () => {
    expect(makeGame('silhouette', pool, seededRng(2))).toEqual([]);
    const qs = makeGame('silhouette', pool, seededRng(2), { shapes: new Set(pool.map((e) => e.code)) });
    for (const q of qs) {
      expect(q.prompt).toBe('Which country has this shape?');
      expect(q.flag).toBeUndefined();
      expect(q.options.map((o) => o.code)).toContain(q.answer);
    }
  });

  it('Higher or Lower chains countries and gets each answer right', () => {
    const qs = makeGame('higherlower', pool, seededRng(4));
    expect(qs.length).toBeGreaterThan(1);
    const by = new Map(pool.map((e) => [e.code, e]));
    qs.forEach((q, i) => {
      if (i > 0) expect(q.a).toBe(qs[i - 1].b);
      const more = by.get(q.b)[q.stat] > by.get(q.a)[q.stat];
      expect(q.answer).toBe(more ? 'higher' : 'lower');
      expect(q.options.map((o) => o.code)).toEqual(['higher', 'lower']);
      expect(q.subject).toBe(q.b);
    });
  });

  it('the daily trip mixes kinds and is the same for everyone on a day', () => {
    const shapes = new Set(pool.map((e) => e.code));
    const a = makeGame('daily', pool, seededRng(1), { shapes, today: '2026-12-14' });
    const b = makeGame('daily', pool, seededRng(99), { shapes, today: '2026-12-14' });
    const c = makeGame('daily', pool, seededRng(1), { shapes, today: '2026-12-15' });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(new Set(a.map((q) => q.mode)).size).toBeGreaterThan(3);
    expect(new Set(a.map((q) => q.subject ?? q.answer)).size).toBe(a.length);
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

describe('streaks and timing', () => {
  it('pays a growing bonus from three right in a row, capped at +50%', () => {
    expect(streakBonus(1000, 2)).toBe(0);
    expect(streakBonus(1000, 3)).toBe(100);
    expect(streakBonus(1000, 5)).toBe(300);
    expect(streakBonus(1000, 30)).toBe(500);
    expect(streakBonus(0, 9)).toBe(0);
  });

  it('times daily rounds by their kind', () => {
    expect(questionSeconds('daily', 'mystery')).toBe(60);
    expect(questionSeconds('daily', 'flags')).toBe(15);
    expect(questionSeconds('flags', 'flags')).toBe(15);
  });

  it('Map Blitz only scores exact finds', () => {
    expect(globePoints('blitz', { correct: true })).toBe(500);
    expect(globePoints('blitz', { correct: false, km: 10 })).toBe(0);
  });

  it('writes the date as YYYY-MM-DD', () => {
    expect(dateKey(new Date(2026, 11, 4, 9).getTime())).toBe('2026-12-04');
  });
});

describe('mystery clue wording', () => {
  it('says "the Americas"', () => {
    expect(mysteryClues({ name: 'Peru', region: 'Americas' }).join(' ')).toMatch(/It’s in the Americas\./);
  });
});

describe('no repeats', () => {
  it('asks about countries the player has not seen lately first, then the oldest ones', async () => {
    const { freshFirst } = await import('./quiz');
    const order = freshFirst(pool, seededRng(1), ['FRA', 'DEU', 'ESP']).map((e) => e.code);
    expect(order.slice(0, 3).sort()).toEqual(['IND', 'ITA', 'POL']);
    expect(order.slice(3)).toEqual(['FRA', 'DEU', 'ESP']);
    expect(freshFirst(pool, seededRng(1)).map((e) => e.code).sort()).toEqual(pool.map((e) => e.code).sort());
  });

  it('remembers what was asked for each kind, newest last, without duplicates and with a limit', async () => {
    const { rememberAsked, RECENT_LIMIT } = await import('./game');
    let recent = rememberAsked({}, [{ kind: 'flags', subject: 'FRA' }, { kind: 'capitals', subject: 'DEU' }, { kind: 'flags', subject: 'ESP' }]);
    expect(recent).toEqual({ flags: ['FRA', 'ESP'], capitals: ['DEU'] });
    recent = rememberAsked(recent, [{ kind: 'flags', subject: 'FRA' }, { kind: null, subject: 'ITA' }]);
    expect(recent.flags).toEqual(['ESP', 'FRA']);
    const many = Array.from({ length: RECENT_LIMIT + 10 }, (_, i) => ({ kind: 'flags', subject: `C${String(i).padStart(2, '0')}` }));
    expect(rememberAsked({}, many).flags).toHaveLength(RECENT_LIMIT);
  });

  it('the next game of a mode starts with the countries the last one skipped', () => {
    const six = [...pool, country('PRT', 'Portugal', { capital: ['Lisbon'], population: 10_000_000 }), country('NLD', 'Netherlands', { capital: ['Amsterdam'], population: 17_000_000 })];
    const first = makeGame('capitals', six, seededRng(3)).slice(0, 4);
    const recent = { capitals: first.map((q) => q.answer) };
    const second = makeGame('capitals', six, seededRng(3), { recent });
    const firstCodes = new Set(first.map((q) => q.answer));
    // the four not asked last time come first
    expect(second.slice(0, 4).every((q) => !firstCodes.has(q.answer))).toBe(true);
  });

  it('every third capital question and every fourth flag question is asked the other way round', async () => {
    const { makeRound } = await import('./quiz');
    const caps = makeRound('capitals', pool, seededRng(2), 6);
    expect(caps[2].prompt).toMatch(/ is the capital of which country\?$/);
    expect(caps[2].options.map((o) => o.label)).toContain(pool.find((e) => e.code === caps[2].answer).name);
    expect(caps[0].prompt).toMatch(/^What is the capital of /);
    const flags = makeRound('flags', pool, seededRng(2), 6);
    expect(flags[3].prompt).toMatch(/^Which flag belongs to /);
    expect(flags[3].options.every((o) => o.flagOnly && /^Flag \d$/.test(o.label))).toBe(true);
    // Shape Shifter keeps one style: an outline and four names
    expect(makeRound('flags', pool, seededRng(2), 6, { variety: false }).every((q) => !q.reverse)).toBe(true);
  });
});

describe('the 10,000 top score is real', () => {
  it('adds base points and streak bonus until the game reaches 10,000, then nothing more', async () => {
    const { cappedPoints } = await import('./game');
    expect(cappedPoints(0, 1000, 1)).toEqual({ base: 1000, bonus: 0, points: 1000, capped: false });
    expect(cappedPoints(0, 1000, 5)).toEqual({ base: 1000, bonus: 300, points: 1300, capped: false });
    expect(cappedPoints(9500, 1000, 5)).toEqual({ base: 500, bonus: 0, points: 500, capped: true });
    expect(cappedPoints(9000, 800, 4)).toEqual({ base: 800, bonus: 160, points: 960, capped: false });
    expect(cappedPoints(9900, 100, 6)).toEqual({ base: 100, bonus: 0, points: 100, capped: true });
    expect(cappedPoints(10000, 1000, 9).points).toBe(0);
  });

  it('a perfect, instant run of every mode adds up to exactly 10,000, not more', async () => {
    const { cappedPoints, choicePoints, globePoints, KINDS } = await import('./game');
    for (const mode of [...MODE_ORDER]) {
      const cfg = GAME_MODES[mode];
      const rounds = cfg.blitz ? 40 : cfg.rounds; // Map Blitz: twice the 20 finds that make 10,000
      let total = 0;
      for (let i = 0; i < rounds; i++) {
        const onGlobe = KINDS[mode]?.onGlobe || cfg.blitz;
        const base = onGlobe ? globePoints(mode, { correct: true }) : choicePoints(mode, { correct: true, msLeft: 60_000 });
        total += cappedPoints(total, base, i + 1).points;
      }
      expect(total, mode).toBe(MAX_SCORE);
    }
  });
});

describe('daily trip day', () => {
  it('uses the UTC day, so players in every time zone get the same trip at the same moment', async () => {
    const { dailyKey } = await import('./game');
    // 2 Jan 2027, 02:00 in India is still 1 Jan in UTC
    const ms = Date.UTC(2027, 0, 1, 20, 30);
    expect(dailyKey(ms)).toBe('2027-01-01');
    const a = makeGame('daily', pool, seededRng(1), { today: dailyKey(ms) }).map((q) => q.subject ?? q.answer);
    const b = makeGame('daily', pool, seededRng(99), { today: dailyKey(ms + 60_000) }).map((q) => q.subject ?? q.answer);
    expect(a).toEqual(b);
  });
});
