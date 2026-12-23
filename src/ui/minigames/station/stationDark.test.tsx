/**
 * The station's dark without a mask (86-phone-lag-fixes.md, section 3): a
 * plain dark rect, then what's lit drawn again on top inside clip paths of
 * one path each. A mask was drawn into a full-screen picture every frame.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { newCreepy } from '../../../minigames/creepyStation/logic';
import { DARK } from './Flashlight';
import { holes } from './holes';
import { StationScene } from './StationScene';

const svg = (el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement('svg', null, el));

function scene(lights: { points: { x: number; y: number }[]; tint: string; opacity: number }[]) {
  const s = newCreepy({ tier: 3 }, ['a'], 3);
  return svg(
    createElement(StationScene, {
      plan: s.plan,
      look: 'torn',
      pos: s.pos,
      facing: s.facing,
      hiker: undefined,
      searched: [],
      darkness: 0.9,
      lights,
      lit: createElement('g', { 'data-lit': '' }),
    }),
  );
}

/** Each subpath's signed area, from a path's `M x y L x y … Z` text. */
function areas(d: string): number[] {
  return d
    .split('M')
    .filter((part) => part.trim())
    .map((part) => {
      const ps = part
        .replace('Z', '')
        .split('L')
        .map((xy) => xy.trim().split(/\s+/).map(Number) as [number, number]);
      let a = 0;
      ps.forEach(([x, y], k) => {
        const [x2, y2] = ps[(k + 1) % ps.length]!;
        a += x * y2 - x2 * y;
      });
      return a;
    });
}

describe('the station’s dark (86, section 3)', () => {
  it('is a plain rect, with no mask', () => {
    const html = scene([]);
    expect(html).not.toContain('<mask');
    expect(html).not.toContain('mask=');
    expect(html).toContain(`fill="${DARK}" opacity="0.9"`);
  });

  it('draws what the light falls on again, inside clip paths of one path each', () => {
    const html = scene([]);
    expect(html.match(/data-lit/g)).toHaveLength(2);
    const dark = html.indexOf(`fill="${DARK}" opacity="0.9"`);
    expect(html.indexOf('data-lit')).toBeLessThan(dark);
    expect(html.lastIndexOf('data-lit')).toBeGreaterThan(dark);
    for (const m of html.matchAll(/<clipPath[^>]*>(.*?)<\/clipPath>/g))
      expect(m[1]!.match(/<(path|polygon|rect)\b/g)).toHaveLength(1);
  });

  it('draws it a third time for other lights, inside the line of sight', () => {
    const html = scene([
      {
        points: [
          { x: 1, y: 1 },
          { x: 3, y: 1 },
          { x: 3, y: 3 },
        ],
        tint: '#fff',
        opacity: 0.1,
      },
    ]);
    expect(html.match(/data-lit/g)).toHaveLength(3);
  });
});

describe('holes', () => {
  it('turns every polygon the same way round, so overlaps join', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 2 },
      { x: 0, y: 2 },
    ];
    const other = [...square].reverse().map((p) => ({ x: p.x + 1, y: p.y + 1 }));
    const signs = areas(holes([square, other])).map(Math.sign);
    expect(signs).toHaveLength(2);
    expect(signs[0]).toBe(signs[1]);
  });

  it('skips a polygon with fewer than three points', () => {
    expect(
      holes([
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
      ]),
    ).toBe('');
  });
});
