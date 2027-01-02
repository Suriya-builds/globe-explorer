import { expect } from '@playwright/test';

/** Opens the site with a clean save and waits until the games can start. */
export async function openMenu(page, { profile, mastery } = {}) {
  await page.addInitScript(({ profile, mastery }) => {
    if (sessionStorage.getItem('e2e-seeded')) return;
    sessionStorage.setItem('e2e-seeded', '1');
    localStorage.clear();
    if (profile) localStorage.setItem('globe-explorer:profile', JSON.stringify(profile));
    if (mastery) localStorage.setItem('globe-explorer:mastery', JSON.stringify(mastery));
  }, { profile: profile ?? null, mastery: mastery ?? null });
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
}

export const modeButton = (page, name) => page.getByRole('list', { name: 'Game modes' }).getByRole('button', { name });

/** Answers the current multiple-choice question with its first option and moves on. */
export async function answerFirstAndContinue(page) {
  const question = page.getByRole('region', { name: 'Question' });
  await question.getByRole('list').getByRole('button').first().click();
  const next = page.getByRole('button', { name: /^(Next round|See results)$/ });
  const label = await next.textContent();
  await next.click();
  return label;
}

/** The final score from the summary heading ("7,420 / 10,000"). */
export async function finalScore(page) {
  const summary = page.getByRole('region', { name: /\/ 10,000/ });
  await expect(summary).toBeVisible();
  const text = await page.locator('#summary-title').textContent();
  return Number(text.match(/([\d,]+)\s*\/\s*10,000/)[1].replace(/,/g, ''));
}

/** Answers a capital question correctly, looking the answer up in the site's own data, as a player who knows every capital would. */
export async function answerCapitalRight(page) {
  const question = page.getByRole('region', { name: 'Question' });
  const prompt = await question.getByRole('list').getAttribute('aria-label');
  const right = await page.evaluate(async (prompt) => {
    const data = await (await fetch('data/countries-snapshot.json')).json();
    const byCountry = prompt.match(/^What is the capital of (.+)\?$/);
    if (byCountry) return data.find((c) => c.name.common === byCountry[1])?.capital?.[0];
    const byCapital = prompt.match(/^(.+) is the capital of which country\?$/);
    return data.find((c) => c.capital?.[0] === byCapital[1])?.name.common;
  }, prompt);
  await question.getByRole('button', { name: new RegExp(`${right.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).click();
}
