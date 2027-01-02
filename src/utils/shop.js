/**
 * Coins and the skin shop. Coins come from finished games and only buy looks:
 * no real money, no accounts, everything stays on this device. Pure functions;
 * useGame keeps the coins, owned skins and chosen skins in the profile.
 */

export const SLOTS = [
  { id: 'globe', label: 'Globe styles', blurb: 'How the Earth looks behind every game.' },
  { id: 'pin', label: 'Pins and trails', blurb: 'The ring on a chosen country and the arc after a guess.' },
  { id: 'card', label: 'Card frames', blurb: 'The stripes round every question card.' },
  { id: 'sky', label: 'Sky backdrops', blurb: 'The sky behind the globe on every screen.' },
];

/*
 * Each skin: id, slot, name, price (0 = free and owned from the start),
 * blurb and swatch (colours for the shop preview).
 */
export const SKINS = [
  { id: 'globe-classic', slot: 'globe', name: 'Blue Marble', price: 0, blurb: 'The satellite Earth by day.', swatch: ['#2d5bff', '#2fd99b', '#ffffff'] },
  { id: 'globe-vintage', slot: 'globe', name: 'Old atlas', price: 200, blurb: 'Sepia seas and inked borders, like a map from 1900.', swatch: ['#e8c98f', '#a0672f', '#4a2c14'] },
  { id: 'globe-night', slot: 'globe', name: 'City lights', price: 350, blurb: 'The planet at night, glowing with its cities.', swatch: ['#0b1030', '#ffc83d', '#ff8a3d'] },
  { id: 'globe-frost', slot: 'globe', name: 'Ice age', price: 250, blurb: 'A frozen, frosty Earth with a white glow.', swatch: ['#d6f1ff', '#8fd3ff', '#ffffff'] },
  { id: 'globe-neon', slot: 'globe', name: 'Neon grid', price: 500, blurb: 'A dark Earth with glowing borders and a pink halo.', swatch: ['#0a0a2a', '#00ffe0', '#ff3df0'] },
  { id: 'globe-lava', slot: 'globe', name: 'Lava world', price: 600, blurb: 'A molten planet with fiery borders and an orange glow.', swatch: ['#2a0800', '#ff5a1f', '#ffc83d'] },

  { id: 'pin-sun', slot: 'pin', name: 'Sunshine', price: 0, blurb: 'Warm gold rings.', swatch: ['#ffc83d', '#f0384a', '#2fd99b'] },
  { id: 'pin-candy', slot: 'pin', name: 'Bubblegum', price: 100, blurb: 'Pink rings and a candy trail.', swatch: ['#ff6fb5', '#ffd1ea', '#a06bff'] },
  { id: 'pin-lime', slot: 'pin', name: 'Lime zest', price: 100, blurb: 'Zingy green rings.', swatch: ['#b6ff3d', '#2fd99b', '#16194a'] },
  { id: 'pin-ice', slot: 'pin', name: 'Glacier', price: 150, blurb: 'Icy blue rings and a frosty trail.', swatch: ['#8fd3ff', '#ffffff', '#2d5bff'] },

  { id: 'card-airmail', slot: 'card', name: 'Airmail', price: 0, blurb: 'Classic red and blue stripes.', swatch: ['#f0384a', '#ffffff', '#2d5bff'] },
  { id: 'card-tropical', slot: 'card', name: 'Tropical', price: 150, blurb: 'Mint and mango, holiday post.', swatch: ['#2fd99b', '#ffffff', '#ff8a3d'] },
  { id: 'card-sunset', slot: 'card', name: 'Sunset', price: 150, blurb: 'Pink and orange evening sky.', swatch: ['#ff6fb5', '#ffffff', '#ff8a3d'] },
  { id: 'card-midnight', slot: 'card', name: 'Midnight', price: 250, blurb: 'Ink and gold, first class.', swatch: ['#16194a', '#ffc83d', '#16194a'] },

  { id: 'sky-night', slot: 'sky', name: 'Starry night', price: 0, blurb: 'Deep blue sky, stars and a low sun.', swatch: ['#1d2a8f', '#0c1150', '#ffc83d'] },
  { id: 'sky-sunset', slot: 'sky', name: 'Golden hour', price: 150, blurb: 'Pink, orange and gold, like the end of a long trip.', swatch: ['#ff6fb5', '#ff8a3d', '#ffc83d'] },
  { id: 'sky-aurora', slot: 'sky', name: 'Northern lights', price: 250, blurb: 'Green and violet ribbons over a dark sky.', swatch: ['#0b1a3a', '#2fd99b', '#a06bff'] },
  { id: 'sky-space', slot: 'sky', name: 'Deep space', price: 200, blurb: 'Black space, more stars and a purple nebula.', swatch: ['#05050f', '#5b2a8f', '#ffffff'] },
  { id: 'sky-ocean', slot: 'sky', name: 'Under the sea', price: 300, blurb: 'Teal light and bubbles, as if the globe were in the sea.', swatch: ['#0a4d68', '#05bfdb', '#a2f5ff'] },
];

export const SKIN_BY_ID = new Map(SKINS.map((s) => [s.id, s]));
export const DEFAULT_EQUIPPED = { globe: 'globe-classic', pin: 'pin-sun', card: 'card-airmail', sky: 'sky-night' };

/**
 * How each globe skin draws the Earth. `image` is a key of EARTH_TEXTURES,
 * `tint` multiplies the photo, `shine` turns the ocean glint on, `clouds`
 * is the cloud layer's opacity and `stroke` the country borders in game view.
 */
export const GLOBE_STYLES = {
  'globe-classic': { image: 'day', tint: '#ffffff', shine: true, clouds: 0.85, atmosphere: '#9fdcff', stroke: 'rgba(255, 255, 255, 0.28)' },
  'globe-vintage': { image: 'day', tint: '#f0c27a', shine: false, clouds: 0.2, atmosphere: '#ffd58a', stroke: 'rgba(74, 44, 20, 0.75)', preview: 'sepia(0.9) saturate(1.4)' },
  // `glow` lights the image up by itself, so the cities shine even on the dark side
  'globe-night': { image: 'night', tint: '#ffffff', glow: '#ffe2a8', shine: false, clouds: 0.1, atmosphere: '#7f9bff', stroke: 'rgba(255, 200, 61, 0.35)' },
  'globe-frost': { image: 'day', tint: '#cdeeff', shine: true, clouds: 1, atmosphere: '#ffffff', stroke: 'rgba(255, 255, 255, 0.6)', preview: 'saturate(0.3) brightness(1.35) hue-rotate(160deg)' },
  'globe-neon': { image: 'dark', tint: '#ffffff', shine: false, clouds: 0, atmosphere: '#ff3df0', stroke: 'rgba(0, 255, 224, 0.9)' },
  // Lava: the day photo through a red-orange filter, so land glows like magma and the seas go dark
  'globe-lava': { image: 'day', tint: '#ff6a1f', glow: '#4a0c00', shine: false, clouds: 0, atmosphere: '#ff5a1f', stroke: 'rgba(255, 220, 90, 0.95)', preview: 'sepia(1) saturate(5) hue-rotate(-25deg)' },
};

/** Colours each pin skin uses on the globe. */
export const PIN_STYLES = {
  'pin-sun': { ring: '255, 200, 61', arc: ['rgba(240, 56, 74, 0.95)', 'rgba(47, 217, 155, 0.95)'] },
  'pin-candy': { ring: '255, 111, 181', arc: ['rgba(160, 107, 255, 0.95)', 'rgba(255, 111, 181, 0.95)'] },
  'pin-lime': { ring: '182, 255, 61', arc: ['rgba(22, 25, 74, 0.95)', 'rgba(182, 255, 61, 0.95)'] },
  'pin-ice': { ring: '143, 211, 255', arc: ['rgba(45, 91, 255, 0.95)', 'rgba(255, 255, 255, 0.95)'] },
};

/**
 * Coins for a finished game: 1 per 100 points, 2 per answer in the best
 * streak (up to 10), 25 for the daily trip and 10 per new stamp.
 * A decent game earns about 50 to 80, so the first skin comes in 2 or 3 games.
 */
export function coinsFor({ score = 0, bestStreak = 0, daily = false, newStamps = 0 } = {}) {
  return Math.floor(Math.max(0, score) / 100) + Math.min(Math.max(0, bestStreak), 10) * 2 + (daily ? 25 : 0) + newStamps * 10;
}

/** Shop fields of a stored profile, with anything missing or broken filled in. */
export function cleanShop(raw) {
  const coins = Number.isFinite(raw?.coins) && raw.coins > 0 ? Math.floor(raw.coins) : 0;
  const owned = {};
  for (const s of SKINS) if (s.price === 0 || raw?.owned?.[s.id] === true) owned[s.id] = true;
  const equipped = { ...DEFAULT_EQUIPPED };
  for (const slot of Object.keys(DEFAULT_EQUIPPED)) {
    const id = raw?.equipped?.[slot];
    if (owned[id] && SKIN_BY_ID.get(id)?.slot === slot) equipped[slot] = id;
  }
  return { coins, owned, equipped };
}

/** Buys a skin. Returns { profile, ok, reason } and leaves the profile alone if it can't. */
export function buySkin(profile, id) {
  const skin = SKIN_BY_ID.get(id);
  if (!skin) return { profile, ok: false, reason: 'unknown' };
  if (profile.owned[id]) return { profile, ok: false, reason: 'owned' };
  if (profile.coins < skin.price) return { profile, ok: false, reason: 'coins' };
  return {
    ok: true,
    profile: {
      ...profile,
      coins: profile.coins - skin.price,
      owned: { ...profile.owned, [id]: true },
      equipped: { ...profile.equipped, [skin.slot]: id },
    },
  };
}

/** Puts on a skin the player owns. */
export function equipSkin(profile, id) {
  const skin = SKIN_BY_ID.get(id);
  if (!skin || !profile.owned[id]) return profile;
  return { ...profile, equipped: { ...profile.equipped, [skin.slot]: id } };
}
