import { expect, test } from '@playwright/test';
import { answerCapitalRight, modeButton, openMenu } from './helpers';

test('friend challenge: send a Capital Rush link, a friend plays the same questions and sees who won', async ({ page, browser }) => {
  test.setTimeout(240_000); // two whole games with the 3D globe drawn in software
  await openMenu(page);
  await modeButton(page, /Capital Rush/).click();
  const asked = [];
  for (let i = 0; i < 10; i++) {
    asked.push(await page.getByRole('region', { name: 'Question' }).getByRole('list').getAttribute('aria-label'));
    await answerCapitalRight(page);
    await page.getByRole('button', { name: /^(Next round|See results)$/ }).click();
  }
  await page.getByRole('button', { name: /Challenge a friend/ }).click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Suri');
  await page.getByRole('button', { name: 'Send the challenge' }).click();
  const link = await page.getByRole('textbox', { name: 'Challenge link' }).inputValue();
  expect(link).toMatch(/^http:\/\/localhost:4173\/#c=[A-Za-z0-9_-]+$/);

  // the friend: a different browser profile, nothing saved
  const friendContext = await browser.newContext();
  const friend = await friendContext.newPage();
  await friend.goto(link);
  const card = friend.getByRole('region', { name: /Suri challenges you!/ });
  await expect(card).toContainText('Capital Rush');
  await expect(card.getByRole('button', { name: 'Accept the challenge' })).toBeEnabled();
  await card.getByRole('button', { name: 'Accept the challenge' }).click();
  for (let i = 0; i < 10; i++) {
    await expect(friend.getByRole('region', { name: 'Question' }).getByRole('list')).toHaveAttribute('aria-label', asked[i]);
    await friend.getByRole('region', { name: 'Question' }).getByRole('list').getByRole('button').first().click();
    await friend.getByRole('button', { name: /^(Next round|See results)$/ }).click();
  }
  const result = friend.getByRole('status', { name: 'Challenge result' });
  // Suri answered every question right and fast, so the friend picking the first option every time can't win
  await expect(result).toContainText(/Suri wins by [\d,]+\./);
  await expect(friend.getByRole('button', { name: /Send it back to Suri/ })).toBeVisible();
  await friendContext.close();
});
