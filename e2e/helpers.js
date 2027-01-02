import { expect } from '@playwright/test';

/** Opens the site with a clean save and waits until the games can start. */
export async function openMenu(page, { profile } = {}) {
  await page.addInitScript((profile) => {
    if (sessionStorage.getItem('e2e-seeded')) return;
    sessionStorage.setItem('e2e-seeded', '1');
    localStorage.clear();
    if (profile) localStorage.setItem('globe-explorer:profile', JSON.stringify(profile));
  }, profile ?? null);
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
