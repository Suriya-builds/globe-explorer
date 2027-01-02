import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiCountries, details, features, jsonResponse } from './test/fixtures';
import { globeCalls, resetGlobeCalls } from './test/FakeGlobe';
import { clearDetailsCache } from './api/restCountries';
import * as webgl from './utils/webgl';

// jsdom has no WebGL: swap the real globe for a fake that renders buttons.
vi.mock('react-globe.gl', async () => import('./test/FakeGlobe.jsx'));

const { default: App } = await import('./App');

/** Fake network: answers by URL. Pass overrides to simulate failures. */
function mockNetwork({ shapes = 'ok', countries = 'ok' } = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const u = String(url);
    if (u.endsWith('countries.geojson')) {
      if (shapes === 'fail') return jsonResponse({}, 500);
      return jsonResponse({ type: 'FeatureCollection', features });
    }
    if (u.includes('/all?')) {
      if (countries === 'fail') throw new TypeError('Failed to fetch');
      return jsonResponse(apiCountries);
    }
    const code = u.match(/alpha\/([A-Z]{3})/)?.[1];
    return details[code] ? jsonResponse(details[code]) : jsonResponse({}, 404);
  });
}

beforeEach(() => {
  resetGlobeCalls();
  clearDetailsCache();
  vi.spyOn(webgl, 'isWebGLAvailable').mockReturnValue(true);
});

describe('App', () => {
  it('loads data and draws every country on the globe', async () => {
    mockNetwork();
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent(/Loading the globe/);
    expect(await screen.findByTestId('polygon-India')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /India|France|Kosovo|Somaliland|Pakistan/ })).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Globe Explorer home' })).toBeInTheDocument();
    // starts on the game menu
    expect(screen.getByRole('heading', { name: /Where in the world/ })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Game modes' })).getAllByRole('button')).toHaveLength(7);
    // fills the window
    expect(screen.getByTestId('globe')).toHaveAttribute('data-width', String(window.innerWidth));
    // auto-rotation on, initial camera set
    await waitFor(() => expect(globeCalls.controls.autoRotate).toBe(true));
    expect(globeCalls.pointOfView).toHaveBeenCalledWith({ lat: 20, lng: 78, altitude: 2.4 }, 0);
  });

  it('clicking a country opens its details and flies the camera there', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await user.click(await screen.findByTestId('polygon-France'));
    const panel = screen.getByRole('complementary');
    expect(within(panel).getByRole('heading', { name: 'France' })).toBeInTheDocument();
    expect(within(panel).getByText('Paris')).toBeInTheDocument();
    expect(globeCalls.pointOfView).toHaveBeenLastCalledWith({ lat: 46, lng: 2, altitude: 1.7 }, 1500);
    // selected country is highlighted, raised and marked with a ring; rotation pauses
    expect(screen.getByTestId('polygon-France')).toHaveAttribute('data-color', 'rgba(255, 111, 181, 0.5)');
    expect(screen.getByTestId('polygon-France')).toHaveAttribute('data-altitude', '0.04');
    expect(screen.getByTestId('rings')).toHaveTextContent('{"lat":46,"lng":2}');
    expect(globeCalls.controls.autoRotate).toBe(false);
    // close
    await user.click(within(panel).getByRole('button', { name: /close/i }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('hovering highlights a country and shows a safe label', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    const india = await screen.findByTestId('polygon-India');
    await user.hover(india);
    expect(india).toHaveAttribute('data-color', 'rgba(255, 200, 61, 0.35)');
    expect(india).toHaveAttribute('data-altitude', '0.02');
    const label = globeCalls.lastProps.polygonLabel(features[0]);
    expect(label).toContain('India');
    expect(label).toContain('Population 1.4B');
    await user.unhover(india);
    expect(india).not.toHaveAttribute('data-color', 'rgba(255, 200, 61, 0.35)');
  });

  it('searching for a country selects it, including tiny ones with no shape', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await user.type(screen.getByRole('combobox'), 'singa');
    await user.click(screen.getByRole('option', { name: /Singapore/ }));
    expect(screen.getByRole('heading', { name: 'Singapore' })).toBeInTheDocument();
    expect(globeCalls.pointOfView).toHaveBeenLastCalledWith({ lat: 1.37, lng: 103.8, altitude: 1.7 }, 1500);
    expect(await screen.findByText('Singapore dollar ($)')).toBeInTheDocument();
  });

  it('neighbour buttons move to the next country', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await user.click(await screen.findByTestId('polygon-India'));
    const panel = screen.getByRole('complementary');
    await user.click(await within(panel).findByRole('button', { name: 'Pakistan' }));
    expect(screen.getByRole('heading', { name: 'Pakistan' })).toBeInTheDocument();
    expect(await screen.findByText('Pakistani rupee (₨)')).toBeInTheDocument();
  });

  it('switching colour mode recolours the globe', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    const india = await screen.findByTestId('polygon-India');
    const before = india.getAttribute('data-color');
    await user.click(screen.getByRole('button', { name: 'Explore the globe' }));
    await user.click(screen.getByRole('radio', { name: 'Population' }));
    expect(india.getAttribute('data-color')).not.toBe(before);
  });

  it('turning off auto-rotate stops the spin', async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<App />);
    await screen.findByTestId('polygon-India');
    await waitFor(() => expect(globeCalls.controls.autoRotate).toBe(true));
    await user.click(screen.getByRole('button', { name: 'Explore the globe' }));
    await user.click(screen.getByRole('checkbox', { name: 'Auto-rotate' }));
    expect(globeCalls.controls.autoRotate).toBe(false);
  });

  it('keeps the globe working when REST Countries is down, and Retry recovers', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockNetwork({ countries: 'fail' });
    render(<App />);
    expect(await screen.findByText(/Country details couldn’t load/)).toBeInTheDocument();
    expect(screen.getByTestId('polygon-India')).toBeInTheDocument();
    // a country still opens, with a notice
    await user.click(screen.getByTestId('polygon-India'));
    expect(screen.getByRole('heading', { name: 'India' })).toBeInTheDocument();
    // search falls back to shape names
    await user.type(screen.getByRole('combobox'), 'pak');
    expect(screen.getByRole('option', { name: /Pakistan/ })).toBeInTheDocument();
    await user.keyboard('{Escape}'); // closes the suggestions, not the panel
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'India' })).toBeInTheDocument();
    // recover
    fetchSpy.mockRestore();
    mockNetwork();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText(/Country details couldn’t load/)).not.toBeInTheDocument());
    expect(await screen.findByText('New Delhi')).toBeInTheDocument();
  });

  it('shows an error card when the map shapes fail, and Retry recovers', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockNetwork({ shapes: 'fail' });
    render(<App />);
    expect(await screen.findByRole('heading', { name: /map couldn’t load/ })).toBeInTheDocument();
    fetchSpy.mockRestore();
    mockNetwork();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('polygon-India')).toBeInTheDocument();
  });

  it('falls back gracefully without WebGL, and search still works', async () => {
    const user = userEvent.setup();
    webgl.isWebGLAvailable.mockReturnValue(false);
    mockNetwork();
    render(<App />);
    // the menu marks the map games instead of covering its cards with the big "no 3D" box
    expect(screen.queryByRole('heading', { name: /3D isn’t available/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId('globe')).not.toBeInTheDocument();
    // the map games are switched off; the quiz games still work
    const modes = within(screen.getByRole('list', { name: 'Game modes' }));
    await waitFor(() => expect(modes.getByRole('button', { name: /Flag Frenzy/ })).toBeEnabled());
    expect(modes.getByRole('button', { name: /Pinpoint/ })).toBeDisabled();
    // during a quiz game the "no 3D" card steps aside so it can't cover the question
    await user.click(modes.getByRole('button', { name: /Flag Frenzy/ }));
    expect(screen.getByRole('region', { name: 'Question' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /3D isn’t available/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quit game' }));
    await user.click(screen.getByRole('button', { name: 'Explore the globe' }));
    expect(screen.getByRole('heading', { name: /3D isn’t available/ })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Auto-rotate' })).toBeDisabled();
    const input = screen.getByRole('combobox');
    await waitFor(() => expect(input).toBeEnabled());
    await user.type(input, 'india{Enter}');
    expect(screen.getByRole('heading', { name: 'India' })).toBeInTheDocument();
  });

  it('respects reduced motion: no spin, instant camera moves', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    mockNetwork();
    render(<App />);
    await user.click(await screen.findByTestId('polygon-India'));
    expect(globeCalls.controls.autoRotate).toBe(false);
    expect(globeCalls.pointOfView).toHaveBeenLastCalledWith({ lat: 20, lng: 77, altitude: 1.7 }, 0);
    expect(screen.getByRole('checkbox', { name: 'Auto-rotate' })).toBeDisabled();
    vi.unstubAllGlobals();
  });
});
