/** Formatting helpers for numbers and lists shown in the country panel. */

const DASH = '—';

/** 1428627663 -> "1,428,627,663" */
export function formatNumber(value, locale = 'en-US') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DASH;
  return value.toLocaleString(locale);
}

/** 1428627663 -> "1.4B" (used where space is tight, like the hover label) */
export function formatCompact(value, locale = 'en-US') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DASH;
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** 3287263 -> "3,287,263 km²" */
export function formatArea(km2, locale = 'en-US') {
  if (typeof km2 !== 'number' || !Number.isFinite(km2)) return DASH;
  return `${Math.round(km2).toLocaleString(locale)} km²`;
}

/** ['Hindi', 'English'] -> "Hindi, English"; empty -> "—" */
export function formatList(items) {
  const clean = (items ?? []).filter(Boolean);
  return clean.length ? clean.join(', ') : DASH;
}

/** REST Countries currencies object -> "Indian rupee (₹)" */
export function formatCurrencies(currencies) {
  if (!currencies || typeof currencies !== 'object') return DASH;
  const parts = Object.entries(currencies).map(([code, c]) => {
    const name = c?.name ?? code;
    return c?.symbol ? `${name} (${c.symbol})` : name;
  });
  return formatList(parts);
}

/** 1428627663 -> "1.4 billion"; 5400000 -> "5.4 million"; 38000 -> "38,000" */
export function formatPopulationWords(value, locale = 'en-US') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return DASH;
  const one = (n) => n.toLocaleString(locale, { maximumFractionDigits: 1 });
  if (value >= 1e9) return `${one(value / 1e9)} billion`;
  if (value >= 1e6) return `${one(value / 1e6)} million`;
  return Math.round(value).toLocaleString(locale);
}

/** 1 -> "1st", 2 -> "2nd", 13 -> "13th", 22 -> "22nd" */
export function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
}

/**
 * A short version of a long fact for the round card: whole sentences up to
 * about `max` characters, or the first sentence cut at a word with "…".
 */
export function shortText(text, max = 170) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const sentences = clean.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [clean];
  let out = '';
  for (const s of sentences) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  out = out.trim();
  if (out) return out;
  const cut = clean.slice(0, max);
  // Prefer ending at a clause (after ";" or ":"), then at a word.
  const clause = Math.max(cut.lastIndexOf('; '), cut.lastIndexOf(': '));
  const end = clause >= max * 0.5 ? clause : Math.max(cut.lastIndexOf(' '), max * 0.6);
  return `${cut.slice(0, end).replace(/[,;:\s]+$/, '')}…`;
}
