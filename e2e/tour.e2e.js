import { expect, test } from '@playwright/test';
import { answerCapitalRight, openMenu } from './helpers';

const passed = (best = 8000) => ({ best });

test('World Tour: the route shows on the 3D globe, and a fresh player starts in Europe', async ({ page }) => {
  await openMenu(page);
  await page.getByRole('button', { name: 'Start the tour' }).click();
  const tour = page.getByRole('region', { name: 'World Tour' });
  await expect(tour.getByRole('button', { name: /^Europe: Now boarding/ })).toBeVisible();
  await expect(tour.getByRole('button', { name: 'Fly: Europe leg 1' })).toBeEnabled();
  await expect(tour.getByRole('button', { name: /^Africa: Later on the route/ })).toBeVisible();
  // tapping a continent's pass turns the globe to it
  await tour.getByRole('button', { name: /^Oceania/ }).click();
  await expect(tour.getByText('Finish the continents before this one to fly here.')).toBeVisible();
  await expect(page.locator('.globe-layer canvas').first()).toBeVisible();

  await tour.getByRole('button', { name: /^Europe/ }).click();
  await tour.getByRole('button', { name: 'Fly: Europe leg 1' }).click();
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText('Europe · Leg 1: Flag parade');
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText('Round 1/6');
});

test('World Tour: passing the last leg stamps Europe, gives the Comic pop globe, and Africa opens the next day', async ({ page }) => {
  test.setTimeout(200_000); // a whole leg, then painting the new globe, with 3D drawn in software
  // legs 1, 3, 4 and 5 already passed; leg 2 (capitals) is the one left
  await openMenu(page, {
    profile: { xp: 500, coins: 0, tour: { legs: { 'europe-1': passed(), 'europe-3': passed(), 'europe-4': passed(), 'europe-5': passed() }, done: {} } },
  });
  await expect(page.getByText('Next stop: Europe, leg 2 of 5.')).toBeVisible();
  await page.getByRole('button', { name: 'Open the tour' }).click();
  await page.getByRole('button', { name: 'Fly: Europe leg 2' }).click();
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText('Europe · Leg 2: Capital hop');
  for (let i = 0; i < 6; i++) {
    await answerCapitalRight(page);
    await page.getByRole('button', { name: /^(Next round|See results)$/ }).click();
  }
  const result = page.getByRole('status').filter({ hasText: 'Leg passed!' });
  await expect(result).toBeVisible();
  await expect(result.getByLabel(/of 3 stars/)).toHaveAttribute('aria-label', /^[23] of 3 stars$/);
  await expect(result).toContainText('Europe stamped!');
  await expect(result).toContainText('a new globe: Comic pop');
  await expect(result).toContainText('Your visa for Africa comes through tomorrow.');
  await expect(page.getByRole('list', { name: 'New stamps' })).toContainText('Europe');

  await page.getByRole('button', { name: 'Back to the tour' }).click();
  const tour = page.getByRole('region', { name: 'World Tour' });
  await expect(tour.getByRole('button', { name: /^Europe: Stamped/ })).toBeVisible();
  await tour.getByRole('button', { name: /^Africa: Visa comes tomorrow/ }).click();
  await expect(tour.getByText(/Your visa for Africa comes through tomorrow/)).toBeVisible();

  // the prize is saved and ready to use in the shop
  await page.reload();
  await page.getByRole('button', { name: /^Shop/ }).click();
  await expect(page.getByRole('button', { name: 'Use Comic pop' })).toBeVisible();
  await page.getByRole('button', { name: 'Use Comic pop' }).click();
  await expect(page.getByRole('region', { name: 'Skin shop' })).toContainText('✓ In use');
});

test('World Tour: the next day, Africa is open', async ({ page }) => {
  await openMenu(page, { profile: { tour: { legs: {}, done: { europe: '2026-01-01' } } } });
  await expect(page.getByText('Next stop: Africa, leg 1 of 5.')).toBeVisible();
  await page.getByRole('button', { name: 'Open the tour' }).click();
  await expect(page.getByRole('button', { name: 'Fly: Africa leg 1' })).toBeEnabled();
});
