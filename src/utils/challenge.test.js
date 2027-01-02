import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { challengeFromHash, challengeUrl, cleanName, decodeChallenge, encodeChallenge, shareText, verdictOf } from './challenge';
import { MODE_ORDER, makeGame, packQuestions, unpackQuestions } from './game';
import { award, emptyProfile, markChallengeSent } from './profile';
import { buildCountryIndex } from './countryIndex';
import { outlineMap } from './outline';
import { seededRng } from './quiz';

const root = process.cwd();
const snapshot = JSON.parse(readFileSync(resolve(root, 'snapshot/countries-snapshot.json'), 'utf8'));
const shapesF = JSON.parse(readFileSync(resolve(root, 'snapshot/countries.geojson'), 'utf8')).features;
const index = buildCountryIndex(shapesF, snapshot);
const entries = [...index.values()];
const shapes = outlineMap(shapesF);

describe('friend challenge links', () => {
  it('give the friend exactly the same questions, in every game', () => {
    for (const mode of MODE_ORDER) {
      for (const seed of [1, 2, 3]) {
        const questions = makeGame(mode, entries, seededRng(seed), { shapes, recent: {} });
        const code = encodeChallenge({ mode, questions: packQuestions(questions), name: 'Suri', score: 6400, rounds: questions.map(() => 640) });
        const back = decodeChallenge(code);
        expect(back.mode).toBe(mode);
        expect(unpackQuestions(mode, back.questions, index), mode).toEqual(questions);
      }
    }
  });

  it('stay short enough to paste anywhere', () => {
    const flags = makeGame('flags', entries, seededRng(4), {});
    expect(challengeUrl(encodeChallenge({ mode: 'flags', questions: packQuestions(flags), name: 'Suri', score: 9000 }), 'https://x.io/g/').length).toBeLessThan(1000);
    const blitz = makeGame('blitz', entries, seededRng(4), {});
    expect(encodeChallenge({ mode: 'blitz', questions: packQuestions(blitz), name: 'Suri', score: 4000 }).length).toBeLessThan(2000);
  });

  it('carry the name, score and rounds, cleaned', () => {
    const code = encodeChallenge({ mode: 'capitals', questions: [['c', 'FRA', ['FRA', 'DEU'], 0]], name: '  Su\u202eri <b>  the great explorer of maps ', score: 12345, rounds: [900, -5] });
    const c = decodeChallenge(code);
    expect(c.name).toBe('Suri b the great exp');
    expect(c.score).toBe(10000);
    expect(c.rounds).toEqual([900, 0]);
    expect(decodeChallenge(encodeChallenge({ mode: 'flags', questions: [['f', 'FRA', ['FRA', 'DEU'], 0]], name: '', score: 1 })).name).toBe('A friend');
    expect(cleanName(42)).toBe('');
  });

  it('refuse broken, unknown or hand-made junk', () => {
    expect(decodeChallenge('not base64 !!')).toBeNull();
    expect(decodeChallenge('e30')).toBeNull(); // {}
    expect(decodeChallenge(encodeChallenge({ mode: 'daily', questions: [['p', 'FRA']], score: 1 }))).toBeNull();
    expect(decodeChallenge(encodeChallenge({ mode: 'tour', questions: [['p', 'FRA']], score: 1 }))).toBeNull();
    expect(decodeChallenge(encodeChallenge({ mode: 'flags', questions: [], score: 1 }))).toBeNull();
    // questions this data can't build
    expect(unpackQuestions('flags', [['f', 'XXX', ['XXX', 'FRA'], 0]], index)).toBeNull();
    expect(unpackQuestions('flags', [['f', 'FRA', ['DEU', 'ITA'], 0]], index)).toBeNull(); // answer not among the options
    expect(unpackQuestions('flags', [['c', 'FRA', ['FRA', 'DEU'], 0]], index)).toBeNull(); // wrong kind for the game
    expect(unpackQuestions('pinpoint', 'junk', index)).toBeNull();
  });

  it('sit after the # so they never reach a server, and are read back from the address', () => {
    const code = encodeChallenge({ mode: 'pinpoint', questions: [['p', 'IND']], name: 'Suri', score: 3000 });
    const url = challengeUrl(code, 'https://suriya-builds.github.io/globe-explorer/#old');
    expect(url).toBe(`https://suriya-builds.github.io/globe-explorer/#c=${code}`);
    expect(challengeFromHash(`#c=${code}`)).toMatchObject({ mode: 'pinpoint', name: 'Suri', score: 3000 });
    expect(challengeFromHash('#something')).toBeNull();
    expect(challengeFromHash('')).toBeNull();
  });

  it('say who won', () => {
    expect(verdictOf(7000, 6500)).toEqual({ outcome: 'win', by: 500 });
    expect(verdictOf(6000, 6500)).toEqual({ outcome: 'lose', by: 500 });
    expect(verdictOf(5000, 5000)).toEqual({ outcome: 'tie', by: 0 });
    expect(shareText({ mode: 'flags', score: 7420, name: 'Suri' })).toBe('Suri scored 7,420 in Flag Frenzy on Globe Explorer. Same questions, your turn: can you beat it?');
  });
});

describe('challenge rewards', () => {
  it('beating a friend gives the Rival stamp and 25 coins; losing gives neither', () => {
    const base = { mode: 'flags', results: [], score: 7000, grade: 'A', bestStreak: 0, today: '2027-01-02' };
    const won = award(emptyProfile(), { ...base, challenge: { outcome: 'win', by: 300 } });
    const lost = award(emptyProfile(), { ...base, challenge: { outcome: 'lose', by: 300 } });
    expect(won.profile.stamps.rival).toBe('2027-01-02');
    expect(lost.profile.stamps.rival).toBeUndefined();
    // the Rival stamp itself is also worth 10
    expect(won.gain.coins - lost.gain.coins).toBe(25 + 10);
  });

  it('sending a challenge stamps the passport once', () => {
    const p = markChallengeSent(emptyProfile(), '2027-01-02');
    expect(p.stamps.challenger).toBe('2027-01-02');
    expect(markChallengeSent(p, '2027-01-05').stamps.challenger).toBe('2027-01-02');
  });
});
