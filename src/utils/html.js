/**
 * react-globe.gl shows hover labels as raw HTML strings, so any text we put
 * in them must be escaped first (country names come from an external API).
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only allow https image URLs, or plain relative paths like "flags/ind.svg" (demo build). */
function safeImageUrl(url) {
  if (typeof url !== 'string') return null;
  if (/^https:\/\//i.test(url)) return url;
  if (/^[a-z0-9_-]+(\/[a-z0-9_.-]+)*\.(svg|png|webp)$/i.test(url)) return url;
  return null;
}

/** HTML for the tooltip that follows the mouse over a country. */
export function countryLabelHtml(entry, fallbackName, populationText) {
  const name = escapeHtml(entry?.name ?? fallbackName ?? 'Unknown');
  const flagUrl = safeImageUrl(entry?.flag?.png ?? entry?.flag?.svg);
  const emoji = entry?.flag?.emoji ? `<span class="globe-label__emoji">${escapeHtml(entry.flag.emoji)}</span>` : '';
  const flag = flagUrl ? `<img src="${escapeHtml(flagUrl)}" alt="" class="globe-label__flag" />` : emoji;
  const pop = populationText ? `<span class="globe-label__meta">Population ${escapeHtml(populationText)}</span>` : '';
  return `<div class="globe-label">${flag}<span class="globe-label__name">${name}</span>${pop}</div>`;
}
