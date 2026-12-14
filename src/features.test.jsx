import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiCountries, articles, details, features, jsonResponse } from './test/fixtures';
import { globeCalls, resetGlobeCalls } from './test/FakeGlobe';
import { clearDetailsCache } from './api/restCountries';
import { clearArticleCache } from './api/encyclopedia';
import * as webgl from './utils/webgl';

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
  it('uses the satellite Earth, relief, starry sky and borders-only style by default', async () => {
    mockNetwork();
    render(<App />);
    const india = await screen.findByTestId('polygon-India');
    const props = globeCalls.lastProps;
    expect(props.globeImageUrl).toMatch(/textures\/earth-day\.jpg$/);
    expect(props.bumpImageUrl).toMatch(/textures\/earth-bump\.jpg$/);
    expect(props.backgroundImageUrl).toMatch(/textures\/night-sky\.jpg$/);
    expect(props.showGraticules).toBe(false);
    expect(india).toHaveAttribute('data-color', 'rgba(0, 0, 0, 0)');
    expect(screen.getByRole('radio', { name: 'Satellite' })).toHaveAttribute('aria-checked', 'true');
  });

  it('switching to Region colours the countries and shows the legend', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    const india = await screen.findByTestId('polygon-India');
    await user.click(screen.getByRole('radio', { name: 'Region' }));
    expect(india).toHaveAttribute('data-color', 'rgba(34, 197, 94, 0.6)');
    expect(screen.getByRole('list', { name: 'Region legend' })).toBeInTheDocument();
  });
});

describe('country article', () => {
  it('opens a Wikipedia-style page with infobox, contents, facts and sections', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await user.click(await screen.findByTestId('polygon-India'));
    await user.click(screen.getByRole('button', { name: /read the full article/i }));

    const page = screen.getByRole('dialog', { name: 'India' });
    // lead sentence from the summary data
    expect(within(page).getByText(/officially the Republic of India, is a country in Southern Asia with about 1\.4 billion people/)).toBeInTheDocument();
    // infobox
    const infobox = await within(page).findByRole('complementary', { name: 'India at a glance' });
    expect(within(infobox).getByRole('row', { name: /Government Federal parliamentary republic/ })).toBeInTheDocument();
    expect(await within(infobox).findByRole('row', { name: /Currency Indian rupee/ })).toBeInTheDocument();
    // contents and sections
    const toc = within(page).getByRole('navigation', { name: 'Contents' });
    expect(within(toc).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'History', 'Did you know?', 'Geography', 'Economy', 'Neighbours',
    ]);
    expect(within(page).getByText('The Indus Valley civilization flourished here.')).toBeInTheDocument();
    expect(within(page).getByText('Temperate in north')).toBeInTheDocument();
    // facts: one from the article, some worked out from the data
    expect(within(page).getByText('Kanchenjunga 8,586 m')).toBeInTheDocument();
    expect(within(page).getByText(/India has more people than any other country/)).toBeInTheDocument();
    // sources and Wikipedia link
    expect(within(page).getByRole('link', { name: /Read about India on Wikipedia/ })).toHaveAttribute(
      'href',
      'https://en.wikipedia.org/wiki/India',
    );
  });

  it('neighbour links open that country, and Back returns to the globe', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await user.click(await screen.findByTestId('polygon-India'));
    await user.click(screen.getByRole('button', { name: /read the full article/i }));
    const page = screen.getByRole('dialog', { name: 'India' });
    await user.click(await within(page).findByRole('button', { name: 'Pakistan' }));
    const pak = await screen.findByRole('dialog', { name: 'Pakistan' });
    // Pakistan has no article file: a friendly message, the rest still shows
    expect(await within(pak).findByText(/no encyclopedia article for this place yet/)).toBeInTheDocument();
    expect(within(pak).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    await user.click(within(pak).getByRole('button', { name: '← Back to globe' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pakistan' })).toBeInTheDocument();
  });

  it('Escape closes the article but keeps the country open', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await user.click(await screen.findByTestId('polygon-India'));
    await user.click(screen.getByRole('button', { name: /read the full article/i }));
    await screen.findByRole('dialog', { name: 'India' });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('complementary')).toHaveTextContent('India');
  });
});

describe('quiz', () => {
  it('runs a flags round: answer, feedback, next, final score', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await user.click(screen.getByRole('button', { name: 'Quiz' }));
    const quiz = screen.getByRole('region', { name: 'Quiz' });
    await user.click(within(quiz).getByRole('button', { name: /Flags/ }));
    expect(within(quiz).getByText('Question 1 of 6')).toBeInTheDocument();

    for (let i = 0; i < 6; i++) {
      const options = within(quiz).getByRole('list', { name: 'Which country has this flag?' });
      const flagName = within(quiz).getAllByRole('img')[0].getAttribute('alt'); // "Flag of in" etc. from fixtures
      expect(flagName).toMatch(/^Flag of/);
      await user.click(within(options).getAllByRole('button')[0]);
      expect(within(quiz).getByRole('status')).toHaveTextContent(/Correct!|Not quite/);
      // all options lock after answering
      expect(within(options).getAllByRole('button').every((b) => b.disabled)).toBe(true);
      await user.click(within(quiz).getByRole('button', { name: i === 5 ? 'See score' : 'Next question' }));
    }
    expect(within(quiz).getByText(/^\d\/6$/)).toBeInTheDocument();
    await user.click(within(quiz).getByRole('button', { name: 'Other quizzes' }));
    expect(within(quiz).getByText(/Pick a quiz/)).toBeInTheDocument();
  });

  it('"Find it" mode takes the answer from a tap on the globe and colours it', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await user.click(screen.getByRole('button', { name: 'Quiz' }));
    const quiz = screen.getByRole('region', { name: 'Quiz' });
    await user.click(within(quiz).getByRole('button', { name: /Find it/ }));
    const prompt = within(quiz).getByText(/^Find .+ on the globe$/).textContent;
    const target = prompt.replace(/^Find | on the globe$/g, '');
    await user.click(screen.getByTestId(`polygon-${target}`));
    expect(within(quiz).getByRole('status')).toHaveTextContent('Correct!');
    expect(screen.getByTestId(`polygon-${target}`)).toHaveAttribute('data-color', 'rgba(34, 197, 94, 0.75)');
    // the country panel does not open during a quiz
    expect(screen.queryByRole('button', { name: /read the full article/i })).not.toBeInTheDocument();
    // tapping again does nothing until the next question
    await user.click(screen.getByTestId('polygon-Pakistan'));
    expect(within(quiz).getByRole('status')).toHaveTextContent('Correct!');
  });

  it('a wrong tap is marked red and the right country green', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await user.click(screen.getByRole('button', { name: 'Quiz' }));
    const quiz = screen.getByRole('region', { name: 'Quiz' });
    await user.click(within(quiz).getByRole('button', { name: /Find it/ }));
    const target = within(quiz).getByText(/^Find .+ on the globe$/).textContent.replace(/^Find | on the globe$/g, '');
    const wrong = ['India', 'Pakistan', 'France', 'Kosovo'].find((n) => n !== target);
    await user.click(screen.getByTestId(`polygon-${wrong}`));
    expect(within(quiz).getByRole('status')).toHaveTextContent(`You tapped ${wrong}`);
    expect(screen.getByTestId(`polygon-${wrong}`)).toHaveAttribute('data-color', 'rgba(239, 68, 68, 0.75)');
    expect(screen.getByTestId(`polygon-${target}`)).toHaveAttribute('data-color', 'rgba(34, 197, 94, 0.75)');
    // and the camera flies to the right answer
    await waitFor(() => expect(globeCalls.pointOfView).toHaveBeenCalledWith(expect.objectContaining({ altitude: 1.7 }), expect.any(Number)));
  });

  it('remembers the best score and End quiz goes back to exploring', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await user.click(screen.getByRole('button', { name: 'Quiz' }));
    const quiz = screen.getByRole('region', { name: 'Quiz' });
    await user.click(within(quiz).getByRole('button', { name: /Bigger crowd/ }));
    let questions = 0;
    while (!within(quiz).queryByRole('button', { name: 'Play again' }) && questions < 12) {
      const answers = within(quiz).getByRole('list', { name: 'Which country has more people?' });
      await user.click(within(answers).getAllByRole('button')[0]);
      await user.click(within(quiz).getByRole('button', { name: /Next question|See score/ }));
      questions++;
    }
    const best = JSON.parse(localStorage.getItem('globe-explorer:quiz-best'));
    expect(typeof best.population).toBe('number');
    await user.click(screen.getByRole('button', { name: 'End quiz' }));
    expect(screen.queryByRole('region', { name: 'Quiz' })).not.toBeInTheDocument();
    await user.click(screen.getByTestId('polygon-India'));
    expect(screen.getByRole('complementary')).toHaveTextContent('India');
  });
});
