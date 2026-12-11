/**
 * PixelIcon and its grid (62-posters-covers-and-colors.md, section 3).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PixelIcon } from './PixelIcon';
import { box, disc, fill, grid, line, put, rowsOf } from './pixelGrid';

describe('the pixel grid', () => {
  it('paints inside the grid and ignores what falls off it', () => {
    const g = grid(4, 3);
    put(g, 1, 1, '#');
    put(g, 9, 9, '#');
    put(g, -1, 0, '#');
    expect(rowsOf(g)).toEqual(['    ', ' #  ', '    ']);
  });

  it('fills, outlines with cut corners, draws discs and lines', () => {
    const f = grid(3, 2);
    fill(f, 0, 0, 2, 1, 'g');
    expect(rowsOf(f)).toEqual(['ggg', 'ggg']);
    const b = grid(5, 4);
    box(b, 0, 0, 4, 3, 1, '#', 1);
    expect(rowsOf(b)).toEqual([' ### ', '#   #', '#   #', ' ### ']);
    const d = grid(5, 5);
    disc(d, 2, 2, 1, 'w');
    expect(rowsOf(d)).toEqual(['     ', '  w  ', ' www ', '  w  ', '     ']);
    const l = grid(4, 4);
    line(l, 0, 0, 3, 3, 'm');
    expect(rowsOf(l)).toEqual(['m   ', ' m  ', '  m ', '   m']);
  });
});

describe('PixelIcon', () => {
  const html = (rows: string[], label?: string) =>
    renderToStaticMarkup(createElement(PixelIcon, { rows, ...(label ? { label } : {}) }));

  it('draws one crisp square per painted pixel; spaces and unknown characters draw nothing', () => {
    const out = html(['#g ', ' ?m']);
    expect(out.match(/<rect /g)).toHaveLength(3);
    expect(out).toContain('shape-rendering="crispEdges"');
    expect(out).toContain('viewBox="-1 -1 5 4"');
  });

  it('is hidden from screen readers unless it has a label', () => {
    expect(html(['#'])).toContain('aria-hidden="true"');
    expect(html(['#'], 'A tent')).toContain('aria-label="A tent"');
  });
});
