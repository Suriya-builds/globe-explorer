import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiCountries, articles, details, features, jsonResponse } from './test/fixtures';
import { globeCalls, resetGlobeCalls } from './test/FakeGlobe';
import { clearDetailsCache } from './api/restCountries';
import { clearArticleCache } from './api/encyclopedia';
import * as webgl from './utils/webgl';
import { seededRng } from './utils/quiz';

vi.mock('react-globe.gl', async () => import('./test/FakeGlobe.jsx'));
const { default: App } = await import('./App');

function mockNetwork() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const u = String(url);
    if (u.endsWith('countries.geojson')) return jsonResponse({ type: 'FeatureCollection', features });
    if (u.includes('/all?')) return jsonResponse(apiCountries);
    const article = u.match(/encyclopedia\/([A-Z]{3})\.json$/)?.[1];
    if (article) return articles[article] ? jsonResponse(articles[article]) : jsonResponse({}, 404);
    const code = u.match(/alpha\/([A-Z]{3})/)?.[1];
    return details[code] ? jsonResponse(details[code]) : jsonResponse({}, 404);
  });
}

beforeEach(() => {
  resetGlobeCalls();
  clearDetailsCache();
  clearArticleCache();
  localStorage.clear();
  vi.spyOn(webgl, 'isWebGLAvailable').mockReturnValue(true);
});

describe('globe looks', () => {
  it('uses the satellite Earth with relief over a see-through background, borders only by default', async () => {
    mockNetwork();
    render(<App />);
    const india = await screen.findByTestId('polygon-India');
    const props = globeCalls.lastProps;
    expect(props.globeMaterial.map.name).toMatch(/textures\/earth-day\.jpg$/);
    expect(props.globeMaterial.bumpMap.name).toMatch(/textures\/earth-bump\.jpg$/);
    expect(props.globeMaterial.specularMap.name).toMatch(/textures\/earth-water\.jpg$/);
    expect(props.backgroundImageUrl).toBeUndefined();
    expect(props.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(props.showGraticules).toBe(false);
    expect(india).toHaveAttribute('data-color', 'rgba(0, 0, 0, 0)');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Explore the globe' }));
    expect(screen.getByRole('radio', { name: 'Satellite' })).toHaveAttribute('aria-checked', 'true');
  });

  it('switching to Region colours the countries and shows the legend', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    const india = await screen.findByTestId('polygon-India');
    await user.click(screen.getByRole('button', { name: 'Explore the globe' }));
    await user.click(screen.getByRole('radio', { name: 'Region' }));
    expect(india).toHaveAttribute('data-color', 'rgba(34, 197, 94, 0.6)');
    expect(screen.getByRole('list', { name: 'Region legend' })).toBeInTheDocument();
  });
});


/** Opens the app with a fixed shuffle so games are the same every run. */
async function openApp(options = {}) {
  const user = userEvent.setup();
  mockNetwork();
  render(<App gameOptions={{ rng: seededRng(7), ...options }} />);
  await screen.findByTestId('polygon-India');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled());
  return user;
}
const modeButton = (name) => within(screen.getByRole('list', { name: 'Game modes' })).getByRole('button', { name });
const targetOf = () => screen.getByRole('region', { name: 'Question' }).querySelector('.qcard__target').textContent;

describe('country details', () => {
  it('shows key numbers, then tabs with facts, history and every section, all in the app', async () => {
    const user = await openApp();
    await user.click(screen.getByTestId('polygon-India'));
    const panel = screen.getByRole('complementary');
    expect(within(panel).getByRole('heading', { name: 'India' })).toBeInTheDocument();
    expect(within(panel).getByText('Republic of India')).toBeInTheDocument();
    const tabs = within(panel).getByRole('tablist', { name: 'About India' });
    await waitFor(() =>
      expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Overview', 'Did you know?', 'History', 'Geography', 'Economy']),
    );
    // overview has the extra infobox rows
    expect(within(panel).getByText('Federal parliamentary republic')).toBeInTheDocument();
    expect(await within(panel).findByText('Indian rupee (₹)')).toBeInTheDocument();
    // facts: from the article and worked out from the data
    await user.click(within(tabs).getByRole('tab', { name: 'Did you know?' }));
    expect(within(panel).getByText('Kanchenjunga 8,586 m')).toBeInTheDocument();
    expect(within(panel).getByRole('tab', { name: 'Did you know?' })).toHaveAttribute('aria-selected', 'true');
    await user.click(within(tabs).getByRole('tab', { name: 'History' }));
    expect(within(panel).getByText('The Indus Valley civilization flourished here.')).toBeInTheDocument();
    await user.click(within(tabs).getByRole('tab', { name: 'Geography' }));
    expect(within(panel).getByText('Temperate in north')).toBeInTheDocument();
    // no links out to Wikipedia
    expect(within(panel).queryByRole('link', { name: /wikipedia/i })).not.toBeInTheDocument();
    expect(document.body.innerHTML).not.toMatch(/wikipedia/i);
  });

  it('a new country opens on its overview, and neighbours move between countries', async () => {
    const user = await openApp();
    await user.click(screen.getByTestId('polygon-India'));
    const panel = screen.getByRole('complementary');
    await user.click(await within(panel).findByRole('tab', { name: 'History' }));
    await user.click(within(panel).getByRole('tab', { name: 'Overview' }));
    await user.click(await within(panel).findByRole('button', { name: 'Pakistan' }));
    expect(screen.getByRole('heading', { name: 'Pakistan' })).toBeInTheDocument();
    expect(await screen.findByText('Pakistani rupee (₨)')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});

describe('game', () => {
  it('the menu lists seven games plus today’s trip, and Play starts Pinpoint', async () => {
    const user = await openApp();
    const modes = within(screen.getByRole('list', { name: 'Game modes' })).getAllByRole('button');
    expect(modes.map((b) => b.querySelector('.mode__name').textContent)).toEqual([
      'Pinpoint', 'Shape Shifter', 'Flag Frenzy', 'Higher or Lower', 'Capital Rush', 'Mystery Country', 'Map Blitz',
    ]);
    expect(screen.getByRole('button', { name: 'Start today’s trip' })).toBeEnabled();
    expect(screen.getByText('Level 1 · Day tripper')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    const hud = screen.getByRole('group', { name: 'Game status' });
    expect(hud).toHaveTextContent(/Pinpoint/);
    expect(hud).toHaveTextContent(/Round 1\//);
    expect(within(hud).getByLabelText('30 seconds left')).toBeInTheDocument();
    expect(screen.getByText('Tap it on the globe')).toBeInTheDocument();
    // the menu and top bar hide during a game
    expect(screen.queryByRole('list', { name: 'Game modes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('Pinpoint hides country names on hover, so the label cannot give the answer away', async () => {
    const user = await openApp();
    const india = features.find((f) => f.properties.ADMIN === 'India');
    expect(globeCalls.lastProps.polygonLabel(india)).toContain('India');
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(globeCalls.lastProps.polygonLabel(india)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Quit game' }));
    expect(globeCalls.lastProps.polygonLabel(india)).toContain('India');
  });

  it('the home page globe does not zoom, so scrolling moves the page; exploring can zoom', async () => {
    const user = await openApp();
    expect(globeCalls.controls.enableZoom).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Explore the globe' }));
    expect(globeCalls.controls.enableZoom).toBe(true);
  });

  it('Pinpoint: a right tap scores full points and turns the country green', async () => {
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    const target = targetOf();
    await user.click(screen.getByTestId(`polygon-${target}`));
    const result = screen.getByRole('status', { name: '' });
    expect(result).toHaveTextContent('Perfect!');
    expect(result).toHaveTextContent(/\+2,000/);
    expect(screen.getByTestId(`polygon-${target}`)).toHaveAttribute('data-color', 'rgba(47, 217, 155, 0.75)');
    expect(screen.getByRole('group', { name: 'Game status' })).toHaveTextContent('2,000');
    // tapping again does nothing until the next round
    await user.click(screen.getByTestId('polygon-Pakistan'));
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Perfect!');
    // the country sheet does not open during a game
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('Pinpoint: a wrong tap shows the distance, an arc and partial points', async () => {
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    const target = targetOf();
    const wrong = ['India', 'Pakistan', 'France', 'Kosovo'].find((n) => n !== target);
    await user.click(screen.getByTestId(`polygon-${wrong}`));
    const result = screen.getByRole('status', { name: '' });
    expect(result).toHaveTextContent(new RegExp(`You tapped ${wrong}, [\\d,]+ km from ${target}`));
    expect(screen.getByTestId(`polygon-${wrong}`)).toHaveAttribute('data-color', 'rgba(240, 56, 74, 0.75)');
    expect(screen.getByTestId(`polygon-${target}`)).toHaveAttribute('data-color', 'rgba(47, 217, 155, 0.75)');
    expect(JSON.parse(screen.getByTestId('arcs').textContent)).toHaveLength(1);
    // the camera flies to the right answer
    await waitFor(() => expect(globeCalls.pointOfView).toHaveBeenCalledWith(expect.objectContaining({ altitude: expect.any(Number) }), expect.any(Number)));
    // Enter moves on
    await user.keyboard('{Enter}');
    expect(screen.getByRole('group', { name: 'Game status' })).toHaveTextContent(/Round 2\//);
  });

  it('Mystery Country gives clues one at a time', async () => {
    const user = await openApp();
    await user.click(modeButton(/Mystery Country/));
    const clues = screen.getByRole('list', { name: 'Clues' });
    expect(within(clues).getAllByRole('listitem')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /Another clue/ }));
    expect(within(clues).getAllByRole('listitem')).toHaveLength(2);
    // clues never give the name away
    expect(clues.textContent).not.toMatch(/India|Pakistan|France|Kosovo/);
  });

  it('Flag Frenzy: answer with taps or number keys, then see the final score', async () => {
    const user = await openApp();
    await user.click(modeButton(/Flag Frenzy/));
    const total = Number(screen.getByText(/^Round 1\//).textContent.match(/\/(\d+)$/)[1]);
    for (let i = 0; i < total; i++) {
      let answers;
      if (i % 4 === 3) {
        // every fourth question goes the other way: a name and four flags, described only as "Flag 1" to "Flag 4"
        answers = screen.getByRole('list', { name: /^Which flag belongs to / });
        expect(within(answers).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Flag 1', 'Flag 2', 'Flag 3', 'Flag 4']);
        expect(screen.queryByRole('img', { name: 'The mystery flag' })).not.toBeInTheDocument();
      } else {
        answers = screen.getByRole('list', { name: 'Which country has this flag?' });
        // the flag's description never names the country
        expect(screen.getByRole('img', { name: 'The mystery flag' })).toBeInTheDocument();
      }
      if (i % 2) await user.keyboard('1');
      else await user.click(within(answers).getAllByRole('button')[0]);
      expect(screen.getByRole('status', { name: '' })).toHaveTextContent(/Perfect!|Correct!|Not quite/);
      await user.click(screen.getByRole('button', { name: i === total - 1 ? 'See results' : 'Next round' }));
    }
    const summary = screen.getByRole('region', { name: /\/ 10,000/ });
    expect(summary).toHaveTextContent(/\/ 10,000/);
    expect(within(within(summary).getByRole('list', { name: 'Rounds' })).getAllByRole('listitem')).toHaveLength(total);
    const best = JSON.parse(localStorage.getItem('globe-explorer:best'));
    expect(typeof best.flags).toBe('number');
    // finishing a game earns XP and the first stamp
    expect(summary).toHaveTextContent(/\+\d+ XP/);
    expect(within(within(summary).getByRole('list', { name: 'New stamps' })).getByText('First trip')).toBeInTheDocument();
    const profile = JSON.parse(localStorage.getItem('globe-explorer:profile'));
    expect(profile.xp).toBeGreaterThan(0);
    expect(profile.stamps['first-trip']).toBeTruthy();
    // ...and coins for the shop
    expect(summary).toHaveTextContent(/\+\d+ coins/);
    expect(profile.coins).toBeGreaterThan(0);
    await user.click(within(summary).getByRole('button', { name: 'Play again' }));
    expect(screen.getByRole('group', { name: 'Game status' })).toHaveTextContent(/Round 1\//);
  });

  it('runs out of time and scores nothing for that round', async () => {
    let t = 1_000_000;
    const user = await openApp({ now: () => t });
    await user.click(modeButton(/Capital Rush/));
    t += 60_000;
    expect(await screen.findByText('Time’s up!')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('+0');
  });

  it('“About” opens the country sheet, and Quit goes back to the menu', async () => {
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    const target = targetOf();
    await user.click(screen.getByTestId(`polygon-${target}`));
    await user.click(screen.getByRole('button', { name: `About ${target}` }));
    expect(within(screen.getByRole('complementary')).getByRole('heading', { name: target })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    await user.click(screen.getByRole('button', { name: 'Play' }));
    await user.click(screen.getByRole('button', { name: 'Quit game' }));
    expect(screen.getByRole('list', { name: 'Game modes' })).toBeInTheDocument();
  });

  it('Higher or Lower shows one number and hides the other', async () => {
    const user = await openApp();
    await user.click(modeButton(/Higher or Lower/));
    const q = screen.getByRole('region', { name: 'Question' });
    expect(q).toHaveTextContent('?');
    const buttons = within(within(q).getByRole('list')).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(expect.arrayContaining([expect.stringMatching(/has more people|is bigger/), expect.stringMatching(/has fewer people|is smaller/)]));
    // The question names the country on the right (the one with the hidden number) in the question and both buttons.
    const mysteryName = q.querySelector('.versus__card--mystery .versus__name').textContent;
    expect(q.querySelector('.versus__prompt').textContent.startsWith(`Does ${mysteryName} `) || q.querySelector('.versus__prompt').textContent.startsWith(`Is ${mysteryName} `)).toBe(true);
    for (const b of buttons) expect(b.textContent).toContain(mysteryName);
    await user.click(buttons[0]);
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent(/Correct!|Perfect!|Not quite/);
  });

  it('Map Blitz goes straight to the next country with no pause', async () => {
    let t = 2_000_000;
    const user = await openApp({ now: () => t });
    await user.click(modeButton(/Map Blitz/));
    const hud = screen.getByRole('group', { name: 'Game status' });
    expect(hud).toHaveTextContent('Found 0');
    const first = targetOf();
    await user.click(screen.getByTestId(`polygon-${first}`));
    expect(screen.queryByRole('status', { name: '' })).not.toBeInTheDocument();
    expect(hud).toHaveTextContent('Found 1');
    expect(screen.getByText(`Got ${first}!`)).toBeInTheDocument();
    t += 61_000;
    expect(await screen.findByRole('region', { name: /\/ 10,000/ })).toBeInTheDocument();
  });

  it('the sound button remembers the choice', async () => {
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: 'Turn sound off' }));
    expect(localStorage.getItem('globe-explorer:muted')).toBe('1');
    expect(screen.getByRole('button', { name: 'Turn sound on' })).toBeInTheDocument();
  });

  it('the shop spends coins on skins that change the globe, the pins, the cards and the sky', async () => {
    localStorage.setItem('globe-explorer:profile', JSON.stringify({ xp: 0, coins: 400 }));
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: /^Shop/ }));
    const shop = screen.getByRole('region', { name: 'Skin shop' });
    expect(shop).toHaveTextContent('400 coins');
    const globes = within(shop).getByRole('list', { name: 'Globe styles' });
    // the free skin is on; a skin that costs more than the balance can be tried but not bought yet
    expect(within(globes).getAllByText('✓ In use')).toHaveLength(1);
    expect(within(shop).getByLabelText('Neon grid: 500 coins, 100 more needed')).toBeInTheDocument();
    expect(within(shop).queryByRole('button', { name: /Buy Neon grid/ })).not.toBeInTheDocument();

    await user.click(within(shop).getByRole('button', { name: 'Buy Old atlas for 200 coins' }));
    expect(shop).toHaveTextContent('200 coins');
    expect(within(shop).getByRole('status')).toHaveTextContent('Old atlas is on! You’ll see it on the globe on the menu and in every game.');
    // Old atlas is a drawn parchment map (test pages can't draw it, so only its glow is checked here)
    expect(globeCalls.lastProps.atmosphereColor).toBe('#ffd58a');

    await user.click(within(shop).getByRole('button', { name: 'Buy Tropical for 150 coins' }));
    expect(document.querySelector('.app')).toHaveAttribute('data-card', 'card-tropical');
    expect(shop).toHaveTextContent('50 coins');

    // owned skins can be switched back and forth for free
    await user.click(within(shop).getByRole('button', { name: 'Use Blue Marble' }));
    expect(globeCalls.lastProps.globeMaterial.color.getHexString()).toBe('ffffff');
    expect(within(shop).getByRole('button', { name: 'Use Old atlas' })).toBeEnabled();

    const saved = JSON.parse(localStorage.getItem('globe-explorer:profile'));
    expect(saved.coins).toBe(50);
    expect(saved.owned['globe-vintage']).toBe(true);
    expect(saved.equipped).toEqual({ globe: 'globe-classic', pin: 'pin-sun', card: 'card-tropical', sky: 'sky-night' });

    await user.click(within(shop).getByRole('button', { name: 'Back to games' }));
    expect(screen.getByRole('list', { name: 'Game modes' })).toBeInTheDocument();
  });

  it('Try shows a skin on the real globe and sky before buying, and it goes back after leaving the shop', async () => {
    localStorage.setItem('globe-explorer:profile', JSON.stringify({ xp: 0, coins: 50 }));
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: /^Shop/ }));
    const shop = screen.getByRole('region', { name: 'Skin shop' });
    await user.click(within(shop).getByRole('button', { name: 'Try City lights' }));
    expect(within(shop).getByRole('status')).toHaveTextContent('Trying on City lights');
    expect(globeCalls.lastProps.globeMaterial.map.name).toMatch(/earth-night\.jpg$/);
    expect(globeCalls.lastProps.globeMaterial.emissiveMap).toBe(globeCalls.lastProps.globeMaterial.map);
    // a sky try-on replaces the globe try-on and repaints the page
    await user.click(within(shop).getByRole('button', { name: 'Try Northern lights' }));
    expect(document.querySelector('.app')).toHaveAttribute('data-sky', 'sky-aurora');
    expect(globeCalls.lastProps.globeMaterial.map.name).toMatch(/earth-day\.jpg$/);
    await user.click(within(shop).getByRole('button', { name: 'Back to games' }));
    expect(document.querySelector('.app')).toHaveAttribute('data-sky', 'sky-night');
    // nothing was bought
    expect(JSON.parse(localStorage.getItem('globe-explorer:profile')).coins).toBe(50);
  });

  it('the globe glides after a drag and zooms gently', async () => {
    await openApp();
    expect(globeCalls.controls).toMatchObject({ enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.55, zoomSpeed: 0.6 });
  });

  it('the passport lists stamps still to earn', async () => {
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: 'My passport' }));
    const passport = screen.getByRole('region', { name: 'My passport' });
    expect(within(passport).getByRole('list', { name: 'Stamps' })).toHaveTextContent('Finish any game.');
    await user.click(within(passport).getByRole('button', { name: 'Back to games' }));
    expect(screen.getByRole('list', { name: 'Game modes' })).toBeInTheDocument();
  });
});

describe('World Tour', () => {
  it('opens from the menu, shows the route, and draws the journey on the globe', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await user.click(await screen.findByRole('button', { name: 'Start the tour' }));
    const tour = screen.getByRole('region', { name: 'World Tour' });
    const route = within(tour).getByRole('list', { name: 'Route' });
    expect(within(route).getAllByRole('listitem').filter((li) => li.classList.contains('ticket'))).toHaveLength(6);
    expect(within(tour).getByRole('button', { name: /^Europe: Now boarding/ })).toHaveAttribute('aria-expanded', 'true');
    expect(within(tour).getByRole('button', { name: 'Fly: Europe leg 1' })).toBeEnabled();
    expect(within(tour).queryByRole('button', { name: 'Fly: Europe leg 2' })).toBeNull();
    const props = globeCalls.lastProps;
    expect(props.labelsData.map((l) => l.name)).toEqual(['Europe', 'Africa', 'Asia', 'Oceania', 'South America', 'North America']);
    expect(props.arcsData).toHaveLength(5);
    // the camera moves to the continent, and a locked one can be looked at
    await user.click(within(tour).getByRole('button', { name: /^Asia: Later on the route/ }));
    expect(within(tour).getByText('Finish the continents before this one to fly here.')).toBeInTheDocument();
    expect(globeCalls.pointOfView).toHaveBeenLastCalledWith(expect.objectContaining({ lat: 32, lng: 92 }), expect.any(Number));
    await user.click(within(tour).getByRole('button', { name: 'Back to games' }));
    expect(screen.getByRole('list', { name: 'Game modes' })).toBeInTheDocument();
  });

  it('shows saved progress on the menu’s boarding pass', async () => {
    localStorage.setItem('globe-explorer:profile', JSON.stringify({ tour: { legs: { 'europe-1': { best: 9000 } }, done: {} } }));
    mockNetwork();
    render(<App />);
    expect(await screen.findByText('Next stop: Europe, leg 2 of 5.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open the tour' })).toBeInTheDocument();
  });

  it('tour globes show as prizes in the shop, not for sale', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await user.click(screen.getByRole('button', { name: /^Shop/ }));
    expect(screen.getByLabelText('Golden globe: earned on the World Tour')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Buy Golden globe/ })).toBeNull();
  });
});

describe('friend challenges', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));
  // A friend opening the link: a new page at that address, with their own empty save
  const cleanupAndOpen = (link) => {
    cleanup();
    vi.restoreAllMocks();
    vi.spyOn(webgl, 'isWebGLAvailable').mockReturnValue(true);
    localStorage.clear();
    window.history.replaceState(null, '', new URL(link).pathname + new URL(link).hash);
  };

  it('after a game, makes a link with the same questions, then a friend plays them and sees who won', async () => {
    const user = await openApp();
    await user.click(modeButton(/Flag Frenzy/));
    const asked = [];
    const total = Number(screen.getByText(/^Round 1\//).textContent.match(/\/(\d+)$/)[1]);
    for (let i = 0; i < total; i++) {
      asked.push(screen.getByRole('region', { name: 'Question' }).textContent);
      await user.keyboard('1');
      await user.click(screen.getByRole('button', { name: i === total - 1 ? 'See results' : 'Next round' }));
    }
    const summary = screen.getByRole('region', { name: /\/ 10,000/ });
    const myScore = Number(summary.querySelector('#summary-title').textContent.match(/^([\d,]+)/)[1].replace(/,/g, ''));
    await user.click(within(summary).getByRole('button', { name: /Challenge a friend/ }));
    await user.type(screen.getByRole('textbox', { name: 'Your name' }), 'Suri');
    await user.click(screen.getByRole('button', { name: 'Send the challenge' }));
    const link = screen.getByRole('textbox', { name: 'Challenge link' }).value;
    expect(link).toMatch(/#c=[A-Za-z0-9_-]+$/);
    expect(JSON.parse(localStorage.getItem('globe-explorer:profile')).stamps.challenger).toBeTruthy();
    cleanupAndOpen(link);

    // the friend opens the link
    const friend = userEvent.setup();
    mockNetwork();
    render(<App />);
    const card = await screen.findByRole('region', { name: /Suri challenges you!/ });
    expect(card).toHaveTextContent(`Flag Frenzy: ${myScore.toLocaleString('en-US')} to beat`);
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Accept the challenge' })).toBeEnabled());
    await friend.click(within(card).getByRole('button', { name: 'Accept the challenge' }));
    expect(window.location.hash).toBe('');
    for (let i = 0; i < total; i++) {
      expect(screen.getByRole('region', { name: 'Question' }).textContent).toBe(asked[i]);
      await friend.keyboard('1');
      await friend.click(screen.getByRole('button', { name: i === total - 1 ? 'See results' : 'Next round' }));
    }
    const result = screen.getByRole('status', { name: 'Challenge result' });
    expect(result).toHaveTextContent(/You beat Suri by|Suri wins by|A tie with Suri/);
    expect(within(result).getAllByRole('listitem')).toHaveLength(total);
    expect(screen.getByRole('button', { name: /Send it back to Suri/ })).toBeInTheDocument();
  });

  it('a broken or old link says so instead of starting a broken game', async () => {
    const code = btoa(JSON.stringify({ v: 1, m: 'flags', q: [['f', 'ZZZ', ['ZZZ', 'IND'], 0]], n: 'Suri', p: 5000 })).replace(/=+$/, '');
    window.history.replaceState(null, '', `/#c=${code}`);
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    const card = await screen.findByRole('region', { name: /Suri challenges you!/ });
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Accept the challenge' })).toBeEnabled());
    await user.click(within(card).getByRole('button', { name: 'Accept the challenge' }));
    expect(card).toHaveTextContent('doesn’t fit this version of the game');
    await user.click(within(card).getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('region', { name: /challenges you/ })).toBeNull();
    expect(window.location.hash).toBe('');
  });
});

describe('My atlas (country mastery)', () => {
  it('a game adds its countries to the atlas; the atlas lists them, colours the globe and opens a country sheet with its mastery', async () => {
    const user = await openApp();
    await user.click(modeButton(/Flag Frenzy/));
    const total = Number(screen.getByText(/^Round 1\//).textContent.match(/\/(\d+)$/)[1]);
    for (let i = 0; i < total; i++) {
      await user.keyboard('1');
      await user.click(screen.getByRole('button', { name: i === total - 1 ? 'See results' : 'Next round' }));
    }
    const stored = JSON.parse(localStorage.getItem('globe-explorer:mastery'));
    const asked = Object.keys(stored);
    expect(asked.length).toBeGreaterThan(0);
    expect(Object.values(stored).every((e) => e.seen >= 1)).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Main menu' }));

    await user.click(screen.getByRole('button', { name: 'My atlas' }));
    const atlas = screen.getByRole('region', { name: 'My atlas' });
    expect(atlas).toHaveTextContent(new RegExp(`${asked.length}\\s*of \\d+ found`));
    expect(globeCalls.lastProps.polygonCapColor).toBeTruthy();
    // the globe switches to mastery colours: countries never met are grey
    const india = await screen.findByTestId('polygon-India');
    if (!asked.includes('IND')) expect(india).toHaveAttribute('data-color', 'rgba(138, 143, 189, 0.75)');
    const row = within(atlas).getAllByRole('button', { name: /mastery \d+%/ })[0];
    const name = row.getAttribute('aria-label').split(':')[0];
    await user.click(row);
    const sheet = screen.getByRole('complementary', { name });
    expect(within(sheet).getByLabelText('Your mastery')).toHaveTextContent(/answers right/);
  });

  it('opening a country on the globe finds it for the atlas', async () => {
    const user = await openApp();
    await user.click(await screen.findByTestId('polygon-India'));
    const stored = JSON.parse(localStorage.getItem('globe-explorer:mastery'));
    expect(stored.IND).toMatchObject({ found: true, seen: 0 });
    expect(screen.getByLabelText('Your mastery')).toHaveTextContent('Not asked in a game yet');
  });
});
