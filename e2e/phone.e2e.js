import { expect, test } from '@playwright/test';
import { modeButton, openMenu } from './helpers';

test('on a phone: menu, shop as a sheet under the globe, and a game by touch', async ({ page }) => {
  await openMenu(page, { profile: { xp: 0, coins: 500 } });
  await expect(page.getByRole('heading', { name: 'Where in the world?' })).toBeVisible();

  await page.getByRole('button', { name: /^Shop/ }).tap();
  const shop = page.getByRole('region', { name: 'Skin shop' });
  await expect(shop).toBeVisible();
  const box = await shop.boundingBox();
  // the shop fills only the lower part, so the globe above stays in view
  expect(box.y).toBeGreaterThan(844 * 0.3);
  await shop.getByRole('button', { name: 'Try Lava world' }).tap();
  await expect(shop.getByRole('status')).toContainText('Trying on Lava world');
  await shop.getByRole('button', { name: 'Buy Bubblegum for 100 coins' }).tap();
  await expect(shop).toContainText('400 coins');
  await shop.getByRole('button', { name: 'Back to games' }).tap();

  const modes = page.getByRole('list', { name: 'Game modes' });
  await modeButton(page, /Capital Rush/).scrollIntoViewIfNeeded();
  await modes.getByRole('button', { name: /Capital Rush/ }).tap();
  await page.getByRole('region', { name: 'Question' }).getByRole('list').getByRole('button').first().tap();
  await expect(page.getByRole('button', { name: 'Next round' })).toBeVisible();
});
