import { getFeatureCenter, getFeatureCode, getFeatureName } from './countryCodes';

/**
 * Builds one lookup table (Map: code -> entry) that merges:
 *   - the shapes drawn on the globe (GeoJSON features), and
 *   - the country details from REST Countries.
 *
 * Countries that are too small to have a shape (Singapore, Maldives...) still
 * get an entry from the API, so they can be searched and shown with a marker.
 * Shapes with no API entry (Somaliland, Northern Cyprus) get a minimal entry.
 *
 * @param {Array} features     GeoJSON features
 * @param {Array} apiCountries REST Countries records (may be empty if the API failed)
 */
export function buildCountryIndex(features = [], apiCountries = []) {
  const index = new Map();

  for (const c of apiCountries) {
    if (!c?.cca3) continue;
    const [lat, lng] = Array.isArray(c.latlng) ? c.latlng : [];
    index.set(c.cca3, {
      code: c.cca3,
      name: c.name?.common ?? c.cca3,
      officialName: c.name?.official ?? '',
      capital: c.capital ?? [],
      region: c.region ?? '',
      subregion: c.subregion ?? '',
      population: typeof c.population === 'number' ? c.population : null,
      area: typeof c.area === 'number' ? c.area : null,
      languages: c.languages ? Object.values(c.languages) : [],
      flag: c.flags ?? null,
      center: Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null,
      hasShape: false,
      hasDetails: true,
    });
  }

  for (const feature of features) {
    const code = getFeatureCode(feature);
    if (!code) continue;
    const existing = index.get(code);
    if (existing) {
      existing.hasShape = true;
      // Use the shape's own centre only if the API gave no coordinates.
      existing.center ??= getFeatureCenter(feature);
    } else {
      index.set(code, {
        code,
        name: getFeatureName(feature),
        officialName: '',
        capital: [],
        region: feature.properties?.CONTINENT ?? '',
        subregion: '',
        population: null,
        area: null,
        languages: [],
        flag: null,
        center: getFeatureCenter(feature),
        hasShape: true,
        hasDetails: false,
      });
    }
  }

  return index;
}
