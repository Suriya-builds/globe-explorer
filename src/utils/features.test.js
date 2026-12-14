import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { QUIZ_MODES, makeRound, quizPool, seededRng, shuffle, verdict } from './quiz';
import { rankFacts } from './facts';
import { formatPopulationWords, ordinal } from './format';
import { clearArticleCache, fetchArticle, normalizeArticle } from '../api/encyclopedia';
import { capFirst, capLines, clip, decodeEntities, properNames, toText } from '../../scripts/factbook-text.mjs';

const REGIONS = ['Asia', 'Europe', 'Africa', 'Americas'];
const fakeEntries = Array.from({ length: 40 }, (_, i) => ({
  code: `C${String.fromCharCode(65 + Math.floor(i / 26))}${String.fromCharCode(65 + (i % 26))}`,
  name: `Country ${i}`,
  region: REGIONS[i % 4],
  capital: [`Capital ${i}`],
  population: 300_000 * (i + 1) ** 2,
  area: 1000 * (40 - i),
  hasDetails: true,
  hasShape: i % 5 !== 0,
  flag: { emoji: '🏳️' },
  languages: i === 3 ? ['A', 'B', 'C'] : ['A'],
}));
// a tiny territory the quiz should skip
fakeEntries.push({ ...fakeEntries[0], code: 'TNY', name: 'Tiny', population: 1000 });

describe('quiz', () => {
  it('has four modes', () => {
    expect(Object.keys(QUIZ_MODES)).toEqual(['flags', 'capitals', 'find', 'population']);
  });

  it('seeded rng repeats and shuffle keeps every item', () => {
    const a = seededRng(7);
    const b = seededRng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    const list = [1, 2, 3, 4, 5, 6];
    const mixed = shuffle(list, seededRng(1));
    expect([...mixed].sort()).toEqual(list);
    expect(list).toEqual([1, 2, 3, 4, 5, 6]); // not changed in place
  });

  it('leaves out tiny places and shapeless ones in find mode', () => {
    expect(quizPool(fakeEntries, 'flags').some((e) => e.code === 'TNY')).toBe(false);
    expect(quizPool(fakeEntries, 'find').every((e) => e.hasShape)).toBe(true);
    expect(quizPool(fakeEntries, 'nope')).toEqual([]);
  });

  it.each(['flags', 'capitals'])('%s rounds have 10 questions of 4 distinct options with the answer among them', (mode) => {
    const round = makeRound(mode, fakeEntries, seededRng(3));
    expect(round).toHaveLength(10);
    expect(new Set(round.map((q) => q.answer)).size).toBe(10);
    for (const q of round) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.label)).size).toBe(4);
      expect(q.options.map((o) => o.code)).toContain(q.answer);
    }
    if (mode === 'capitals') expect(round[0].prompt).toMatch(/^What is the capital of Country \d+\?$/);
  });

  it('prefers distractors from the same region', () => {
    const [q] = makeRound('flags', fakeEntries, seededRng(5), 1);
    const region = (code) => fakeEntries.find((e) => e.code === code).region;
    expect(q.options.every((o) => region(o.code) === region(q.answer))).toBe(true);
  });

  it('population questions pair two countries and the answer has more people', () => {
    const round = makeRound('population', fakeEntries, seededRng(9));
    expect(round).toHaveLength(10);
    for (const q of round) {
      expect(q.options).toHaveLength(2);
      const [a, b] = q.options.map((o) => fakeEntries.find((e) => e.code === o.code));
      const bigger = a.population > b.population ? a : b;
      expect(q.answer).toBe(bigger.code);
      expect(Math.abs(a.population - b.population) / bigger.population).toBeGreaterThanOrEqual(0.1);
    }
  });

  it('find questions name the country and have no options', () => {
    const [q] = makeRound('find', fakeEntries, seededRng(2), 1);
    expect(q.options).toEqual([]);
    expect(q.prompt).toMatch(/^Find Country \d+ on the globe$/);
  });

  it('a small pool gives a shorter round', () => {
    expect(makeRound('flags', fakeEntries.slice(0, 4), seededRng(1))).toHaveLength(4);
    expect(makeRound('flags', [], seededRng(1))).toEqual([]);
  });

  it('verdict lines', () => {
    expect(verdict(10, 10)).toMatch(/Perfect/);
    expect(verdict(8, 10)).toMatch(/Brilliant/);
    expect(verdict(5, 10)).toMatch(/Solid/);
    expect(verdict(1, 10)).toMatch(/Good practice/);
    expect(verdict(0, 0)).toBe('');
  });
});

describe('ranked facts', () => {
  it('top country gets "more people than any other" and "largest"', () => {
    const biggest = { ...fakeEntries[39], area: 10_000_000 };
    const entries = [...fakeEntries.slice(0, 39), biggest];
    const facts = rankFacts(biggest, entries);
    const byLead = Object.fromEntries(facts.map((f) => [f.lead, f.text]));
    expect(byLead['Population rank']).toBe('Country 39 has more people than any other country.');
    expect(byLead['Size rank']).toBe('Country 39 is the largest country in the world by area.');
    expect(byLead['Share of humanity']).toMatch(/^Roughly 1 in every \d+ people on Earth lives in Country 39\.$/);
    expect(byLead.Crowding).toMatch(/^About \d+ people live in each square kilometre\./);
  });

  it('other ranks, languages and nothing for unknown data', () => {
    const facts = rankFacts(fakeEntries[3], fakeEntries);
    const byLead = Object.fromEntries(facts.map((f) => [f.lead, f.text]));
    expect(byLead['Population rank']).toMatch(/^Country 3 is the 37th most populous of 41/);
    expect(byLead['Size rank']).toMatch(/5th largest of 41/);
    expect(byLead.Languages).toBe('Country 3 lists 3 languages: A, B, C.');
    expect(rankFacts({ ...fakeEntries[3], hasDetails: false }, fakeEntries)).toEqual([]);
    expect(rankFacts(null, fakeEntries)).toEqual([]);
  });
});

describe('format helpers', () => {
  it('population in words', () => {
    expect(formatPopulationWords(1428627663)).toBe('1.4 billion');
    expect(formatPopulationWords(5_400_000)).toBe('5.4 million');
    expect(formatPopulationWords(38_000)).toBe('38,000');
    expect(formatPopulationWords(0)).toBe('—');
  });
  it('ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th',
    ]);
  });
});

describe('encyclopedia api', () => {
  const ok = (body) => ({ ok: true, status: 200, json: async () => body });

  it('normalizes and drops bad fields', () => {
    const a = normalizeArticle(
      {
        code: 'IND',
        name: 'India',
        summary: ['One', 3, ''],
        infobox: [{ label: 'Capital', value: 'New Delhi' }, { label: 'X', value: '' }, null],
        sections: [{ title: 'Empty', items: [] }, { title: 'Geo', items: [{ label: 'Climate', text: 'Hot' }] }],
        facts: 'nope',
        evil: '<script>',
      },
      'IND',
    );
    expect(a.summary).toEqual(['One']);
    expect(a.infobox).toEqual([{ label: 'Capital', value: 'New Delhi' }]);
    expect(a.sections).toEqual([{ title: 'Geo', items: [{ label: 'Climate', text: 'Hot' }] }]);
    expect(a.facts).toEqual([]);
    expect(a).not.toHaveProperty('evil');
    expect(() => normalizeArticle({ code: 'FRA' }, 'IND')).toThrow('not valid');
  });

  it('fetches once and caches', async () => {
    clearArticleCache();
    const fetchImpl = vi.fn(async () => ok({ code: 'IND', name: 'India' }));
    await fetchArticle('IND', { fetchImpl });
    const again = await fetchArticle('IND', { fetchImpl });
    expect(again.name).toBe('India');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toMatch(/data\/encyclopedia\/IND\.json$/);
  });

  it('gives clear errors', async () => {
    clearArticleCache();
    await expect(fetchArticle('india')).rejects.toMatchObject({ status: 400 });
    await expect(fetchArticle('ZZZ', { fetchImpl: async () => ({ ok: false, status: 404 }) })).rejects.toMatchObject({
      status: 404,
      message: expect.stringMatching(/no encyclopedia article/),
    });
    await expect(
      fetchArticle('ZZY', { fetchImpl: async () => ({ ok: true, status: 200, json: async () => JSON.parse('<html>') }) }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(fetchArticle('ZZX', { fetchImpl: async () => ({ ok: false, status: 500 }) })).rejects.toMatchObject({ status: 500 });
    await expect(
      fetchArticle('ZZW', { fetchImpl: async () => { throw new TypeError('offline'); } }),
    ).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/internet connection/) });
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    await expect(fetchArticle('ZZV', { fetchImpl: async () => { throw abort; } })).rejects.toBe(abort);
  });
});

describe('factbook text helpers', () => {
  it('decodes entities', () => {
    expect(decodeEntities('Fish &amp; chips &ndash; &#233;t&#xE9; &quot;x&quot;')).toBe('Fish & chips – été "x"');
  });
  it('turns HTML into plain text with paragraphs', () => {
    expect(toText('<p>Hello <b>world</b> .</p><p>Line<br>two</p>')).toBe('Hello world.\n\nLine\ntwo');
  });
  it('writes capitalised surnames normally and keeps Roman numerals and acronyms', () => {
    expect(properNames('President Droupadi MURMU (since 2022)')).toBe('President Droupadi Murmu (since 2022)');
    expect(properNames('King CHARLES III')).toBe('King Charles III');
    expect(properNames('President Donald J. TRUMP')).toBe('President Donald J. Trump');
    expect(properNames('Emmanuel MACRON; the EU and NATO')).toBe('Emmanuel Macron; the EU and NATO');
    expect(properNames('Ursula von der LEYEN')).toBe('Ursula von der Leyen');
  });
  it('capitalises and clips', () => {
    expect(capFirst('hot')).toBe('Hot');
    expect(capLines('a\nb')).toBe('A\nB');
    expect(clip('short', 10)).toBe('short');
    expect(clip('One two three. Four five six', 20)).toBe('One two three. …');
    expect(clip('one two three four five', 12)).toMatch(/…$/);
  });
});

describe('bundled encyclopedia', () => {
  const dir = resolve(process.cwd(), 'public/data/encyclopedia');
  const index = JSON.parse(readFileSync(resolve(dir, 'index.json'), 'utf8'));
  const files = readdirSync(dir).filter((f) => f !== 'index.json');

  it('index matches the files and covers the big countries', () => {
    expect(files.length).toBeGreaterThan(230);
    expect([...index.codes].sort()).toEqual(files.map((f) => f.replace('.json', '')).sort());
    expect(index.codes).toEqual(expect.arrayContaining(['IND', 'USA', 'CHN', 'BRA', 'FRA', 'GBR', 'JPN', 'NGA']));
  });

  it('every article is valid, rich and free of HTML', () => {
    for (const f of files) {
      const raw = readFileSync(resolve(dir, f), 'utf8');
      const code = f.replace('.json', '');
      const a = normalizeArticle(JSON.parse(raw), code);
      expect(a.name, code).toBeTruthy();
      expect(a.infobox.length, code).toBeGreaterThanOrEqual(2);
      expect(a.sections.length, code).toBeGreaterThanOrEqual(3);
      expect(raw, code).not.toMatch(/<\/?(p|br|b|i|strong|a|span|div)\b/i);
      expect(raw, code).not.toMatch(/&(amp|nbsp|ndash|quot|#\d+);/);
    }
  });

  it('India has a full article', () => {
    const india = JSON.parse(readFileSync(resolve(dir, 'IND.json'), 'utf8'));
    expect(india.summary.length).toBeGreaterThan(1);
    expect(india.sections.length).toBeGreaterThanOrEqual(5);
    expect(india.facts.length).toBeGreaterThanOrEqual(6);
    expect(india.infobox.find((r) => r.label === 'Capital').value).toMatch(/New Delhi/);
  });
});
