# Bundled country data

These two files let the site run with no live API (the GitHub Pages build uses them).

- `countries-snapshot.json`: country records made from [mledoze/countries](https://github.com/mledoze/countries).
  That data is under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/),
  and so is this derived file: you may reuse it with credit, and changes to it must be shared under the same licence.
- `countries.geojson`: country shapes and population figures from [Natural Earth](https://www.naturalearthdata.com) (public domain). The populations are Natural Earth's estimates, mostly for 2019 (its POP_YEAR field), and the site says so.

Rebuild both with `npm run demo-data -- <mledoze countries.json> <Natural Earth 50m countries GeoJSON>`,
then copy `public-demo/data/countries-snapshot.json` and `public-demo/data/countries.geojson` here.
