/**
 * Drawn globes: instead of tinting the satellite photo, these styles paint
 * their own map of the world from the country shapes, on a canvas, in the
 * flat "equirectangular" layout a globe texture uses (longitude -180 on the
 * left, latitude 90 at the top). Each style is a recipe below.
 */
import { getFeatureCode } from './countryCodes';

/** Longitude/latitude to canvas x/y. */
export const project = (lng, lat, w, h) => [((lng + 180) / 360) * w, ((90 - lat) / 180) * h];

/**
 * A ring of [lng, lat] points with longitudes made continuous, so a country
 * that crosses the 180° line (Russia, Fiji) doesn't draw a stripe across the
 * whole map. Returns the ring and whether it spills past either edge.
 */
export function unwrapRing(ring) {
  const out = [];
  let shift = 0;
  let prev = null;
  for (const [lng, lat] of ring) {
    if (prev != null) {
      const d = lng + shift - prev;
      if (d > 180) shift -= 360;
      else if (d < -180) shift += 360;
    }
    const x = lng + shift;
    out.push([x, lat]);
    prev = x;
  }
  const xs = out.map((p) => p[0]);
  return { ring: out, spillsLeft: Math.min(...xs) < -180, spillsRight: Math.max(...xs) > 180 };
}

/** Every outer and inner ring of a feature's polygons. */
function ringsOf(feature) {
  const g = feature?.geometry;
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
}

/** Traces a feature's shape as one canvas path (holes included), drawn again one map-width over where it spills past an edge. */
function tracePath(ctx, feature, w, h) {
  ctx.beginPath();
  for (const polygon of ringsOf(feature)) {
    for (const raw of polygon) {
      const { ring, spillsLeft, spillsRight } = unwrapRing(raw);
      const offsets = [0, ...(spillsLeft ? [360] : []), ...(spillsRight ? [-360] : [])];
      for (const off of offsets) {
        ring.forEach(([lng, lat], i) => {
          const [x, y] = project(lng + off, lat, w, h);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
    }
  }
}

/** A steady number from a country code, to pick its colour from a palette. */
export function codeHash(code = '') {
  let h = 7;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

const pick = (palette, code) => palette[codeHash(code) % palette.length];

function grid(ctx, w, h, step, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let lng = -180; lng <= 180; lng += step) {
    const [x] = project(lng, 0, w, h);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let lat = -90; lat <= 90; lat += step) {
    const [, y] = project(0, lat, w, h);
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

function halftone(ctx, w, h, spacing, radius, color) {
  ctx.fillStyle = color;
  for (let y = 0; y < h; y += spacing) {
    for (let x = (y / spacing) % 2 ? spacing / 2 : 0; x < w; x += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function gradient(ctx, w, h, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** A pseudo-random number generator that always gives the same texture. */
function noise(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/*
 * The recipes: how each drawn style paints the sea, the countries and the
 * borders. `size` is the canvas size; `pixel` draws small and scales up sharp.
 */
export const RECIPES = {
  // Toon world: bright countries with thick ink outlines on a cartoon sea
  toon: {
    sea(ctx, w, h) {
      gradient(ctx, w, h, [[0, '#7fe0ff'], [0.5, '#3fb8f5'], [1, '#7fe0ff']]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 3;
      const rnd = noise(11);
      for (let i = 0; i < 260; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        ctx.beginPath();
        ctx.arc(x, y, 7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    },
    land: (code) => pick(['#ffd166', '#ff8fab', '#a0e426', '#ffa94d', '#b197fc', '#63e6be', '#ffe066', '#ff6b6b'], code),
    border: '#16194a',
    borderWidth: 5,
    glow: '#ffffff',
  },
  // Snowball: an icy cartoon world, white land, pale blue sea, blue outlines
  snow: {
    sea(ctx, w, h) {
      gradient(ctx, w, h, [[0, '#e8f7ff'], [0.5, '#8fd3ff'], [1, '#e8f7ff']]);
      const rnd = noise(5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (let i = 0; i < 500; i++) {
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 1.5 + rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    land: (code) => pick(['#ffffff', '#f1f8ff', '#e3f2ff'], code),
    border: '#2d5bff',
    borderWidth: 4,
  },
  // Old atlas: parchment, brown ink and a compass grid
  parchment: {
    sea(ctx, w, h) {
      ctx.fillStyle = '#e9d3a0';
      ctx.fillRect(0, 0, w, h);
      const rnd = noise(3);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(120, 80, 30, ${0.03 + rnd() * 0.05})`;
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 10 + rnd() * 40, 0, Math.PI * 2);
        ctx.fill();
      }
      grid(ctx, w, h, 15, 'rgba(110, 70, 30, 0.35)', 1.5);
    },
    land: (code) => pick(['#f6e3b4', '#efd6a0', '#f3dcaa', '#e8cc92'], code),
    border: '#5a3414',
    borderWidth: 2.5,
    coast: 'rgba(90, 52, 20, 0.35)',
  },
  // Lava world: black rock cracked with glowing orange borders on a molten sea
  lava: {
    sea(ctx, w, h) {
      gradient(ctx, w, h, [[0, '#ffb703'], [0.5, '#ff4d00'], [1, '#ffb703']]);
      const rnd = noise(9);
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = `rgba(120, 0, 0, ${0.15 + rnd() * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 60, 6 + rnd() * 14, rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    land: (code) => pick(['#2b1b17', '#1f1411', '#35211a'], code),
    border: '#ffb703',
    borderWidth: 3.5,
    glow: '#ff6a00',
  },
  // Blueprint: white lines on blueprint blue with a fine grid
  blueprint: {
    sea(ctx, w, h) {
      ctx.fillStyle = '#1f4fa8';
      ctx.fillRect(0, 0, w, h);
      grid(ctx, w, h, 5, 'rgba(255, 255, 255, 0.12)', 1);
      grid(ctx, w, h, 30, 'rgba(255, 255, 255, 0.35)', 2);
    },
    land: () => 'rgba(255, 255, 255, 0.12)',
    border: '#ffffff',
    borderWidth: 2.5,
  },
  // Chalkboard: green board, chalky white outlines drawn twice, a little wobbly
  chalk: {
    sea(ctx, w, h) {
      ctx.fillStyle = '#23463d';
      ctx.fillRect(0, 0, w, h);
      const rnd = noise(21);
      for (let i = 0; i < 1500; i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${rnd() * 0.05})`;
        ctx.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 80, 2 + rnd() * 3);
      }
    },
    land: (code) => pick(['rgba(255, 255, 255, 0.10)', 'rgba(255, 236, 150, 0.14)', 'rgba(150, 230, 255, 0.12)', 'rgba(255, 170, 200, 0.12)'], code),
    border: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 3,
    wobble: 1.6,
  },
  // Candy: pink sea with sprinkles, pastel countries, white icing outlines
  candy: {
    sea(ctx, w, h) {
      ctx.fillStyle = '#ff9ecf';
      ctx.fillRect(0, 0, w, h);
      const rnd = noise(33);
      const colors = ['#ffffff', '#fff3b0', '#a0e7ff', '#c3ffd0', '#e1c6ff'];
      for (let i = 0; i < 700; i++) {
        ctx.save();
        ctx.translate(rnd() * w, rnd() * h);
        ctx.rotate(rnd() * Math.PI);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(-7, -2, 14, 4);
        ctx.restore();
      }
    },
    land: (code) => pick(['#c3ffd0', '#fff3b0', '#e1c6ff', '#a0e7ff', '#ffd6a5'], code),
    border: '#ffffff',
    borderWidth: 6,
  },
  // Pixel world: a chunky 8-bit map, drawn small and scaled up sharp
  pixel: {
    size: [256, 128],
    pixel: true,
    sea(ctx, w, h) {
      ctx.fillStyle = '#2b3bbd';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#3f55e8';
      for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) ctx.fillRect(x, y, 1, 1);
    },
    // land colour by latitude: ice, forest, desert, jungle
    land: (code, feature) => {
      const lat = centerLat(feature);
      if (Math.abs(lat) > 60) return '#f2f7ff';
      if (Math.abs(lat) > 40) return '#2fb344';
      if (Math.abs(lat) > 15) return '#e9c46a';
      return '#1f8a3b';
    },
    border: '#10163f',
    borderWidth: 1,
  },
  // Comic pop: halftone dots, primary colours, fat black outlines
  comic: {
    sea(ctx, w, h) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      halftone(ctx, w, h, 14, 4, '#2fc6ff');
    },
    land: (code) => pick(['#ffde00', '#ff3b3b', '#ff9f1c', '#ffde00', '#ff5fa2'], code),
    border: '#000000',
    borderWidth: 6,
    dots: 'rgba(0, 0, 0, 0.18)',
  },
  // Stained glass: jewel-coloured countries held in thick black leading
  glass: {
    sea(ctx, w, h) {
      gradient(ctx, w, h, [[0, '#0b5d6b'], [0.5, '#0f8b8d'], [1, '#0b5d6b']]);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = 3;
      const rnd = noise(17);
      for (let i = 0; i < 140; i++) {
        ctx.beginPath();
        let x = rnd() * w;
        let y = rnd() * h;
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += (rnd() - 0.5) * 260;
          y += (rnd() - 0.5) * 160;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    land: (code) => pick(['#e63946', '#f4a261', '#e9c46a', '#8ac926', '#6a4c93', '#ff006e', '#3a86ff'], code),
    border: '#0a0a0a',
    borderWidth: 7,
  },
  // Golden globe: polished gold continents on a midnight sea
  gold: {
    sea(ctx, w, h) {
      gradient(ctx, w, h, [[0, '#05082e'], [0.5, '#121a6b'], [1, '#05082e']]);
      const rnd = noise(41);
      ctx.fillStyle = 'rgba(255, 216, 74, 0.5)';
      for (let i = 0; i < 350; i++) {
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    land: (code, feature) => {
      const lat = centerLat(feature);
      return lat > 30 ? '#ffe27a' : lat > -10 ? '#ffd23f' : '#f2b705';
    },
    border: '#fff8d6',
    borderWidth: 3,
    glow: '#ffbf00',
  },
  // Safari sunset: a sunset-gradient sea and black country silhouettes edged in gold
  safari: {
    sea(ctx, w, h) {
      gradient(ctx, w, h, [[0, '#2d1b69'], [0.3, '#ff6fb5'], [0.5, '#ffb347'], [0.7, '#ff6fb5'], [1, '#2d1b69']]);
    },
    land: (code) => pick(['#1b0f2e', '#24123a', '#160b26'], code),
    border: '#ffc83d',
    borderWidth: 3,
  },
};

const latCache = new WeakMap();
const centerLat = (feature) => {
  if (latCache.has(feature)) return latCache.get(feature);
  let sum = 0;
  let n = 0;
  for (const polygon of ringsOf(feature)) for (const [, lat] of polygon[0] ?? []) {
    sum += lat;
    n++;
  }
  const lat = n ? sum / n : 0;
  latCache.set(feature, lat);
  return lat;
};

/**
 * Paints a drawn style onto a canvas and returns it, or null where canvas
 * drawing isn't available (the caller then falls back to the photo).
 */
export function paintGlobe(recipeId, features, { doc = globalThis.document, width = 2048, force = false } = {}) {
  const recipe = RECIPES[recipeId];
  if (!recipe || !doc?.createElement || !features?.length) return null;
  if (!force && /jsdom/i.test(globalThis.navigator?.userAgent ?? '')) return null; // test pages can't draw

  const [w, h] = recipe.size ?? [width, width / 2];
  const canvas = doc.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  let ctx;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!ctx) return null;
  recipe.sea(ctx, w, h);
  const scale = w / 4096; // recipes are tuned for a 4096-wide map
  for (const feature of features) {
    const code = getFeatureCode(feature) ?? '';
    tracePath(ctx, feature, w, h);
    if (recipe.glow) {
      // a soft glow round the coast: wide, faint strokes (blur filters are too slow on phones)
      ctx.lineJoin = 'round';
      ctx.strokeStyle = recipe.glow;
      for (const [width, alpha] of [[22, 0.12], [12, 0.22]]) {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width * scale;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = recipe.land(code, feature, h);
    ctx.fill('evenodd');
    if (recipe.dots) {
      ctx.save();
      ctx.clip('evenodd');
      halftone(ctx, w, h, 12, 3, recipe.dots);
      ctx.restore();
      tracePath(ctx, feature, w, h);
    }
    if (recipe.coast) {
      ctx.strokeStyle = recipe.coast;
      ctx.lineWidth = recipe.borderWidth * 4 * scale;
      ctx.stroke();
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = recipe.border;
    ctx.lineWidth = Math.max(1, recipe.borderWidth * scale * (recipe.pixel ? 1 : 1));
    ctx.stroke();
    if (recipe.wobble) {
      ctx.save();
      ctx.translate(recipe.wobble, -recipe.wobble);
      ctx.globalAlpha = 0.45;
      ctx.stroke();
      ctx.restore();
    }
  }
  return canvas;
}

const previews = new Map();
/** A small picture of a drawn style for the shop (a data URL), or null. */
export function drawnPreview(recipeId, features) {
  if (previews.has(recipeId)) return previews.get(recipeId);
  const canvas = paintGlobe(recipeId, features, { width: 512 });
  const url = canvas ? canvas.toDataURL('image/png') : null;
  if (url) previews.set(recipeId, url);
  return url;
}
