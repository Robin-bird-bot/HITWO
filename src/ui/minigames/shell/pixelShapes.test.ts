/**
 * The mock-ups' pixel shapes in code (50-gallery-mode-fixes-and-new-looks.md,
 * section 10): the same pixels `tools/art/dec6/px.py` draws (these rows are
 * its output), cached so a sprite can skip drawing them again.
 */
import { describe, expect, it } from 'vitest';
import {
  pixelDigits,
  pixelDigitsWidth,
  pixelDither,
  pixelEllipse,
  pixelRRect,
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
