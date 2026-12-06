/**
 * Incoming Bike!'s new look (50-gallery-mode-fixes-and-new-looks.md,
 * section 10): the trail layer toward the far point, the mock-up's pines
 * (coming nearer), the bikers from the far point, the key bubble with its
 * rings, the hiker from behind and pixel hearts.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { minigameHiker } from '../../../minigames/hikers';
import { LCD_GREENS, MISTAKE_RED } from '../../../minigames/palette';
import { IncomingBike } from '../quick/IncomingBike';
import {
  bikePlace,
  bubbleAt,
  HIKER_BACK,
  pinePath,
  pinesAt,
  trailHalf,
  TRAIL_LAYER,
  VANISH,
} from './art';
import { KeyBubble } from './BikeSprites';

const G = LCD_GREENS;
const svg = (el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement('svg', null, el));
const bubble = (over: Partial<Parameters<typeof KeyBubble>[0]> = {}) =>
  svg(
    createElement(KeyBubble, {
      cx: 144,
      cy: 86,
      signs: ['j'],
      done: 0,
      crossed: false,
      left: 1,
      waiting: false,
      color: '#E2683C',
      ...over,
    }),
  );

/** The trail layer's size, from its PNG header. */
const TRAIL_PNG = Object.values(
  import.meta.glob<string>('/public/assets/minigames/incoming-bike/trail.png', {
    eager: true,
    query: '?inline',
    import: 'default',
  }),
)[0]!;

describe('Incoming Bike!’s look (50, section 10)', () => {
  it('the key bubble: the key, a fixed ring, and the closing ring in the hiker’s color', () => {
    const html = bubble();
    expect(html).toContain('data-bubble="j"');
    expect(html).toContain('>J</text>');
    // The bubble is light, outlined dark; the closing ring starts 14 out from the fixed one (10).
    expect(html).toContain(`fill="${G[9]}"`);
    expect(html).toContain('data-ring="24"');
    expect(html).toContain('fill="#E2683C"');
    expect(bubble({ left: 0 })).toContain('data-ring="10"');
    expect(bubble({ left: 0.5 })).toContain('data-ring="17"');
    // Before it starts (Binoculars): dotted, not closing yet.
    expect(bubble({ waiting: true })).not.toContain('data-ring');
    // Arrows show as arrows.
    expect(bubble({ signs: ['ArrowUp'] })).toContain('>↑</text>');
  });

  it('two keys: a wider bubble, the pressed one dimmed; a crossed-out key in red', () => {
    const two = bubble({ signs: ['a', 's'], done: 1 });
    expect(two).toContain('data-bubble="a s"');
    expect(two).toContain(`fill="${G[6]}" font-family="var(--font-pixel)">A</text>`);
    expect(two).toContain(`fill="${G[1]}" font-family="var(--font-pixel)">S</text>`);
    expect(two).toContain('data-ring="30"');
    const crossed = bubble({ crossed: true });
    expect(crossed).toContain('data-crossed="true"');
    expect(crossed).toContain(`fill="${MISTAKE_RED}"`);
    expect(bubble()).not.toContain(MISTAKE_RED);
  });

  it('the bubble sits above its biker, as in the mock-up (rings round 144, 86)', () => {
    expect(bubbleAt({ cx: 144, bottom: 138, scale: 2 }, 0)).toEqual({ cx: 144, cy: 86 });
    // Kept clear of the top bar for a far biker.
    expect(bubbleAt(bikePlace(0, 0), 0).cy).toBe(46);
  });

  it('bikes ride from the far point and grow: 1× far off, 2× at the hiker', () => {
    expect(bikePlace(0, 0)).toEqual({ cx: VANISH.x, bottom: 64, scale: 1 });
    expect(bikePlace(1, 0)).toEqual({ cx: 160, bottom: 188, scale: 2 });
    const mid = bikePlace(0.5, 0);
    expect(mid.bottom).toBeGreaterThan(64);
    expect(mid.bottom).toBeLessThan(188);
    // Two at once ride either side, inside the trail.
    const left = bikePlace(0.8, -1);
    expect(left.cx).toBeLessThan(160);
    expect(160 - left.cx).toBeLessThan(trailHalf(left.bottom));
  });

  it('still, the pines are the mock-up’s four rows; nearer, they grow and stay off the trail', () => {
    const rows = [
      [72, 12, 9, 26],
      [92, 18, 13, 54],
      [124, 28, 19, 82],
      [170, 44, 29, 110],
    ] as const;
    const want = rows.flatMap(([base, h, gap, off], row) =>
      [-1, 1].flatMap((side) =>
        [0, 1, 2, 3, 4, 5]
          .map((k) => 160 + side * (off + k * gap))
          .filter((x) => x >= 0 && x <= 320)
          .map((x) => ({ x, base, h, color: row % 2 ? G[4] : G[3] })),
      ),
    );
    expect(pinesAt(0)).toEqual(want);
    for (const shift of [0.3, 0.5, 1.7, 2.9]) {
      for (const p of pinesAt(shift)) {
        expect(Math.abs(p.x - 160) - 5).toBeGreaterThan(trailHalf(p.base));
      }
    }
    // A row a step nearer is the next row's size.
    expect(pinesAt(1).find((p) => p.base === 92)?.h).toBe(18);
  });

  it('a pine is games.py’s pine(), pixel for pixel', () => {
    // pine(cv, 5, 12, 12): rows of 3, 5 and 9 pixels.
    expect(pinePath(12)).toBe('M-1 -12h3v3h-3zM-2 -9h5v5h-5zM-4 -4h9v4h-9z');
  });

  it('the hiker from behind is the chunky hiker’s size', () => {
    expect(HIKER_BACK.rows).toHaveLength(34);
    for (const r of HIKER_BACK.rows) expect(r).toHaveLength(18);
  });

  it('a still: the trail layer, the hiker from behind in their color, and pixel hearts', () => {
    const hikers = ['finn', 'mom'].map((id) => minigameHiker(id));
    const html = renderToStaticMarkup(
      createElement(IncomingBike, {
        settings: { tier: 1 },
        hikers,
        seed: 3,
        onDone: () => {},
        still: true,
      }),
    );
    expect(html).toContain(`href="${TRAIL_LAYER}"`);
    expect(html).toContain(`fill="${hikers[0]!.color}"`);
    expect(html).toContain('aria-label="3 hearts left"');
    expect(html).toContain(`fill="${MISTAKE_RED}"`);
    const bytes = atob(TRAIL_PNG.split(',')[1]!);
    const u32 = (i: number) =>
      ((bytes.charCodeAt(i) << 24) |
        (bytes.charCodeAt(i + 1) << 16) |
        (bytes.charCodeAt(i + 2) << 8) |
        bytes.charCodeAt(i + 3)) >>>
      0;
    expect([u32(16), u32(20)]).toEqual([320, 240]);
  });
});
