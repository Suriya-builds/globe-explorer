import { usesSnapshot } from '../api/restCountries';

/*
 * How fresh the numbers are, so players know what they're looking at.
 * The offline/site build's populations come from Natural Earth's estimates,
 * most of them for 2019 (its POP_YEAR field); see snapshot/README.md.
 */
export const SNAPSHOT_POPULATION_YEAR = 2019;

/** One line for the country sheet: where the facts and numbers come from, and how old they are. */
export function sourceLine(articleSource) {
  const parts = [];
  if (articleSource?.updated) {
    const d = new Date(`${articleSource.updated}T00:00:00Z`);
    const when = Number.isNaN(d.getTime()) ? articleSource.updated : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    parts.push(`Facts: The World Factbook, as of ${when}.`);
  }
  parts.push(usesSnapshot() ? `Population: estimates from about ${SNAPSHOT_POPULATION_YEAR}.` : 'Population: REST Countries, live.');
  return parts.join(' ');
}
