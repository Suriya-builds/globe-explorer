import { expect, test } from '@playwright/test';
import { answerCapitalRight, modeButton, openMenu } from './helpers';

test('country mastery: a game fills the atlas, the globe shows mastery colours, a sheet shows the country’s mastery', async ({ page }) => {
  test.setTimeout(150_000);
  await openMenu(page);
  await modeButton(page, /Capital Rush/).click();
  for (let i = 0; i < 10; i++) {
    await answerCapitalRight(page);
    await page.getByRole('button', { name: /^(Next round|See results)$/ }).click();
  }
  await page.getByRole('button', { name: 'Main menu' }).click();
  await page.getByRole('button', { name: 'My atlas' }).click();
  const atlas = page.getByRole('region', { name: 'My atlas' });
  await expect(atlas).toContainText(/10\s*of \d+ found/);
  await expect(atlas).toContainText('100%'); // every answer right
  await expect(page.locator('.globe-layer canvas').first()).toBeVisible();
  const row = atlas.getByRole('button', { name: /mastery 20%/ }).first();
  const name = (await row.getAttribute('aria-label')).split(':')[0];
  await row.click();
  await expect(page.getByRole('complementary', { name }).getByLabel('Your mastery')).toContainText('1 of 1 answers right');
});

test('country mastery: a country missed before comes back first in a later game', async ({ page }) => {
  await openMenu(page, { mastery: { PER: { seen: 2, right: 0, box: 0, due: '2026-01-01', last: 0 } } });
  await modeButton(page, /Capital Rush/).click();
  await expect(page.getByRole('region', { name: 'Question' }).getByRole('list')).toHaveAttribute('aria-label', 'What is the capital of Peru?');
});
