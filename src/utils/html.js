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

/** Only allow https image URLs in the label. */
function safeImageUrl(url) {
  return typeof url === 'string' && /^https:\/\//i.test(url) ? url : null;
}

/** HTML for the tooltip that follows the mouse over a country. */
export function countryLabelHtml(entry, fallbackName, populationText) {
  const name = escapeHtml(entry?.name ?? fallbackName ?? 'Unknown');
  const flagUrl = safeImageUrl(entry?.flag?.png ?? entry?.flag?.svg);
  const flag = flagUrl ? `<img src="${escapeHtml(flagUrl)}" alt="" class="globe-label__flag" />` : '';
  const pop = populationText ? `<span class="globe-label__meta">Population ${escapeHtml(populationText)}</span>` : '';
  return `<div class="globe-label">${flag}<span class="globe-label__name">${name}</span>${pop}</div>`;
}
