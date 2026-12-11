/**
 * The game's own triangle and the pixel heart (63-phone-patch.md, section 5),
 * in place of ▶, ◀ and ♥, which an iPhone can draw as color emoji.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { triMarks } from '../../test/tri';
import { PhoneButton } from '../minigames/phone/PhoneButton';
import { TouchInputPic } from '../minigames/PhoneSheet';
import { PixelHeart } from './PixelHeart';
import { Tri, TriText } from './Tri';

const MARK = String.fromCodePoint(0xfe0e);

/** A path of M, H, V, h, v and z (the icons' only commands) as its corners. */
function corners(d: string): [number, number][] {
  const out: [number, number][] = [];
  let x = 0;
  let y = 0;
  for (const [, op, args] of d.matchAll(/([MHVhvz])([^MHVhvz]*)/g)) {
    const [a = 0, b = 0] = args!
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (op === 'z') break;
    if (op === 'M') [x, y] = [a, b];
    else if (op === 'H') x = a;
    else if (op === 'V') y = a;
    else if (op === 'h') x += a;
    else if (op === 'v') y += a;
    out.push([x, y]);
  }
  return out;
}

/** The pixels a path fills, row by row ('#' or '.'), by testing each pixel's middle. */
function pixels(d: string, w: number, h: number): string[] {
  const poly = corners(d);
  const inside = (px: number, py: number) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]!;
      const [xj, yj] = poly[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  return Array.from({ length: h }, (_, r) =>
    Array.from({ length: w }, (_, c) => (inside(c + 0.5, r + 0.5) ? '#' : '.')).join(''),
  );
}

const pathOf = (html: string) => /<path d="([^"]+)"/.exec(html)![1]!;

describe('Tri, the game’s triangle (section 5.1)', () => {
  it('is an inline SVG as tall as the text, in its color, crisp, and hidden from screen readers', () => {
    const html = renderToStaticMarkup(<Tri dir="right" />);
    expect(html).toMatch(/^<svg /);
    expect(html).toContain('data-tri="right"');
    expect(html).toContain('height="1em"');
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('shape-rendering="crispEdges"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('vertical-align:-0.18em');
    expect(html).toContain('viewBox="0 0 8 11"');
  });

  it('draws an 8 × 7 pixel triangle in the middle rows, the left one the right one turned round', () => {
    const right = pixels(pathOf(renderToStaticMarkup(<Tri dir="right" />)), 8, 11);
    expect(right).toEqual([
      '........',
      '........',
      '##......',
      '####....',
      '######..',
      '########',
      '######..',
      '####....',
      '##......',
      '........',
      '........',
    ]);
    const left = pixels(pathOf(renderToStaticMarkup(<Tri dir="left" />)), 8, 11);
    expect(left).toEqual(right.map((row) => [...row].reverse().join('')));
  });
});

describe('TriText: words from a table with their ◀ and ▶ drawn as the triangle', () => {
  it('leaves words without them as they are', () => {
    expect(renderToStaticMarkup(<TriText text="JUMP" />)).toBe('JUMP');
  });

  it('draws each ◀ and ▶, with or without the plain-text mark, as the triangle, in one span', () => {
    const html = renderToStaticMarkup(<TriText text={`◀${MARK} RUN and RUN ▶ in turn`} />);
    expect(html).not.toMatch(/[◀▶]/);
    expect(html.match(/data-tri=/g)).toHaveLength(2);
    expect(triMarks(html)).toBe('<span>◀ RUN and RUN ▶ in turn</span>');
  });

  it('the phone’s buttons and Controls rows use it', () => {
    const button = renderToStaticMarkup(
      <PhoneButton control={{ kind: 'button', id: 'left', label: `◀${MARK} PADDLE` }} />,
    );
    expect(button).not.toContain('◀');
    expect(triMarks(button)).toContain('<span>◀ PADDLE</span>');
    const row = renderToStaticMarkup(<TouchInputPic input={{ button: `TURN ▶${MARK}` }} />);
    expect(triMarks(row)).toContain('<span>TURN ▶</span>');
    const finger = renderToStaticMarkup(
      <TouchInputPic input={{ finger: `Hold ◀${MARK} or ▶${MARK}` }} />,
    );
    expect(triMarks(finger)).toContain('<span>Hold ◀ or ▶</span>');
  });
});

describe('the pixel heart (section 5)', () => {
  it('Prepare’s: red with a dark outline, a new one with a gold outline', () => {
    const html = renderToStaticMarkup(<PixelHeart />);
    expect(html).toContain('viewBox="0 0 9 8"');
    expect(html).toContain('shape-rendering="crispEdges"');
    expect(html).toContain('fill="#2A2420"');
    expect(html).toContain('fill="#C8423A"');
    const fresh = renderToStaticMarkup(<PixelHeart fresh />);
    expect(fresh).toContain('data-new="true"');
    expect(fresh).toContain('fill="#E9B44C"');
  });

  it('flat: one shape in the text’s color, sized to the text, for the GPS games’ lit and unlit hearts', () => {
    const html = renderToStaticMarkup(<PixelHeart flat />);
    expect(html.match(/<path /g)).toHaveLength(1);
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('width="0.9em"');
    expect(html).toContain('height="0.8em"');
    // The heart's 9 × 8 pixels.
    expect(pixels(pathOf(html), 9, 8)).toEqual([
      '.##...##.',
      '####.####',
      '#########',
      '#########',
      '.#######.',
      '..#####..',
      '...###...',
      '....#....',
    ]);
  });
});
