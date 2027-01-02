# Globe Explorer

A geography game on a realistic 3D Earth. Find countries on the globe, guess
mystery countries from clues, race the clock on flags, capitals and
populations, then explore any country in depth.

Built with **React + Vite**, **react-globe.gl** (three.js under the hood) and
the free **REST Countries** API.

**Play it:** https://suriya-builds.github.io/globe-explorer/

## Features

- Seven games plus a daily trip, each scored out of 10,000 points, with a
  timer, round results, a final grade (S, A, B, C, D) and a best score:
  - **Pinpoint**: a country is named, tap it on the globe. Closer taps score
    more, and an arc shows how far off you were
  - **Shape Shifter**: name the country from its outline alone
  - **Flag Frenzy** and **Capital Rush**: quick-fire multiple choice, faster
    answers score more. Number keys `1` to `4` answer
  - **Higher or Lower**: more people or fewer, bigger or smaller, in a chain
  - **Mystery Country**: read clues and tap your guess; each extra clue costs 15%
  - **Map Blitz**: one minute to find as many countries as you can
  - **Daily trip**: six mixed rounds, the same for every player on a day
- **World Tour**: a trip round the world, continent by continent (Europe,
  Africa, Asia, Oceania, South America, North America). Each continent has
  five legs of six questions about that continent only: Flag parade, Capital
  hop, Map room, Shapes and sizes, and a mixed Border crossing. Score 5,000 to
  pass a leg (stars at 5,000, 7,000 and 8,500). Finishing a continent stamps
  the passport, gives 100 coins and a globe style you can only earn there
  (Comic pop, Safari sunset, Jade, Coral reef, Rainforest, Stained glass); the next continent's
  visa comes through the following day, so the whole tour takes at least six
  days. Finishing all six makes you a World Explorer, with a golden globe. The
  route shows on the globe: flown legs in gold, the next flight dashed
- **Friend challenges**: after any of the seven games, send a link. Your
  friend plays exactly the same questions (the link carries them, so it works
  whatever they've played before) with your score to beat, then sees who won,
  round by round, and can send it back. No accounts or server: the challenge
  sits after the `#` in the link. Beating a friend pays 25 coins
- **My atlas (country mastery)**: every country the games ask about, with
  found or not, mastery (five steps), answers right and the next review day.
  A right answer moves a country up a step only when it's due, so mastery
  takes a few days; a wrong answer drops it two steps and brings it back in a
  later game (at most 30% of a game, never in the next few minutes, the rest
  still in no-repeat order). The globe turns into a mastery map on the atlas
  screen (grey, red to green, gold), and every country sheet shows its
  mastery. Rewards: 5 coins per country mastered, 50 per continent, and four
  stamps
- Game feel: streak bonuses (+10% per answer from 3 in a row, up to +50%),
  score pop-ups, screen flashes, a shake for a miss, confetti, and little
  sounds made in the browser (with a mute button that is remembered)
- A passport: XP and ten levels (Day tripper to Earth master), and twenty-four
  stamps to collect (seven from the World Tour), kept in the browser
- Fresh questions: every game draws from 50 to 180 countries, and the browser
  remembers which ones you were asked lately, so new ones come first and none
  repeats until you have seen the rest. Capital Rush and Flag Frenzy also ask
  some questions the other way round (a capital, pick the country; a name,
  pick the flag)
- Coins from every game (score, best streak, the daily trip, new stamps) and a
  skin shop to spend them in: globe styles, answer markers (the ring and arc
  in map games), card frames and sky backdrops. Most globe styles are drawn
  maps painted in the browser from the country shapes, not tinted photos:
  Old atlas, Snowball, Lava world, Toon world, Candy land, Blueprint,
  Chalkboard and Pixel world, plus City lights and Neon grid. Try any skin on the real globe before buying it. Coins only buy
  looks and stay in the browser; there are no accounts and no real money
- Smooth globe handling: it glides to a stop after a drag, zooms in gentle steps
  and eases when it flies to a country
- Look: "airmail arcade", a painted night sky, postcards with airmail
  stripes, games as luggage tickets, ink outlines and passport stamps.
  Fonts are Lilita One and Nunito, bundled (no font CDN)
- Every round ends with a fact about the country and a button to learn more
- Realistic Earth: NASA Blue Marble satellite imagery, relief bumps, shiny
  oceans, drifting clouds and a blue atmosphere, over a painted sky
- Rich country sheet inside the app: key numbers, "Did you know?" facts,
  history, and tabs for geography, people, government, economy, energy,
  transport and more, built from The World Factbook (242 countries, bundled)
- Hover a country: it lifts and glows, with a label (flag, name, population)
- Click a country: the camera flies there and a details panel opens with flag,
  capital, population, area, languages, currencies, time zones, neighbours
  (click one to jump to it) and a Google Maps link
- Search by name, official name, 3-letter code or capital, with keyboard
  support (`/` to focus, `↑` `↓` to move, `Enter` to pick, `Esc` to close)
- Small countries that have no shape on the map (Singapore, Maldives...) can
  still be searched; they get a pulsing marker
- Show the globe as a **satellite** view, or colour countries by **region** or by **population**, with a legend
- Auto-rotate toggle; spinning pauses while you hover or have a country open
- Works on phones (the details panel becomes a bottom sheet)
- Handles problems gracefully: loading spinners, a Retry banner if REST
  Countries is down (the globe still works), and a fallback message if the
  browser has no WebGL (search still works)
- Respects the "reduce motion" setting of your OS

## Run it

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
npm install
npm run dev        # start the dev server, then open the URL it prints
```

Other commands:

```bash
npm test           # run all tests once
npm run test:watch # re-run tests as you edit
npm run coverage   # tests + coverage report (in ./coverage)
npm run lint       # check code style and React hook rules
npm run e2e        # browser tests on the real site build (see Tests)
npm run build      # production build into ./dist
npm run preview    # serve the production build locally
```

## The live site

GitHub Pages hosts the offline build below. On every push to `main`,
`.github/workflows/pages.yml` runs `npm run build:site`, which puts together
`public-demo/` from files already in the repo (`public/` plus the bundled data
in `snapshot/`) and builds `dist-demo/`, then deploys it. Nothing is downloaded
during the build, and the site makes no API calls.

## Offline demo build

There is also a build that needs no network at all, for hosting somewhere that can't reach the REST Countries API (for example a sandboxed page). It reads a bundled snapshot of the country data instead of calling the API, and shows flags as emoji.

1. Download the source data into a folder outside the repo:
   - `countries.json` from the [mledoze/countries](https://github.com/mledoze/countries) dataset (the data REST Countries is built from)
   - `ne_50m_admin_0_countries.geojson` from Natural Earth (used for population estimates)
2. `npm run demo-data -- <path to countries.json> <path to ne_50m geojson>` writes `public-demo/`
3. `npm run build:demo` writes `dist-demo/`, with relative paths so it works from any folder
4. To update the live site's data, copy `public-demo/data/countries-snapshot.json` and `public-demo/data/countries.geojson` into `snapshot/`

The demo includes the textures and encyclopedia articles. It has no time zones or Google Maps links, and population figures are Natural Earth estimates, so they can differ from the live API.

## Encyclopedia articles

The articles in `public/data/encyclopedia/` are made from
[The World Factbook](https://github.com/factbook/factbook.json) (public domain).
To rebuild them with newer data:

```
git clone --depth 1 https://github.com/factbook/factbook.json /tmp/factbook
npm run encyclopedia -- /tmp/factbook <path to mledoze countries.json>
```

The script matches each Factbook file to a country code, turns the HTML into
plain text, and writes one small JSON file per country plus `index.json`. The
app loads a country's file only when its article opens.

## How it works

### The big picture

```
App.jsx
 ├─ useCountryData()  ── loads two things in parallel:
 │     ├─ public/data/countries.geojson   (country shapes, bundled with the app)
 │     └─ REST Countries /all              (name, flag, capital, population...)
 │    and merges them into one Map: "IND" -> { name, capital, center, ... }
 │
 ├─ GlobeView   (lazy-loaded, draws the 3D globe with react-globe.gl)
 ├─ SearchBar   (searches the same Map)
 ├─ Controls    (colour mode, legend, auto-rotate)
 └─ CountryPanel (details; fetches extra fields for one country when opened)
```

The **3-letter country code** (ISO 3166 alpha-3, e.g. `IND`) is the key that
joins everything: the GeoJSON shapes carry it as `ISO_A3`, and REST Countries
calls it `cca3`.

`App` owns the state: which country is **hovered**, which is **selected**, the
**colour mode** and **auto-rotate**. Child components only receive values and
report events back (`onSelect`, `onHover`), so data flows one way.

### Folder map

| Path | What it does |
| --- | --- |
| `src/App.jsx` | Page layout and shared state; decides what to show while loading or on errors |
| `src/components/GlobeView.jsx` | Wraps `react-globe.gl`: colours, heights, hover labels, camera moves, rings, auto-rotate |
| `src/components/SearchBar.jsx` | Accessible search box (combobox) with keyboard support |
| `src/components/CountryPanel.jsx` | The details panel; loads currencies, time zones, borders on open |
| `src/components/Controls.jsx` | Colour mode switch, legend, auto-rotate toggle |
| `src/components/StatusMessage.jsx` | Loader, error card and banner |
| `src/components/ErrorBoundary.jsx` | Stops a 3D crash from taking down the whole page |
| `src/api/restCountries.js` | REST Countries client (errors, caching, request cancelling) |
| `src/api/geoData.js` | Loads the bundled country shapes |
| `src/hooks/useCountryData.js` | Loads shapes + countries, with separate status and Retry for each |
| `src/hooks/useCountryDetails.js` | Loads one country's extra details; ignores stale answers |
| `src/hooks/useWindowSize.js`, `useReducedMotion.js` | Window size for the globe; OS reduced-motion setting |
| `src/utils/countryCodes.js` | Reads codes, names and centres from GeoJSON (with fixes for France, Norway, Kosovo) |
| `src/utils/countryIndex.js` | Merges shapes and API data into one lookup table |
| `src/utils/search.js` | Ranked, accent-insensitive search |
| `src/utils/colors.js` | Region and population colour scales, legend data |
| `src/utils/format.js` | Number, area, list and currency formatting |
| `src/utils/html.js` | Escapes text for the globe's HTML hover labels (prevents HTML injection) |
| `src/utils/webgl.js` | Checks whether the browser supports WebGL |
| `public/data/countries.geojson` | Natural Earth 1:110m country shapes (public domain) |

### Things worth knowing

- **REST Countries `/all` needs a `fields` list (max 10 fields).** That's why
  the app fetches a summary for every country at start-up, then fetches
  currencies, time zones, borders and the map link only for the country you
  open (`/alpha/{code}`). Those detail answers are cached.
- **Natural Earth quirks:** France and Norway have `ISO_A3 = "-99"` (because of
  overseas territories), so the code falls back to `ADM0_A3`. Kosovo is `KOS`
  there but `UNK` in REST Countries. See `src/utils/countryCodes.js`.
- **Lazy loading:** three.js is about 2 MB, so `GlobeView` is loaded with
  `React.lazy`. The header, search and spinner show first.
- **Hover labels are HTML strings** (that's how react-globe.gl works), so all
  text in them is escaped first and only `https` flag images are allowed.
- **No texture images:** the ocean is a plain dark-blue material, so there is
  nothing extra to download and nothing that can fail to load.

## Tests

226 unit and feature tests in 12 files, plus 16 browser tests.

Unit and feature tests use [Vitest](https://vitest.dev) and
[Testing Library](https://testing-library.com). jsdom (the fake browser tests
run in) has no WebGL, so tests replace `react-globe.gl` with a small fake in
`src/test/FakeGlobe.jsx` that renders each country as a button and records
camera calls. Network calls are mocked; no test hits the real API.

| File | Covers |
| --- | --- |
| `src/utils/utils.test.js` | Codes, merging, formatting, search ranking, colours, HTML escaping |
| `src/utils/realData.test.js` | The real bundled GeoJSON: 177 shapes, all with valid unique codes and centres |
| `src/utils/webgl.test.js` | WebGL detection |
| `src/api/api.test.js` | API URLs and fields, HTTP and network errors, cancelling, caching |
| `src/components/components.test.jsx` | Search, details panel, controls, status messages, error boundary, stale answers |
| `src/utils/challenge.test.js` | Challenge links: the same questions in every game, length, cleaned names and scores, junk links refused, reading the address, who won, Rival and Challenger stamps |
| `src/utils/drawnGlobes.test.js` | Drawn globe maps: map layout, countries across the 180° line, every recipe paints every country, every drawn globe is its own style |
| `src/utils/mastery.test.js` | Country mastery: steps only when due, several days to master, misses drop and come back, review order (weakest first, not straight away, at most 30%), atlas totals, continent mastery, rewards |
| `src/utils/tour.test.js` | World Tour: continents, stars, opening legs and continents (the next day), six-day minimum, World Explorer, rewards, tour globes not for sale, every leg on the real data (six questions, right continent, no repeats) |
| `src/utils/game.test.js` | Scoring, the real 10,000 top score, streak bonus, the shared UTC day for the daily trip, distance, grades, mystery clues that never give the answer away, building every game (Shape Shifter, Higher or Lower, Map Blitz, daily trip) |
| `src/utils/profile.test.js` | XP, levels, stamps, daily streaks, coins, buying and using skins, broken stored data, country outlines |
| `src/utils/features.test.js` | Question rounds, ranked facts, the encyclopedia loader, Factbook text cleanup, and every bundled article |
| `src/features.test.jsx` | Realistic globe, country sheet tabs, the games (taps, arcs, clues, keys, timer, Higher or Lower, Map Blitz, summary with XP, coins and stamps, quit), sound button, passport, skin shop, smooth globe controls, World Tour screen and boarding pass |
| `src/App.test.jsx` | Whole-app flows: menu, load, hover, click, search, neighbours, colour mode, rotation, API down, shapes failing, no WebGL, reduced motion |

### Browser tests

`e2e/` holds [Playwright](https://playwright.dev) tests that build the real
site (`npm run build:site`), serve it, and play it in Chromium with the real 3D
globe, drawn in software (SwiftShader) so no graphics card is needed:

- the globe draws, and every game and the daily trip start
- a full Flag Frenzy game pays coins and XP, and a refresh keeps them
- a perfect, fast Capital Rush run never goes over 10,000
- the timer running out, and a double tap counting once
- tapping the real globe in Pinpoint
- no WebGL: the site says so and the quiz games still work
- World Tour: the route, flying a leg, passing the last leg of Europe (stamp, Comic pop globe, Africa's visa the next day), the prize in the shop after a reload
- a friend challenge end to end: send a Capital Rush link, a friend in a fresh browser plays the same questions and sees who won
- country mastery: a game fills the atlas and a sheet shows the mastery; a country missed before comes back first
- a phone screen (390 x 844): menu, shop and World Tour sheets under the globe, a game by touch

Run them with `npx playwright install chromium` once, then `npm run e2e`. To use
a Chromium you already have, set `CHROMIUM_PATH` to it.

GitHub Actions (`.github/workflows/ci.yml`) runs lint, unit tests and the build,
and the browser tests in a second job, on every push to `main` and on pull
requests.

## Credits

- Country data: [REST Countries](https://restcountries.com); the live site and offline snapshot use [mledoze/countries](https://github.com/mledoze/countries) under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived file `snapshot/countries-snapshot.json` is under the same licence: reuse it with credit, and share changes to it under ODbL. The site credits it in its footer
- Country shapes: [Natural Earth](https://www.naturalearthdata.com) (public domain), via the react-globe.gl examples
- Encyclopedia text: [The World Factbook](https://www.cia.gov/the-world-factbook/) (public domain), via [factbook.json](https://github.com/factbook/factbook.json)
- Earth and cloud textures: NASA Blue Marble imagery, and NASA Black Marble (city lights) for the City lights style, from the [three-globe](https://github.com/vasturiano/three-globe) examples (MIT)
- Fonts: [Lilita One](https://fonts.google.com/specimen/Lilita+One) and [Nunito](https://fonts.google.com/specimen/Nunito), SIL Open Font License 1.1 (licence files in `src/assets/fonts`)
- Flags on the live site: [country-flag-icons](https://github.com/catamphetamine/country-flag-icons) (MIT, licence copied to `flags/LICENSE.txt` in the build)
- Sounds: made in code with the Web Audio API, no sound files
- Globe: [react-globe.gl](https://github.com/vasturiano/react-globe.gl) by Vasco Asturiano
