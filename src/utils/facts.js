import { formatNumber, formatPopulationWords, ordinal } from './format';

/**
 * "Did you know?" facts worked out by comparing a country with all the others
 * (rankings, density, share of the world's people). The text facts from the
 * encyclopedia are added on the article page.
 *
 * @param {object} entry   the country (from buildCountryIndex)
 * @param {Array}  entries every country
 * @returns {Array<{lead: string, text: string}>}
 */
export function rankFacts(entry, entries) {
  if (!entry?.hasDetails) return [];
  const facts = [];
  const name = entry.name;

  const peopled = entries.filter((e) => e.hasDetails && e.population > 0).sort((a, b) => b.population - a.population);
  const popRank = peopled.findIndex((e) => e.code === entry.code) + 1;
  if (popRank > 0) {
    facts.push({
      lead: 'Population rank',
      text:
        popRank === 1
          ? `${name} has more people than any other country.`
          : `${name} is the ${ordinal(popRank)} most populous of ${peopled.length} countries and territories, with about ${formatPopulationWords(entry.population)} people.`,
    });
    const world = peopled.reduce((sum, e) => sum + e.population, 0);
    const oneIn = Math.round(world / entry.population);
    if (oneIn >= 2 && oneIn <= 100) {
      facts.push({ lead: 'Share of humanity', text: `Roughly 1 in every ${oneIn} people on Earth lives in ${name}.` });
    }
  }

  const sized = entries.filter((e) => e.hasDetails && e.area > 0).sort((a, b) => b.area - a.area);
  const areaRank = sized.findIndex((e) => e.code === entry.code) + 1;
  if (areaRank > 0) {
    let text = `${name} is the ${ordinal(areaRank)} largest of ${sized.length} countries and territories by area.`;
    if (areaRank === 1) text = `${name} is the largest country in the world by area.`;
    if (areaRank === sized.length) text = `${name} is the smallest country in the world by area.`;
    facts.push({ lead: 'Size rank', text });
  }

  if (entry.population > 0 && entry.area > 0) {
    const dense = entries
      .filter((e) => e.hasDetails && e.population > 0 && e.area > 0)
      .map((e) => ({ code: e.code, d: e.population / e.area }))
      .sort((a, b) => b.d - a.d);
    const density = entry.population / entry.area;
    const rank = dense.findIndex((e) => e.code === entry.code) + 1;
    let extra = '';
    // "Top 10 on Earth" only means something when (nearly) every country is in the list.
    if (rank > 0 && dense.length >= 100) {
      if (rank <= 10) extra = ` That makes it one of the 10 most crowded places on Earth.`;
      else if (rank > dense.length - 10) extra = ` That makes it one of the 10 emptiest places on Earth.`;
    }
    const per = density >= 10 ? formatNumber(Math.round(density)) : density.toFixed(1);
    facts.push({ lead: 'Crowding', text: `About ${per} people live in each square kilometre.${extra}` });
  }

  if (entry.languages?.length >= 3) {
    facts.push({ lead: 'Languages', text: `${name} lists ${entry.languages.length} languages: ${entry.languages.join(', ')}.` });
  }
  if (entry.capital?.length >= 2) {
    facts.push({ lead: 'Capitals', text: `${name} has ${entry.capital.length} capital cities: ${entry.capital.join(', ')}.` });
  }
  return facts;
}
