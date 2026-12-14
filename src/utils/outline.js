/**
 * Turns a country's GeoJSON geometry into an SVG path, for Shape Shifter.
 * Far-away islands and overseas territories are dropped so the main shape
 * stays big enough to recognise.
 */
import { getFeatureCode } from './countryCodes';

const ringsOf = (geometry) => {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') return [geometry.coordinates];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates;
  return [];
};

function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(a / 2);
}

const centreOf = (ring) => {
  let x = 0;
  let y = 0;
  for (const [lng, lat] of ring) {
    x += lng;
    y += lat;
  }
  return [x / ring.length, y / ring.length];
};

/** Map of country code to geometry, from the globe's features. */
export function outlineMap(features) {
  const map = new Map();
  for (const f of features ?? []) {
    const code = getFeatureCode(f);
    if (code && f.geometry && !map.has(code)) map.set(code, f.geometry);
  }
  return map;
}

/**
 * An SVG path ("d") for the geometry, fitted into a width x height box with
 * some padding. Returns null when there is nothing to draw.
 */
export function outlinePath(geometry, width = 200, height = 150, pad = 8) {
  let polys = ringsOf(geometry).filter((p) => p[0]?.length > 2);
  if (!polys.length) return null;

  // Shapes that cross the 180° line (Russia, Fiji) get their west part moved east.
  const lngs = polys.flatMap((p) => p[0].map((c) => c[0]));
  if (Math.max(...lngs) - Math.min(...lngs) > 180) {
    polys = polys.map((p) => p.map((r) => r.map(([lng, lat]) => [lng < 0 ? lng + 360 : lng, lat])));
  }

  // Keep the main landmass and what's near it.
  const sized = polys.map((p) => ({ p, area: ringArea(p[0]), c: centreOf(p[0]) })).sort((a, b) => b.area - a.area);
  const main = sized[0];
  polys = sized
    .filter((s) => s === main || (s.area >= main.area * 0.002 && Math.hypot(s.c[0] - main.c[0], s.c[1] - main.c[1]) < 25))
    .map((s) => s.p);

  const all = polys.flatMap((p) => p[0]);
  const midLat = (Math.max(...all.map((c) => c[1])) + Math.min(...all.map((c) => c[1]))) / 2;
  const k = Math.cos((midLat * Math.PI) / 180) || 1;
  const xy = ([lng, lat]) => [lng * k, -lat];
  const pts = all.map(xy);
  const minX = Math.min(...pts.map((p) => p[0]));
  const maxX = Math.max(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;
  const scale = Math.min((width - pad * 2) / w, (height - pad * 2) / h);
  const ox = (width - w * scale) / 2;
  const oy = (height - h * scale) / 2;
  const fmt = (n) => Math.round(n * 10) / 10;

  return polys
    .map((poly) =>
      poly
        .map(
          (ring) =>
            ring
              .map((c, i) => {
                const [x, y] = xy(c);
                return `${i ? 'L' : 'M'}${fmt(ox + (x - minX) * scale)} ${fmt(oy + (y - minY) * scale)}`;
              })
              .join('') + 'Z',
        )
        .join(''),
    )
    .join('');
}
