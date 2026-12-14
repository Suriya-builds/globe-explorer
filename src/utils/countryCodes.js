/**
 * Helpers for reading the Natural Earth GeoJSON shapes that are drawn on the globe.
 *
 * Every shape ("feature") carries properties such as ISO_A3 (a three-letter
 * country code). REST Countries uses the same codes (its `cca3` field), so the
 * code is the key that joins a shape on the globe to its country details.
 */

// Natural Earth marks a few countries' ISO code as "-99" (France and Norway,
// for example), because of overseas territories. ADM0_A3 still has a usable code.
const INVALID_CODES = new Set(['-99', '-1', '']);

// Where Natural Earth and REST Countries disagree on a code.
const CODE_OVERRIDES = {
  KOS: 'UNK', // Kosovo is "UNK" in REST Countries
};

/** Returns the 3-letter code for a GeoJSON feature, or null if it has none. */
export function getFeatureCode(feature) {
  const props = feature?.properties ?? {};
  const code = [props.ISO_A3, props.ISO_A3_EH, props.ADM0_A3].find(
    (c) => typeof c === 'string' && !INVALID_CODES.has(c),
  );
  if (!code) return null;
  return CODE_OVERRIDES[code] ?? code;
}

/** Human-readable name of a feature, used when REST Countries has no entry. */
export function getFeatureName(feature) {
  const props = feature?.properties ?? {};
  return props.ADMIN || props.NAME || 'Unknown territory';
}

/**
 * Rough centre of a feature: the middle of the bounding box of its largest
 * polygon. Good enough to point the camera at a country when the API has no
 * coordinates for it. Returns { lat, lng } or null.
 */
export function getFeatureCenter(feature) {
  const geometry = feature?.geometry;
  if (!geometry) return null;

  // Polygon = [ring, ...holes]; MultiPolygon = [polygon, polygon, ...]
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : [];

  let best = null;
  for (const polygon of polygons) {
    const outerRing = polygon?.[0];
    if (!outerRing?.length) continue;
    let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
    for (const [lng, lat] of outerRing) {
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
    const area = (maxLng - minLng) * (maxLat - minLat);
    if (!best || area > best.area) {
      best = { area, lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 };
    }
  }
  return best ? { lat: best.lat, lng: best.lng } : null;
}
