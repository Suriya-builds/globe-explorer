/**
 * Country search used by the search box.
 *
 * Results are ranked so that the most likely match comes first:
 *   0  exact name or code   ("india", "ind")
 *   1  name starts with     ("ind" -> India, Indonesia)
 *   2  a word in the name starts with ("korea" -> South Korea)
 *   3  official name contains
 *   4  name contains anywhere
 *   5  capital matches      ("tokyo" -> Japan)
 */

/** Lowercase and strip accents so "cote" finds "Côte d'Ivoire". */
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function scoreEntry(entry, q) {
  const name = normalize(entry.name);
  const code = normalize(entry.code);
  if (name === q || code === q) return 0;
  if (name.startsWith(q)) return 1;
  if (name.split(/[\s\-']+/).some((word) => word.startsWith(q))) return 2;
  if (normalize(entry.officialName).includes(q)) return 3;
  if (name.includes(q)) return 4;
  if ((entry.capital ?? []).some((cap) => normalize(cap).startsWith(q))) return 5;
  return null;
}

/**
 * @param {Iterable} entries country index entries
 * @param {string} query what the user typed
 * @param {number} limit max results
 */
export function searchCountries(entries, query, limit = 8) {
  const q = normalize(query);
  if (!q) return [];
  const scored = [];
  for (const entry of entries) {
    const score = scoreEntry(entry, q);
    if (score !== null) scored.push({ entry, score });
  }
  scored.sort((a, b) => a.score - b.score || a.entry.name.localeCompare(b.entry.name));
  return scored.slice(0, limit).map((s) => s.entry);
}
