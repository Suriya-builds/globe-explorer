import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, clearDetailsCache, DETAIL_FIELDS, fetchAllCountries, fetchCountryDetails, SUMMARY_FIELDS } from './restCountries';
import { loadCountryShapes } from './geoData';
import { apiCountries, details, features, jsonResponse } from '../test/fixtures';

beforeEach(() => clearDetailsCache());

describe('fetchAllCountries', () => {
  it('requests at most 10 fields from /all and returns the list', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(apiCountries));
    await expect(fetchAllCountries({ fetchImpl })).resolves.toEqual(apiCountries);
    const url = fetchImpl.mock.calls[0][0];
    expect(url).toBe(`https://restcountries.com/v3.1/all?fields=${SUMMARY_FIELDS.join(',')}`);
    expect(SUMMARY_FIELDS.length).toBeLessThanOrEqual(10);
  });

  it('turns HTTP errors into ApiError with the status', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}, 500));
    const error = await fetchAllCountries({ fetchImpl }).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(500);
    expect(error.message).toMatch(/500/);
  });

  it('reports network failures clearly', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const error = await fetchAllCountries({ fetchImpl }).catch((e) => e);
    expect(error).toMatchObject({ name: 'ApiError', status: 0 });
    expect(error.message).toMatch(/internet/);
    expect(error.cause).toBeInstanceOf(TypeError);
  });

  it('passes AbortError through untouched', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    const fetchImpl = vi.fn().mockRejectedValue(abort);
    await expect(fetchAllCountries({ fetchImpl })).rejects.toBe(abort);
  });

  it('rejects a response that is not a list', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ message: 'weird' }));
    await expect(fetchAllCountries({ fetchImpl })).rejects.toThrow(/Unexpected/);
  });

  it('uses the global fetch by default', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([]));
    await expect(fetchAllCountries()).resolves.toEqual([]);
    expect(spy).toHaveBeenCalledOnce();
  });
});

describe('fetchCountryDetails', () => {
  it('requests the detail fields for one code', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(details.IND));
    await expect(fetchCountryDetails('IND', { fetchImpl })).resolves.toEqual(details.IND);
    expect(fetchImpl.mock.calls[0][0]).toBe(`https://restcountries.com/v3.1/alpha/IND?fields=${DETAIL_FIELDS.join(',')}`);
  });

  it('caches results so the same country is fetched once', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(details.IND));
    await fetchCountryDetails('IND', { fetchImpl });
    await fetchCountryDetails('IND', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('unwraps an array response', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse([details.PAK]));
    await expect(fetchCountryDetails('PAK', { fetchImpl })).resolves.toEqual(details.PAK);
  });

  it('rejects invalid codes without calling the API', async () => {
    const fetchImpl = vi.fn();
    await expect(fetchCountryDetails('in', { fetchImpl })).rejects.toThrow(/Invalid country code/);
    await expect(fetchCountryDetails(undefined, { fetchImpl })).rejects.toThrow(ApiError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('gives a friendly 404 message', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}, 404));
    await expect(fetchCountryDetails('XXX', { fetchImpl })).rejects.toThrow('No data found for this country.');
  });

  it('rejects an empty body', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(null));
    await expect(fetchCountryDetails('IND', { fetchImpl })).rejects.toThrow(/Unexpected/);
  });
});

describe('loadCountryShapes', () => {
  it('loads the bundled GeoJSON', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ type: 'FeatureCollection', features }));
    await expect(loadCountryShapes({ fetchImpl })).resolves.toEqual(features);
    expect(fetchImpl.mock.calls[0][0]).toBe('/data/countries.geojson');
  });
  it('fails on HTTP errors, bad JSON shape and network errors', async () => {
    await expect(loadCountryShapes({ fetchImpl: vi.fn().mockResolvedValue(jsonResponse({}, 404)) })).rejects.toThrow(/404/);
    await expect(loadCountryShapes({ fetchImpl: vi.fn().mockResolvedValue(jsonResponse({ nope: 1 })) })).rejects.toThrow(/GeoJSON/);
    await expect(loadCountryShapes({ fetchImpl: vi.fn().mockRejectedValue(new TypeError('x')) })).rejects.toThrow(/map shapes/);
  });
  it('passes AbortError through', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    await expect(loadCountryShapes({ fetchImpl: vi.fn().mockRejectedValue(abort) })).rejects.toBe(abort);
  });
});

describe('offline snapshot mode (demo build)', () => {
  beforeEach(() => vi.stubEnv('VITE_COUNTRIES_SNAPSHOT', 'data/countries-snapshot.json'));
  afterEach(() => vi.unstubAllEnvs());

  const snapshot = apiCountries.map((c) => ({ ...c, ...(details[c.cca3] ?? {}) }));

  it('reads all countries from the bundled file, once', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(snapshot));
    await expect(fetchAllCountries()).resolves.toEqual(snapshot);
    await fetchAllCountries();
    expect(spy).toHaveBeenCalledOnce();
    expect(spy.mock.calls[0][0]).toBe('/data/countries-snapshot.json');
  });

  it('serves details from the same file without calling the API', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(snapshot));
    await expect(fetchCountryDetails('IND')).resolves.toMatchObject({ cca3: 'IND', currencies: details.IND.currencies });
    await expect(fetchCountryDetails('XYZ')).rejects.toThrow('No data found for this country.');
    expect(spy).toHaveBeenCalledOnce();
    expect(String(spy.mock.calls[0][0])).not.toContain('restcountries');
  });

  it('can retry after a failed load, and rejects a bad file', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({}, 404));
    await expect(fetchAllCountries()).rejects.toThrow();
    spy.mockResolvedValueOnce(jsonResponse({ not: 'a list' }));
    await expect(fetchAllCountries()).rejects.toThrow(/invalid/);
    spy.mockResolvedValueOnce(jsonResponse(snapshot));
    await expect(fetchAllCountries()).resolves.toHaveLength(snapshot.length);
  });
});
