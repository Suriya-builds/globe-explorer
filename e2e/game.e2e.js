import { expect, test } from '@playwright/test';
import { answerFirstAndContinue, finalScore, modeButton, openMenu } from './helpers';

test('the real 3D globe draws on the menu', async ({ page }) => {
  await openMenu(page);
  const canvas = page.locator('.globe-layer canvas').first();
  await expect(canvas).toBeVisible();
  await expect(page.getByRole('heading', { name: /3D isn’t available/ })).toHaveCount(0);
  // the canvas shows more than one colour once the Earth image has loaded
  await expect
    .poll(async () => {
      const shot = await canvas.screenshot();
      return new Set([...shot.subarray(shot.length - 4000)].map((b) => b >> 5)).size;
    }, { timeout: 20_000 })
    .toBeGreaterThan(3);
  await expect(modeButton(page, /Pinpoint/)).toBeEnabled();
});

test('every game starts, and Quit goes back to the menu', async ({ page }) => {
  await openMenu(page);
  for (const name of ['Pinpoint', 'Shape Shifter', 'Flag Frenzy', 'Higher or Lower', 'Capital Rush', 'Mystery Country', 'Map Blitz']) {
    await modeButton(page, new RegExp(name)).click();
    const hud = page.getByRole('group', { name: 'Game status' });
    await expect(hud, name).toContainText(name === 'Map Blitz' ? /Found 0/ : /Round 1\//);
    await page.getByRole('button', { name: 'Quit game' }).click();
    await expect(page.getByRole('list', { name: 'Game modes' })).toBeVisible();
  }
  // and today's trip
  await page.getByRole('button', { name: /Start today’s trip|Play it again/ }).click();
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText(/Round 1\//);
});

test('a full Flag Frenzy game ends at no more than 10,000, pays coins, and a refresh keeps the progress', async ({ page }) => {
  await openMenu(page);
  await modeButton(page, /Flag Frenzy/).click();
  for (let i = 0; i < 10; i++) {
    const label = await answerFirstAndContinue(page);
    if (label === 'See results') break;
  }
  const score = await finalScore(page);
  expect(score).toBeGreaterThanOrEqual(0);
  expect(score).toBeLessThanOrEqual(10_000);
  await expect(page.getByText(/\+\d+ coins/)).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('globe-explorer:profile')));
  expect(saved.coins).toBeGreaterThan(0);
  expect(saved.xp).toBeGreaterThan(0);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  await expect(page.getByRole('complementary', { name: 'Your level and coins' })).toContainText(`${saved.coins} coins`);
  await page.getByRole('button', { name: 'My passport' }).click();
  await expect(page.getByRole('list', { name: 'Stamps' })).toContainText('Stamped');
});

test('a perfect, fast Capital Rush run gets close to 10,000 and never goes over', async ({ page }) => {
  await openMenu(page);
  await modeButton(page, /Capital Rush/).click();
  for (let i = 0; i < 10; i++) {
    const question = page.getByRole('region', { name: 'Question' });
    const prompt = await question.getByRole('list').getAttribute('aria-label');
    // find the right option from the game's own data, as a player who knows every capital would
    const right = await page.evaluate(async (prompt) => {
      const data = await (await fetch('data/countries-snapshot.json')).json();
      const byCountry = prompt.match(/^What is the capital of (.+)\?$/);
      if (byCountry) return data.find((c) => c.name.common === byCountry[1])?.capital?.[0];
      const byCapital = prompt.match(/^(.+) is the capital of which country\?$/);
      return data.find((c) => c.capital?.[0] === byCapital[1])?.name.common;
    }, prompt);
    await question.getByRole('button', { name: new RegExp(`${right.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).click();
    await expect(page.getByRole('status').filter({ hasText: /Perfect!|Correct!/ })).toBeVisible();
    await page.getByRole('button', { name: /^(Next round|See results)$/ }).click();
  }
  const score = await finalScore(page);
  expect(score).toBeLessThanOrEqual(10_000);
  expect(score).toBeGreaterThan(9_000);
});

test('the timer runs out and the round scores nothing', async ({ page }) => {
  // real time, not a fake clock: a fake clock also fast-forwards every frame of the software-drawn globe
  await openMenu(page);
  await modeButton(page, /Capital Rush/).click();
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText('Round 1/10');
  await expect(page.getByText('Time’s up!')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText(/Score\s*0/);
});

test('a double tap on an answer counts once', async ({ page }) => {
  await openMenu(page);
  await modeButton(page, /Flag Frenzy/).click();
  const first = page.getByRole('region', { name: 'Question' }).getByRole('list').getByRole('button').first();
  await first.dblclick();
  await expect(page.getByRole('status').filter({ hasText: /Perfect!|Correct!|Not quite/ })).toHaveCount(1);
  await page.getByRole('button', { name: 'Next round' }).click();
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText('Round 2/10');
});

test('Pinpoint: tapping the real globe gives a result', async ({ page }) => {
  await openMenu(page);
  await modeButton(page, /Pinpoint/).click();
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText('Round 1/5');
  const canvas = page.locator('.globe-layer canvas').first();
  const box = await canvas.boundingBox();
  // tap a few spots near the middle of the globe until one lands on a country
  const spots = [[0, 0], [0.05, -0.05], [-0.06, 0.04], [0.08, 0.08], [-0.1, -0.08], [0.12, 0], [0, 0.12]];
  for (const [dx, dy] of spots) {
    await page.mouse.click(box.x + box.width * (0.5 + dx), box.y + box.height * (0.42 + dy));
    if (await page.getByRole('button', { name: /^(Next round|See results)$/ }).isVisible()) break;
  }
  await expect(page.getByRole('button', { name: 'Next round' })).toBeVisible();
});

test('without WebGL the site says so and the quiz games still work', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (/webgl/i.test(type)) return null;
      return original.call(this, type, ...rest);
    };
  });
  await openMenu(page);
  // the menu marks the map games rather than covering its cards with the no-3D box
  await expect(page.getByRole('heading', { name: /3D isn’t available/ })).toHaveCount(0);
  await expect(modeButton(page, /Pinpoint/)).toBeDisabled();
  await expect(modeButton(page, /Pinpoint/)).toContainText('Needs the 3D globe');
  await modeButton(page, /Flag Frenzy/).click();
  await expect(page.getByRole('heading', { name: /3D isn’t available/ })).toHaveCount(0);
  await answerFirstAndContinue(page);
  await expect(page.getByRole('group', { name: 'Game status' })).toContainText('Round 2/10');
  await page.getByRole('button', { name: 'Quit game' }).click();
  await page.getByRole('button', { name: 'Explore the globe' }).click();
  await expect(page.getByRole('heading', { name: /3D isn’t available/ })).toBeVisible();
});
