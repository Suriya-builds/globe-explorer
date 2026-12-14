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
