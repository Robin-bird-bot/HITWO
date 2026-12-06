/**
 * The mock-ups' pixel shapes in code (50-gallery-mode-fixes-and-new-looks.md,
 * section 10): the same pixels `tools/art/dec6/px.py` draws (these rows are
 * its output), cached so a sprite can skip drawing them again.
 */
import { describe, expect, it } from 'vitest';
import {
  ellipseRows,
  lineCells,
  pixelDigits,
  pixelDigitsWidth,
  pixelDither,
  pixelEllipse,
  pixelRRect,
  ringRows,
  rrectRows,
} from './pixelShapes';

describe('pixel shapes', () => {
  it('a rounded rect: pixel corners, the outline where a neighbour is out', () => {
    expect(pixelRRect(10, 10, 2).rows).toEqual([
      '.oooooooo.',
      'offffffffo',
      'offffffffo',
      'offffffffo',
      'offffffffo',
      'offffffffo',
      'offffffffo',
      'offffffffo',
      'offffffffo',
      '.oooooooo.',
    ]);
    expect(pixelRRect(6, 7, 1, false).rows).toEqual([
      '.oooo.',
      'o....o',
      'o....o',
      'o....o',
      'o....o',
      'o....o',
      '.oooo.',
    ]);
  });

  it('an ellipse', () => {
    expect(pixelEllipse(15, 15).rows).toEqual([
      '.....ooooo.....',
      '...oofffffoo...',
      '..offfffffffo..',
      '.offfffffffffo.',
      '.offfffffffffo.',
      'offfffffffffffo',
      'offfffffffffffo',
      'offfffffffffffo',
      'offfffffffffffo',
      'offfffffffffffo',
      '.offfffffffffo.',
      '.offfffffffffo.',
      '..offfffffffo..',
      '...oofffffoo...',
      '.....ooooo.....',
    ]);
  });

  it('digits, small and big, one pixel apart', () => {
    expect(pixelDigits('10').rows).toEqual(['.d..ddd', 'dd..d.d', '.d..d.d', '.d..d.d', 'ddd.ddd']);
    expect(pixelDigits('7', true).rows).toEqual([
      'ddddd',
      '....d',
      '...d.',
      '..d..',
      '.d...',
      '.d...',
      '.d...',
    ]);
    expect(pixelDigitsWidth('10')).toBe(7);
    expect(pixelDigitsWidth('7', true, 2)).toBe(10);
  });

  it('dithering, and the same shape is the same object', () => {
    expect(pixelDither(5, 1).rows).toEqual(['f.f.f']);
    expect(pixelRRect(46, 32, 3)).toBe(pixelRRect(46, 32, 3));
    expect(pixelEllipse(93, 47, false)).toBe(pixelEllipse(93, 47, false));
  });
});

describe('the bare-rows helpers, as px.py draws them', () => {
  it('a rounded rect: the key bubble (16 × 16, corners of 3)', () => {
    expect(rrectRows(16, 16, 3)).toEqual([
      '..oooooooooooo..',
      '.offffffffffffo.',
      ...Array.from({ length: 12 }, () => 'offffffffffffffo'),
      '.offffffffffffo.',
      '..oooooooooooo..',
    ]);
  });

  it('an ellipse: the log’s end (13 × 15), and a filled shadow (17 × 5)', () => {
    expect(ellipseRows(13, 15)).toEqual([
      '....ooooo....',
      '...offfffo...',
      '..offfffffo..',
      '.offfffffffo.',
      '.offfffffffo.',
      ...Array.from({ length: 5 }, () => 'offfffffffffo'),
      '.offfffffffo.',
      '.offfffffffo.',
      '..offfffffo..',
      '...offfffo...',
      '....ooooo....',
    ]);
    expect(ellipseRows(17, 5, { outline: false })).toEqual([
      '...fffffffffff...',
      '.fffffffffffffff.',
      'fffffffffffffffff',
      '.fffffffffffffff.',
      '...fffffffffff...',
    ]);
  });

  it('the rows are the cached shapes’ own', () => {
    expect(rrectRows(16, 16, 3)).toBe(pixelRRect(16, 16, 3).rows);
    expect(ellipseRows(17, 5, { outline: false })).toBe(pixelEllipse(17, 5, true, false).rows);
  });

  it('a ring: the outline of radius 10 round its middle pixel', () => {
    const ring = ringRows(10);
    expect(ring).toHaveLength(21);
    expect(ring[0]).toBe('.......ooooooo.......');
    expect(ring[1]).toBe('.....oo.......oo.....');
    expect(ring[10]).toBe('o...................o');
    expect(ring[20]).toBe(ring[0]);
    expect(ring.join('')).not.toContain('f');
  });

  it('a line: Bresenham, ends included', () => {
    expect(lineCells(0, 0, 3, 1)).toEqual([
      [0, 0],
      [1, 0],
      [2, 1],
      [3, 1],
    ]);
    expect(lineCells(2, 2, 2, 2)).toEqual([[2, 2]]);
  });
});
