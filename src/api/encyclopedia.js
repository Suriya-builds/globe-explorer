import { ApiError } from './restCountries';

/**
 * Loads one country's encyclopedia article: a JSON file bundled with the app
 * (public/data/encyclopedia/<CCA3>.json), built from The World Factbook by
 * scripts/make-encyclopedia.mjs. Files are fetched only when an article opens.
 */

const cache = new Map();

export function articleUrl(code) {
  return `${import.meta.env.BASE_URL}data/encyclopedia/${code}.json`;
}

export function clearArticleCache() {
  cache.clear();
}

const str = (v) => (typeof v === 'string' ? v : '');
const strList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : []);

/** Keeps only the fields and types the article page expects. */
export function normalizeArticle(data, code) {
  if (!data || typeof data !== 'object' || data.code !== code) {
    throw new ApiError('The article file is not valid.', 200);
  }
  const pairs = (list, a, b) =>
    (Array.isArray(list) ? list : [])
      .filter((x) => x && typeof x[a] === 'string' && typeof x[b] === 'string' && x[b].trim())
      .map((x) => ({ [a]: x[a], [b]: x[b] }));
  return {
    code,
    name: str(data.name),
    longName: str(data.longName),
    localName: str(data.localName),
    summary: strList(data.summary),
    infobox: pairs(data.infobox, 'label', 'value'),
    facts: pairs(data.facts, 'lead', 'text'),
    sections: (Array.isArray(data.sections) ? data.sections : [])
      .filter((s) => s && typeof s.title === 'string')
      .map((s) => ({ title: s.title, items: pairs(s.items, 'label', 'text') }))
      .filter((s) => s.items.length),
    source: { name: str(data.source?.name), updated: str(data.source?.updated) },
  };
}

export async function fetchArticle(code, { signal, fetchImpl = globalThis.fetch } = {}) {
  if (typeof code !== 'string' || !/^[A-Z]{3}$/.test(code)) throw new ApiError('Unknown country code.', 400);
  if (cache.has(code)) return cache.get(code);

  let response;
  try {
    response = await fetchImpl(articleUrl(code), { signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('The article couldn’t load. Check your internet connection.', 0, { cause: error });
  }
  if (response.status === 404) throw new ApiError('There’s no encyclopedia article for this place yet.', 404);
  if (!response.ok) throw new ApiError(`The article couldn’t load (error ${response.status}).`, response.status);

  let data;
  try {
    data = await response.json();
  } catch (error) {
    // A dev server answers a missing file with its HTML page, which isn't JSON.
    throw new ApiError('There’s no encyclopedia article for this place yet.', 404, { cause: error });
  }
  const article = normalizeArticle(data, code);
  cache.set(code, article);
  return article;
}
