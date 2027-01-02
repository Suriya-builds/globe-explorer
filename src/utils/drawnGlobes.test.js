import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RECIPES, codeHash, paintGlobe, project, unwrapRing } from './drawnGlobes';
import { GLOBE_STYLES, SKINS } from './shop';

const { features } = JSON.parse(readFileSync(resolve(process.cwd(), 'snapshot/countries.geojson'), 'utf8'));

/** A pretend 2D canvas that records what was drawn. */
function fakeDoc() {
  const calls = { fill: 0, stroke: 0, moveTo: 0, xs: [] };
  const ctx = new Proxy(
    {},
    {
      get(target, key) {
        if (key in target) return target[key];
        if (key === 'createLinearGradient') return () => ({ addColorStop() {} });
        if (key === 'moveTo' || key === 'lineTo')
          return (x) => {
            calls.moveTo += key === 'moveTo' ? 1 : 0;
            calls.xs.push(x);
          };
        if (key === 'fill' || key === 'stroke') return () => calls[key]++;
        return () => {};
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      },
    },
  );
  const canvas = { getContext: () => ctx, width: 0, height: 0 };
  return { doc: { createElement: () => canvas }, calls, canvas };
}

describe('drawn globes', () => {
  it('place longitude -180 at the left edge and latitude 90 at the top', () => {
    expect(project(-180, 90, 4096, 2048)).toEqual([0, 0]);
    expect(project(0, 0, 4096, 2048)).toEqual([2048, 1024]);
    expect(project(180, -90, 4096, 2048)).toEqual([4096, 2048]);
  });

  it('keep a country that crosses the 180° line in one piece', () => {
    const { ring, spillsRight, spillsLeft } = unwrapRing([[178, 60], [-179, 61], [-178, 62], [179, 63]]);
    expect(ring.map((p) => p[0])).toEqual([178, 181, 182, 179]);
    expect(spillsRight).toBe(true);
    expect(spillsLeft).toBe(false);
    expect(unwrapRing([[10, 1], [20, 2]]).spillsRight).toBe(false);
  });

  it('give each country a steady colour', () => {
    expect(codeHash('IND')).toBe(codeHash('IND'));
    expect(codeHash('IND')).not.toBe(codeHash('FRA'));
  });

  it('every drawn globe in the shop has a recipe, and every recipe paints every country', () => {
    for (const s of SKINS.filter((k) => k.slot === 'globe')) {
      const style = GLOBE_STYLES[s.id];
      expect(style, s.id).toBeTruthy();
      if (style.drawn) expect(RECIPES[style.drawn], s.id).toBeTruthy();
    }
    for (const id of Object.keys(RECIPES)) {
      const { doc, calls, canvas } = fakeDoc();
      expect(paintGlobe(id, features, { doc, width: 1024, force: true }), id).toBe(canvas);
      expect(calls.fill, id).toBeGreaterThanOrEqual(features.length);
      expect(calls.stroke, id).toBeGreaterThanOrEqual(features.length);
      // nothing is drawn wildly off the map (that would be a stripe across the globe)
      expect(Math.max(...calls.xs), id).toBeLessThan(canvas.width * 2);
      expect(Math.min(...calls.xs), id).toBeGreaterThan(-canvas.width);
    }
  });

  it('the look-alike tints are gone: most globes are now drawn, not the same photo', () => {
    const globes = SKINS.filter((k) => k.slot === 'globe');
    const drawn = globes.filter((k) => GLOBE_STYLES[k.id].drawn);
    expect(drawn.length).toBeGreaterThanOrEqual(12);
    expect(new Set(drawn.map((k) => GLOBE_STYLES[k.id].drawn)).size).toBe(drawn.length);
  });

  it('gives up quietly where a page can’t draw', () => {
    expect(paintGlobe('toon', features)).toBeNull(); // this test page
    expect(paintGlobe('nope', features, { force: true })).toBeNull();
    expect(paintGlobe('toon', [], { force: true })).toBeNull();
  });
});
