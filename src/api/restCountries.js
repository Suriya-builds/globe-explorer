/**
 * Small client for the free REST Countries API (https://restcountries.com).
 *
 * Two calls are used:
 *   1. fetchAllCountries()   - one request on start-up for every country's
 *      summary (name, flag, capital, population...). The /all endpoint needs
 *      a `fields` list and allows at most 10 fields.
 *   2. fetchCountryDetails() - when a country is opened, a second request for
 *      the extras (currencies, time zones, borders, map link).
 */

export const API_BASE = 'https://restcountries.com/v3.1';

export const SUMMARY_FIELDS = [
  'name', 'cca3', 'flags', 'capital', 'population',
  'region', 'subregion', 'languages', 'latlng', 'area',
];

export const DETAIL_FIELDS = ['cca3', 'currencies', 'timezones', 'borders', 'maps'];

/** Error with the HTTP status attached (0 = network failure). */
export class ApiError extends Error {
  constructor(message, status, options) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function getJson(url, { signal, fetchImpl = globalThis.fetch } = {}) {
  let response;
  try {
    response = await fetchImpl(url, { signal, headers: { Accept: 'application/json' } });
  } catch (error) {
    if (error?.name === 'AbortError') throw error; // caller cancelled: not a real error
    throw new ApiError('Could not reach REST Countries. Check your internet connection.', 0, { cause: error });
  }
  if (!response.ok) {
    const message =
      response.status === 404 ? 'No data found for this country.' : `REST Countries returned an error (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return response.json();
}

/*
 * Offline mode (used by `npm run build:demo`): when VITE_COUNTRIES_SNAPSHOT is
 * set, data comes from that bundled JSON file instead of the live API. The
 * file holds records in the same shape the API returns.
 */
let snapshotPromise = null;

function snapshotPath() {
  return import.meta.env.VITE_COUNTRIES_SNAPSHOT || null;
}

/** True when country data comes from the bundled snapshot (mledoze/countries, ODbL). */
export function usesSnapshot() {
  return Boolean(snapshotPath());
}

function loadSnapshot(options) {
  snapshotPromise ??= getJson(`${import.meta.env.BASE_URL}${snapshotPath()}`, options).then((data) => {
    if (!Array.isArray(data)) throw new ApiError('The bundled country data is invalid.', 200);
    return data;
  });
  // A failed load shouldn't be cached, so Retry can try again.
  snapshotPromise.catch(() => (snapshotPromise = null));
  return snapshotPromise;
}

/** Every country's summary. Resolves to an array. */
export async function fetchAllCountries(options) {
  if (snapshotPath()) return loadSnapshot(options);
  const url = `${API_BASE}/all?fields=${SUMMARY_FIELDS.join(',')}`;
  const data = await getJson(url, options);
  if (!Array.isArray(data)) throw new ApiError('Unexpected response from REST Countries.', 200);
  return data;
}

// Details rarely change, so keep each one after the first request.
const detailsCache = new Map();

/** Extra details for one country by its 3-letter code (e.g. "IND"). */
export async function fetchCountryDetails(code, options) {
  if (!/^[A-Z]{3}$/.test(code ?? '')) throw new ApiError(`Invalid country code: ${code}`, 400);
  if (detailsCache.has(code)) return detailsCache.get(code);
  if (snapshotPath()) {
    const record = (await loadSnapshot(options)).find((c) => c.cca3 === code);
    if (!record) throw new ApiError('No data found for this country.', 404);
    detailsCache.set(code, record);
    return record;
  }
  const url = `${API_BASE}/alpha/${code}?fields=${DETAIL_FIELDS.join(',')}`;
  let data = await getJson(url, options);
  // Some API versions wrap a single result in an array.
  if (Array.isArray(data)) data = data[0];
  if (!data || typeof data !== 'object') throw new ApiError('Unexpected response from REST Countries.', 200);
  detailsCache.set(code, data);
  return data;
}

/** For tests: forget cached details and any loaded snapshot. */
export function clearDetailsCache() {
  detailsCache.clear();
  snapshotPromise = null;
}
