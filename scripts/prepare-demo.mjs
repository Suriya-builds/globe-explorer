/*
 * Puts together public-demo/ from files already in the repo, with no downloads:
 * the favicon, textures and encyclopedia from public/, plus the country snapshot
 * and population-tagged shapes kept in snapshot/ (made by `npm run demo-data`).
 * Used by the GitHub Pages build: `npm run build:site`.
 */
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public-demo');

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'data'), { recursive: true });
cpSync(join(root, 'public', 'favicon.svg'), join(out, 'favicon.svg'));
cpSync(join(root, 'public', 'textures'), join(out, 'textures'), { recursive: true });
cpSync(join(root, 'public', 'data', 'encyclopedia'), join(out, 'data', 'encyclopedia'), { recursive: true });
cpSync(join(root, 'snapshot', 'countries-snapshot.json'), join(out, 'data', 'countries-snapshot.json'));
cpSync(join(root, 'snapshot', 'countries.geojson'), join(out, 'data', 'countries.geojson'));
console.log('public-demo/ is ready');
