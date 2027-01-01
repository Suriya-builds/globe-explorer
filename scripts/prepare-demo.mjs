/*
 * Puts together public-demo/ from files already in the repo, with no downloads:
 * the favicon, textures and encyclopedia from public/, plus the country snapshot
 * and population-tagged shapes kept in snapshot/ (made by `npm run demo-data`).
 * Flags: emoji flags show as two letters on Windows, so each country also gets
 * a small SVG flag from the country-flag-icons package (MIT), copied to
 * public-demo/flags/ and linked from the snapshot as `flags.svg`.
 * Used by the GitHub Pages build: `npm run build:site`.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emojiToCode } from '../src/utils/flagCode.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public-demo');

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'data'), { recursive: true });
cpSync(join(root, 'public', 'favicon.svg'), join(out, 'favicon.svg'));
cpSync(join(root, 'public', 'textures'), join(out, 'textures'), { recursive: true });
cpSync(join(root, 'public', 'data', 'encyclopedia'), join(out, 'data', 'encyclopedia'), { recursive: true });
cpSync(join(root, 'snapshot', 'countries.geojson'), join(out, 'data', 'countries.geojson'));

const flagDir = join(root, 'node_modules', 'country-flag-icons', '3x2');
mkdirSync(join(out, 'flags'), { recursive: true });
cpSync(join(root, 'node_modules', 'country-flag-icons', 'LICENSE'), join(out, 'flags', 'LICENSE.txt'));
const countries = JSON.parse(readFileSync(join(root, 'snapshot', 'countries-snapshot.json'), 'utf8'));
const missing = [];
for (const c of countries) {
  const code = emojiToCode(c.flags?.emoji);
  const file = code && join(flagDir, `${code}.svg`);
  if (file && existsSync(file)) {
    cpSync(file, join(out, 'flags', `${code}.svg`));
    c.flags = { ...c.flags, svg: `flags/${code}.svg` };
  } else missing.push(c.cca3);
}
writeFileSync(join(out, 'data', 'countries-snapshot.json'), JSON.stringify(countries));
if (missing.length) console.log(`No flag picture for: ${missing.join(', ')} (they keep the emoji)`);
console.log('public-demo/ is ready');
