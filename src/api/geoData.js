/**
 * Loads the country shapes (Natural Earth 1:110m, public domain) that ship
 * with the app in /public/data. Bundling them means the globe still draws
 * even if REST Countries is down.
 */
export async function loadCountryShapes({ signal, fetchImpl = globalThis.fetch } = {}) {
  const url = `${import.meta.env.BASE_URL}data/countries.geojson`;
  let response;
  try {
    response = await fetchImpl(url, { signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new Error('Could not load the map shapes.', { cause: error });
  }
  if (!response.ok) throw new Error(`Could not load the map shapes (${response.status}).`);
  const data = await response.json();
  if (!Array.isArray(data?.features)) throw new Error('The map shapes file is not valid GeoJSON.');
  return data.features;
}
