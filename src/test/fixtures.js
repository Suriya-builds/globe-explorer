/** Small, hand-made test data that looks like the real GeoJSON and API responses. */

const square = (lng, lat, size = 4) => [[
  [lng, lat], [lng + size, lat], [lng + size, lat + size], [lng, lat + size], [lng, lat],
]];

export const features = [
  { type: 'Feature', properties: { ADMIN: 'India', ISO_A3: 'IND', ADM0_A3: 'IND', CONTINENT: 'Asia' },
    geometry: { type: 'Polygon', coordinates: square(70, 10, 20) } },
  // France: Natural Earth uses "-99" for its ISO code
  { type: 'Feature', properties: { ADMIN: 'France', ISO_A3: '-99', ADM0_A3: 'FRA', CONTINENT: 'Europe' },
    geometry: { type: 'MultiPolygon', coordinates: [square(-52, 3, 2), square(-4, 42, 10)] } },
  { type: 'Feature', properties: { ADMIN: 'Kosovo', ISO_A3: '-99', ADM0_A3: 'KOS', CONTINENT: 'Europe' },
    geometry: { type: 'Polygon', coordinates: square(20, 42, 1) } },
  // No REST Countries entry for this one
  { type: 'Feature', properties: { ADMIN: 'Somaliland', ISO_A3: '-99', ADM0_A3: 'SOL', CONTINENT: 'Africa' },
    geometry: { type: 'Polygon', coordinates: square(43, 8, 3) } },
  { type: 'Feature', properties: { ADMIN: 'Pakistan', ISO_A3: 'PAK', ADM0_A3: 'PAK', CONTINENT: 'Asia' },
    geometry: { type: 'Polygon', coordinates: square(61, 24, 10) } },
];

const flag = (cc) => ({ png: `https://flagcdn.com/w320/${cc}.png`, svg: `https://flagcdn.com/${cc}.svg`, alt: `Flag of ${cc}` });

export const apiCountries = [
  { cca3: 'IND', name: { common: 'India', official: 'Republic of India' }, flags: flag('in'), capital: ['New Delhi'],
    population: 1417492000, region: 'Asia', subregion: 'Southern Asia',
    languages: { eng: 'English', hin: 'Hindi', tam: 'Tamil' }, latlng: [20, 77], area: 3287263 },
  { cca3: 'FRA', name: { common: 'France', official: 'French Republic' }, flags: flag('fr'), capital: ['Paris'],
    population: 66351959, region: 'Europe', subregion: 'Western Europe', languages: { fra: 'French' }, latlng: [46, 2], area: 551695 },
  { cca3: 'UNK', name: { common: 'Kosovo', official: 'Republic of Kosovo' }, flags: flag('xk'), capital: ['Pristina'],
    population: 1775378, region: 'Europe', subregion: 'Southeast Europe', languages: { sqi: 'Albanian', srp: 'Serbian' }, latlng: [42.67, 21.17], area: 10908 },
  { cca3: 'PAK', name: { common: 'Pakistan', official: 'Islamic Republic of Pakistan' }, flags: flag('pk'), capital: ['Islamabad'],
    population: 240485658, region: 'Asia', subregion: 'Southern Asia', languages: { eng: 'English', urd: 'Urdu' }, latlng: [30, 70], area: 881912 },
  // Too small for the 1:110m shapes: search-only, shown with a ring marker
  { cca3: 'SGP', name: { common: 'Singapore', official: 'Republic of Singapore' }, flags: flag('sg'), capital: ['Singapore'],
    population: 5917600, region: 'Asia', subregion: 'South-Eastern Asia', languages: { eng: 'English', msa: 'Malay', tam: 'Tamil', zho: 'Chinese' }, latlng: [1.37, 103.8], area: 710 },
  { cca3: 'CIV', name: { common: 'Ivory Coast', official: "Republic of Côte d'Ivoire" }, flags: flag('ci'), capital: ['Yamoussoukro'],
    population: 26378275, region: 'Africa', subregion: 'Western Africa', languages: { fra: 'French' }, latlng: [8, -5], area: 322463 },
];

export const details = {
  IND: { cca3: 'IND', currencies: { INR: { name: 'Indian rupee', symbol: '₹' } }, timezones: ['UTC+05:30'],
    borders: ['BGD', 'BTN', 'MMR', 'CHN', 'NPL', 'PAK'], maps: { googleMaps: 'https://goo.gl/maps/WSk3fLwG4vtPQetp7' } },
  PAK: { cca3: 'PAK', currencies: { PKR: { name: 'Pakistani rupee', symbol: '₨' } }, timezones: ['UTC+05:00'],
    borders: ['AFG', 'CHN', 'IND', 'IRN'], maps: { googleMaps: 'https://goo.gl/maps/5LYujdfR5yLUXoERA' } },
  SGP: { cca3: 'SGP', currencies: { SGD: { name: 'Singapore dollar', symbol: '$' } }, timezones: ['UTC+08:00'], borders: [], maps: {} },
};

/** Minimal Response-like object for fetch mocks. */
export function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

/** A short encyclopedia article in the shape scripts/make-encyclopedia.mjs writes. */
export const articles = {
  IND: {
    code: 'IND',
    name: 'India',
    longName: 'Republic of India',
    localName: 'India (English)/ Bharat (Hindi)',
    summary: ['The Indus Valley civilization flourished here.', 'India became independent in 1947.'],
    infobox: [
      { label: 'Capital', value: 'New Delhi' },
      { label: 'Government', value: 'Federal parliamentary republic' },
      { label: 'Independence', value: '15 August 1947 (from the UK)' },
    ],
    sections: [
      { title: 'Geography', items: [{ label: 'Climate', text: 'Tropical monsoon in south\nTemperate in north' }] },
      { title: 'Economy', items: [{ label: 'Industries', text: 'Textiles, software' }] },
    ],
    facts: [{ lead: 'Highest point', text: 'Kanchenjunga 8,586 m' }],
    source: { name: 'The World Factbook', updated: '2026-09-11' },
  },
};
