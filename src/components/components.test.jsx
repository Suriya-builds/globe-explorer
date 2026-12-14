import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SearchBar from './SearchBar';
import CountryPanel from './CountryPanel';
import Controls from './Controls';
import ErrorBoundary from './ErrorBoundary';
import { Banner, ErrorCard, Loader } from './StatusMessage';
import { buildCountryIndex } from '../utils/countryIndex';
import { apiCountries, details, features } from '../test/fixtures';
import * as api from '../api/restCountries';

const index = buildCountryIndex(features, apiCountries);
const entries = [...index.values()];

describe('SearchBar', () => {
  it('shows matches as you type and selects with a click', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SearchBar entries={entries} onSelect={onSelect} />);
    const input = screen.getByRole('combobox', { name: /search for a country/i });
    await user.type(input, 'ind');
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveTextContent('India');
    expect(options[0]).toHaveTextContent('New Delhi');
    await user.click(options[0]);
    expect(onSelect).toHaveBeenCalledWith('IND');
    expect(input).toHaveValue('');
  });

  it('supports the keyboard (arrows, Enter, Escape)', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SearchBar entries={entries} onSelect={onSelect} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'a'); // many results
    const first = screen.getAllByRole('option')[0];
    expect(first).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}');
    const second = screen.getAllByRole('option')[1];
    expect(second).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-activedescendant', second.id);
    await user.keyboard('{ArrowUp}{ArrowUp}'); // wraps to the last one
    const all = screen.getAllByRole('option');
    expect(all[all.length - 1]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await user.keyboard('{ArrowDown}'); // reopens
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, 'tokyo{Enter}');
    expect(onSelect).not.toHaveBeenCalled(); // nothing to choose
    await user.clear(input);
    await user.type(input, 'singapore{Enter}');
    expect(onSelect).toHaveBeenCalledWith('SGP');
  });

  it('says when nothing matches', async () => {
    const user = userEvent.setup();
    render(<SearchBar entries={entries} onSelect={vi.fn()} />);
    await user.type(screen.getByRole('combobox'), 'zzz');
    expect(screen.getByText(/No countries match/)).toBeInTheDocument();
  });

  it('focuses when "/" is pressed outside the box', async () => {
    const user = userEvent.setup();
    render(<SearchBar entries={entries} onSelect={vi.fn()} />);
    await user.keyboard('/');
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('can be disabled', () => {
    render(<SearchBar entries={[]} onSelect={vi.fn()} disabled />);
    expect(screen.getByRole('combobox')).toBeDisabled();
  });
});

describe('CountryPanel', () => {
  beforeEach(() => api.clearDetailsCache());

  const renderPanel = (code, props = {}) =>
    render(
      <CountryPanel
        entry={index.get(code)}
        index={index}
        countriesStatus="ready"
        onClose={vi.fn()}
        onSelect={vi.fn()}
        onRetryCountries={vi.fn()}
        {...props}
      />,
    );

  it('shows the summary, then the fetched details', async () => {
    vi.spyOn(api, 'fetchCountryDetails').mockResolvedValue(details.IND);
    renderPanel('IND');
    expect(screen.getByRole('heading', { name: 'India' })).toBeInTheDocument();
    expect(screen.getByText('Republic of India')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Flag of in' })).toHaveAttribute('src', 'https://flagcdn.com/in.svg');
    expect(screen.getByText('New Delhi')).toBeInTheDocument();
    expect(screen.getByText('1,417,492,000')).toBeInTheDocument();
    expect(screen.getByText('3,287,263 km²')).toBeInTheDocument();
    expect(screen.getByText('English, Hindi, Tamil')).toBeInTheDocument();
    expect(screen.getByText('Southern Asia')).toBeInTheDocument();
    expect(screen.getAllByText('Loading…')).toHaveLength(2);
    expect(await screen.findByText('Indian rupee (₹)')).toBeInTheDocument();
    expect(screen.getByText('UTC+05:30')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /google maps/i });
    expect(link).toHaveAttribute('href', details.IND.maps.googleMaps);
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('lets you jump to a neighbour', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'fetchCountryDetails').mockResolvedValue(details.IND);
    const onSelect = vi.fn();
    renderPanel('IND', { onSelect });
    // PAK has a name in the index; BGD doesn't, so its code is shown
    await user.click(await screen.findByRole('button', { name: 'Pakistan' }));
    expect(onSelect).toHaveBeenCalledWith('PAK');
    expect(screen.getByRole('button', { name: 'BGD' })).toBeInTheDocument();
  });

  it('says when there are no land borders and hides an empty map link', async () => {
    vi.spyOn(api, 'fetchCountryDetails').mockResolvedValue(details.SGP);
    renderPanel('SGP');
    expect(await screen.findByText('No land borders.')).toBeInTheDocument();
    expect(screen.getByText('Time zones')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /google maps/i })).not.toBeInTheDocument();
  });

  it('hides the time zones row when the data has none (offline demo data)', async () => {
    const { timezones: _t, ...noZones } = details.IND;
    vi.spyOn(api, 'fetchCountryDetails').mockResolvedValue(noZones);
    renderPanel('IND');
    expect(await screen.findByText('Indian rupee (₹)')).toBeInTheDocument();
    expect(screen.queryByText('Time zones')).not.toBeInTheDocument();
  });

  it('shows an error with a working retry when details fail', async () => {
    const user = userEvent.setup();
    const spy = vi
      .spyOn(api, 'fetchCountryDetails')
      .mockRejectedValueOnce(new api.ApiError('REST Countries returned an error (503).', 503))
      .mockResolvedValueOnce(details.IND);
    renderPanel('IND');
    expect(await screen.findByRole('alert')).toHaveTextContent('503');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Indian rupee (₹)')).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('closes with the button and with Escape', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'fetchCountryDetails').mockResolvedValue(details.IND);
    const onClose = vi.fn();
    renderPanel('IND', { onClose });
    const close = screen.getByRole('button', { name: /close/i });
    expect(close).toHaveFocus();
    await user.click(close);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    await screen.findByText('Indian rupee (₹)');
  });

  it('handles territories with no REST Countries entry', () => {
    const spy = vi.spyOn(api, 'fetchCountryDetails');
    renderPanel('SOL');
    expect(screen.getByRole('heading', { name: 'Somaliland' })).toBeInTheDocument();
    expect(screen.getByText(/has no details for this territory/)).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('offers a retry when the country list failed, and shows loading', async () => {
    const user = userEvent.setup();
    const shapesOnly = buildCountryIndex(features, []);
    const onRetryCountries = vi.fn();
    const { rerender } = render(
      <CountryPanel entry={shapesOnly.get('IND')} index={shapesOnly} countriesStatus="error"
        onClose={vi.fn()} onSelect={vi.fn()} onRetryCountries={onRetryCountries} />,
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetryCountries).toHaveBeenCalled();
    rerender(
      <CountryPanel entry={shapesOnly.get('IND')} index={shapesOnly} countriesStatus="loading"
        onClose={vi.fn()} onSelect={vi.fn()} onRetryCountries={onRetryCountries} />,
    );
    expect(screen.getByText('Loading country details…')).toBeInTheDocument();
  });

  it('renders nothing without an entry', () => {
    const { container } = render(<CountryPanel entry={null} index={index} onClose={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Controls', () => {
  it('switches colour mode, updates the legend, and toggles rotation', async () => {
    const user = userEvent.setup();
    const onColorModeChange = vi.fn();
    const onAutoRotateChange = vi.fn();
    const { rerender } = render(
      <Controls colorMode="region" onColorModeChange={onColorModeChange} autoRotate onAutoRotateChange={onAutoRotateChange} />,
    );
    expect(screen.getByRole('radio', { name: 'Region' })).toHaveAttribute('aria-checked', 'true');
    expect(within(screen.getByRole('list', { name: /legend/i })).getByText('Europe')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Population' }));
    expect(onColorModeChange).toHaveBeenCalledWith('population');
    rerender(<Controls colorMode="population" onColorModeChange={onColorModeChange} autoRotate onAutoRotateChange={onAutoRotateChange} />);
    expect(screen.getByText('1B+')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Auto-rotate' }));
    expect(onAutoRotateChange).toHaveBeenCalledWith(false);
  });

  it('can disable the rotate toggle', () => {
    render(<Controls colorMode="region" onColorModeChange={vi.fn()} autoRotate onAutoRotateChange={vi.fn()} rotateDisabled />);
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });
});

describe('status messages', () => {
  it('renders loader, error card with retry, and banner', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    render(
      <>
        <Loader label="Loading the globe…" />
        <ErrorCard title="Oops" message="It broke" onRetry={retry} />
        <Banner onRetry={retry}>Heads up</Banner>
      </>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading the globe…');
    expect(screen.getByRole('heading', { name: 'Oops' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(2);
  });

  it('ErrorBoundary shows the fallback when a child crashes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Boom = () => {
      throw new Error('WebGL exploded');
    };
    render(
      <ErrorBoundary fallback={<p>Fallback shown</p>}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Fallback shown')).toBeInTheDocument();
  });

  it('ignores a stale details answer after the selection changes', async () => {
    let resolveIND;
    vi.spyOn(api, 'fetchCountryDetails').mockImplementation((code) =>
      code === 'IND' ? new Promise((r) => (resolveIND = r)) : Promise.resolve(details.PAK),
    );
    const props = { index, countriesStatus: 'ready', onClose: vi.fn(), onSelect: vi.fn(), onRetryCountries: vi.fn() };
    const { rerender } = render(<CountryPanel entry={index.get('IND')} {...props} />);
    rerender(<CountryPanel entry={index.get('PAK')} {...props} />);
    expect(await screen.findByText('Pakistani rupee (₨)')).toBeInTheDocument();
    await act(async () => resolveIND(details.IND));
    await waitFor(() => expect(screen.queryByText('Indian rupee (₹)')).not.toBeInTheDocument());
  });
});
