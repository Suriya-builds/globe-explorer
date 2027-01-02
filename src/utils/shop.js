/**
 * Coins and the skin shop. Coins come from finished games and only buy looks:
 * no real money, no accounts, everything stays on this device. Pure functions;
 * useGame keeps the coins, owned skins and chosen skins in the profile.
 */

export const SLOTS = [
  { id: 'globe', label: 'Globe styles', blurb: 'How the Earth looks behind every game.' },
  { id: 'pin', label: 'Answer markers', blurb: 'In map games, a pulsing ring marks the right country and an arc flies from your guess to it. Tap Try to see one on the globe.' },
  { id: 'card', label: 'Card frames', blurb: 'The stripes round every question card.' },
  { id: 'sky', label: 'Sky backdrops', blurb: 'The sky behind the globe on every screen.' },
];

/*
 * Each skin: id, slot, name, price (0 = free and owned from the start),
 * blurb and swatch (colours for the shop preview).
 */
export const SKINS = [
  { id: 'globe-classic', slot: 'globe', name: 'Blue Marble', price: 0, blurb: 'The satellite Earth by day.', swatch: ['#2d5bff', '#2fd99b', '#ffffff'] },
  { id: 'globe-vintage', slot: 'globe', name: 'Old atlas', price: 200, blurb: 'A hand-inked explorer’s map on old parchment.', swatch: ['#e9d3a0', '#5a3414', '#f6e3b4'] },
  { id: 'globe-night', slot: 'globe', name: 'City lights', price: 350, blurb: 'The planet at night, glowing with its cities.', swatch: ['#0b1030', '#ffc83d', '#ff8a3d'] },
  { id: 'globe-frost', slot: 'globe', name: 'Snowball', price: 250, blurb: 'A cartoon ice world: snowy white land on a frosty sea.', swatch: ['#8fd3ff', '#ffffff', '#2d5bff'] },
  { id: 'globe-neon', slot: 'globe', name: 'Neon grid', price: 500, blurb: 'A dark Earth with glowing borders and a pink halo.', swatch: ['#0a0a2a', '#00ffe0', '#ff3df0'] },
  { id: 'globe-lava', slot: 'globe', name: 'Lava world', price: 600, blurb: 'Black rock continents floating on a sea of glowing lava.', swatch: ['#ff4d00', '#2b1b17', '#ffb703'] },
  { id: 'globe-toon', slot: 'globe', name: 'Toon world', price: 300, blurb: 'A cartoon Earth: bright countries, thick outlines, a bubbly sea.', swatch: ['#3fb8f5', '#ffd166', '#ff8fab'] },
  { id: 'globe-candy', slot: 'globe', name: 'Candy land', price: 350, blurb: 'Pastel countries iced in white on a pink sea full of sprinkles.', swatch: ['#ff9ecf', '#c3ffd0', '#fff3b0'] },
  { id: 'globe-blueprint', slot: 'globe', name: 'Blueprint', price: 300, blurb: 'The world as an engineer’s plan: white lines on blue.', swatch: ['#1f4fa8', '#ffffff', '#5a86d6'] },
  { id: 'globe-chalk', slot: 'globe', name: 'Chalkboard', price: 250, blurb: 'Drawn in chalk on a green classroom board.', swatch: ['#23463d', '#ffffff', '#fff3b0'] },
  { id: 'globe-pixel', slot: 'globe', name: 'Pixel world', price: 400, blurb: 'A chunky 8-bit planet, like an old video game.', swatch: ['#2b3bbd', '#2fb344', '#e9c46a'] },

  // Earned on the World Tour, never sold: `earn` is the stamp that unlocks it.
  { id: 'globe-alpine', slot: 'globe', name: 'Comic pop', price: null, earn: 'tour-europe', blurb: 'Halftone dots, loud colours and fat black outlines. Finish Europe on the World Tour.', swatch: ['#2fc6ff', '#ffde00', '#ff3b3b'] },
  { id: 'globe-savanna', slot: 'globe', name: 'Safari sunset', price: null, earn: 'tour-africa', blurb: 'Black silhouettes edged in gold on a sunset sea. Finish Africa on the World Tour.', swatch: ['#ff6fb5', '#1b0f2e', '#ffc83d'] },
  { id: 'globe-jade', slot: 'globe', name: 'Jade', price: null, earn: 'tour-asia', blurb: 'A green stone Earth with a soft jade halo. Finish Asia on the World Tour.', swatch: ['#9df0c8', '#1f8a5b', '#0c4a34'] },
  { id: 'globe-reef', slot: 'globe', name: 'Coral reef', price: null, earn: 'tour-oceania', blurb: 'Turquoise lagoons and coral pink coasts. Finish Oceania on the World Tour.', swatch: ['#7fe6ff', '#ff6fb5', '#05bfdb'] },
  { id: 'globe-rainforest', slot: 'globe', name: 'Rainforest', price: null, earn: 'tour-south-america', blurb: 'Deep jungle green under a misty sky. Finish South America on the World Tour.', swatch: ['#8fdc6a', '#1f6b12', '#d6ffbf'] },
  { id: 'globe-maple', slot: 'globe', name: 'Stained glass', price: null, earn: 'tour-north-america', blurb: 'Jewel-coloured countries in thick black leading. Finish North America on the World Tour.', swatch: ['#0f8b8d', '#e63946', '#e9c46a'] },
  { id: 'globe-gold', slot: 'globe', name: 'Golden globe', price: null, earn: 'world-explorer', blurb: 'Polished gold continents on a midnight sea. Finish the whole World Tour.', swatch: ['#121a6b', '#ffd23f', '#fff8d6'] },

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
  // Drawn styles paint their own map (see drawnGlobes.js) instead of the photo
  'globe-vintage': { drawn: 'parchment', shine: false, clouds: 0.15, atmosphere: '#ffd58a', stroke: 'rgba(0, 0, 0, 0)' },
  // `glow` lights the image up by itself, so the cities shine even on the dark side
  'globe-night': { image: 'night', tint: '#ffffff', glow: '#ffe2a8', shine: false, clouds: 0.1, atmosphere: '#7f9bff', stroke: 'rgba(255, 200, 61, 0.35)' },
  'globe-frost': { drawn: 'snow', shine: true, clouds: 0.5, atmosphere: '#ffffff', stroke: 'rgba(0, 0, 0, 0)' },
  'globe-neon': { image: 'dark', tint: '#ffffff', shine: false, clouds: 0, atmosphere: '#ff3df0', stroke: 'rgba(0, 255, 224, 0.9)' },
  'globe-lava': { drawn: 'lava', shine: false, clouds: 0, atmosphere: '#ff5a1f', stroke: 'rgba(0, 0, 0, 0)', lit: 0.55 },
  'globe-toon': { drawn: 'toon', shine: false, clouds: 0.35, atmosphere: '#9fdcff', stroke: 'rgba(0, 0, 0, 0)' },
  'globe-candy': { drawn: 'candy', shine: true, clouds: 0, atmosphere: '#ffb3dc', stroke: 'rgba(0, 0, 0, 0)' },
  'globe-blueprint': { drawn: 'blueprint', shine: false, clouds: 0, atmosphere: '#cfe3ff', stroke: 'rgba(0, 0, 0, 0)', lit: 0.45 },
  'globe-chalk': { drawn: 'chalk', shine: false, clouds: 0, atmosphere: '#c8ffe8', stroke: 'rgba(0, 0, 0, 0)', lit: 0.45 },
  'globe-pixel': { drawn: 'pixel', shine: false, clouds: 0, atmosphere: '#7f9bff', stroke: 'rgba(0, 0, 0, 0)', sharp: true },
};

// World Tour globes: the day photo through a colour, with a matching glow
Object.assign(GLOBE_STYLES, {
  'globe-alpine': { drawn: 'comic', shine: false, clouds: 0, atmosphere: '#2fc6ff', stroke: 'rgba(0, 0, 0, 0)' },
  'globe-savanna': { drawn: 'safari', shine: false, clouds: 0, atmosphere: '#ff8fc8', stroke: 'rgba(0, 0, 0, 0)', lit: 0.5 },
  'globe-jade': { image: 'day', tint: '#a8f2cf', glow: '#05301f', shine: true, clouds: 0.45, atmosphere: '#6ff2b8', stroke: 'rgba(12, 74, 52, 0.7)', preview: 'sepia(0.5) saturate(2) hue-rotate(100deg)' },
  'globe-reef': { image: 'day', tint: '#8af0ff', glow: '#003a45', shine: true, clouds: 0.5, atmosphere: '#ff8fc8', stroke: 'rgba(255, 111, 181, 0.8)', preview: 'saturate(1.6) hue-rotate(-15deg) brightness(1.15)' },
  'globe-rainforest': { image: 'day', tint: '#9be07a', glow: '#0b2a04', shine: false, clouds: 1, atmosphere: '#c8ffb0', stroke: 'rgba(214, 255, 191, 0.5)', preview: 'sepia(0.4) saturate(2.2) hue-rotate(50deg)' },
  'globe-maple': { drawn: 'glass', shine: true, clouds: 0, atmosphere: '#7fe6ff', stroke: 'rgba(0, 0, 0, 0)', lit: 0.5 },
  'globe-gold': { drawn: 'gold', shine: true, clouds: 0, atmosphere: '#ffe27a', stroke: 'rgba(0, 0, 0, 0)', lit: 0.35 },
});

/** Colours each pin skin uses on the globe. */
export const PIN_STYLES = {
  'pin-sun': { ring: '255, 200, 61', arc: ['rgba(240, 56, 74, 0.95)', 'rgba(47, 217, 155, 0.95)'] },
  'pin-candy': { ring: '255, 111, 181', arc: ['rgba(160, 107, 255, 0.95)', 'rgba(255, 111, 181, 0.95)'] },
  'pin-lime': { ring: '182, 255, 61', arc: ['rgba(22, 25, 74, 0.95)', 'rgba(182, 255, 61, 0.95)'] },
  'pin-ice': { ring: '143, 211, 255', arc: ['rgba(45, 91, 255, 0.95)', 'rgba(255, 255, 255, 0.95)'] },
};

/**
 * Coins for a finished game: 1 per 100 points, 2 per answer in the best
 * streak (up to 10), 25 for the daily trip, 10 per new stamp and 100 per
 * continent finished on the World Tour, 25 for beating a friend's challenge,
 * 5 per country mastered and 50 per continent mastered.
 * A decent game earns about 50 to 80, so the first skin comes in 2 or 3 games.
 */
export function coinsFor({ score = 0, bestStreak = 0, daily = false, newStamps = 0, continents = 0, challengeWin = false, mastered = 0, masteredContinents = 0 } = {}) {
  return (
    Math.floor(Math.max(0, score) / 100) + Math.min(Math.max(0, bestStreak), 10) * 2 + (daily ? 25 : 0) + newStamps * 10 + continents * 100 + (challengeWin ? 25 : 0) + mastered * 5 + masteredContinents * 50
  );
}

/** Shop fields of a stored profile, with anything missing or broken filled in. */
export function cleanShop(raw) {
  const coins = Number.isFinite(raw?.coins) && raw.coins > 0 ? Math.floor(raw.coins) : 0;
  const owned = {};
  for (const s of SKINS) if (s.price === 0 || raw?.owned?.[s.id] === true) owned[s.id] = true;
  // a tour skin is owned once its stamp is in the passport
  for (const s of SKINS) if (s.earn && typeof raw?.stamps?.[s.earn] === 'string') owned[s.id] = true;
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
  if (skin.earn || skin.price == null) return { profile, ok: false, reason: 'earned' };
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
