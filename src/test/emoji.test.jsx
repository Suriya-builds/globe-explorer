import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SearchBar from '../components/SearchBar';
import CountryPanel from '../components/CountryPanel';
import { countryLabelHtml } from '../utils/html';
import * as api from '../api/restCountries';

// The offline demo build uses emoji flags instead of images.
const entry = {
  code: 'IND', name: 'India', officialName: 'Republic of India', capital: ['New Delhi'], region: 'Asia', subregion: '',
  population: 1, area: 1, languages: [], flag: { emoji: '🇮🇳', alt: 'Flag of India' }, hasDetails: true, center: null,
};

describe('emoji flags (demo build)', () => {
  it('shows the emoji in search results, the panel and the hover label', async () => {
    const user = userEvent.setup();
    render(<SearchBar entries={[entry]} onSelect={vi.fn()} />);
    await user.type(screen.getByRole('combobox'), 'ind');
    expect(screen.getByRole('option')).toHaveTextContent('🇮🇳');

    vi.spyOn(api, 'fetchCountryDetails').mockResolvedValue({ cca3: 'IND' });
    render(<CountryPanel entry={entry} index={new Map()} countriesStatus="ready" onClose={vi.fn()} onSelect={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Flag of India' })).toHaveTextContent('🇮🇳');
    await screen.findByText('No land borders.');

    expect(countryLabelHtml(entry)).toContain('🇮🇳');
    expect(countryLabelHtml({ name: 'X', flag: { emoji: '<b>' } })).toContain('&lt;b&gt;');
  });
});
