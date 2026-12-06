/**
 * The Dec 6 pixel sprites (50-gallery-mode-fixes-and-new-looks.md, section 10):
 * rows become one crisp rect per run, the chunky hiker wears the hiker's color,
 * and a flipped sprite is mirrored in the same box.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LCD_GREENS } from '../../../minigames/palette';
import { PixelHiker, PixelSprite } from './PixelSprite';
import { CHUNKY_HIKER, hikerColors, pixelRuns, SKIN } from './pixelSprites';

const svg = (el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement('svg', null, el));

describe('pixel sprites', () => {
  it('a row becomes one run per stretch of a letter; clear letters are skipped', () => {
    expect(pixelRuns(['aab.a'], { a: '#111', b: '#222' })).toEqual([
      { x: 0, y: 0, w: 2, ch: 'a' },
      { x: 2, y: 0, w: 1, ch: 'b' },
      { x: 4, y: 0, w: 1, ch: 'a' },
    ]);
    expect(pixelRuns(['ab'], { a: '#111' })).toEqual([{ x: 0, y: 0, w: 1, ch: 'a' }]);
  });

  it('flipped, the row is mirrored', () => {
    expect(pixelRuns(['aab.'], { a: '#111', b: '#222' }, true)).toEqual([
      { x: 1, y: 0, w: 1, ch: 'b' },
      { x: 2, y: 0, w: 2, ch: 'a' },
    ]);
  });

  it('the chunky hiker: 18 × 34 with its pack and arm, in the hiker’s color', () => {
    for (const art of Object.values(CHUNKY_HIKER)) {
      expect(art.rows).toHaveLength(34);
      for (const r of art.rows) expect(r).toHaveLength(18);
    }
    const html = svg(createElement(PixelHiker, { hiker: { color: '#4A8FD4' }, x: 100, y: 50 }));
    expect(html).toContain('fill="#4A8FD4"');
    expect(html).toContain(`fill="${SKIN}"`);
    expect(html).toContain(`fill="${LCD_GREENS[1]}"`);
    // Its (x, y) is the mock-ups': 3 in from the pack, 3 below the hat's top.
    expect(html).toContain('transform="translate(97 47)"');
    expect(html).toContain('shape-rendering="crispEdges"');
    expect(hikerColors('#EBC04A').c).toBe('#EBC04A');
  });

  it('a sprite scales and keeps its spot', () => {
    const html = svg(
      createElement(PixelSprite, {
        art: ['ab'],
        colors: { a: '#111', b: '#222' },
        x: 4,
        y: 6,
        scale: 2,
      }),
    );
    expect(html).toContain('transform="translate(4 6) scale(2)"');
    expect((html.match(/<rect/g) ?? []).length).toBe(2);
  });
});
