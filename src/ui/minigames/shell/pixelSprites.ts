/**
 * Pixel sprites for the Dec 6 looks (50-gallery-mode-fixes-and-new-looks.md,
 * section 10): rows of letters, one a pixel, with a palette per letter, as the
 * mock-ups' Python draws them (`tools/art/dec6/`). `PixelSprite` draws them as
 * crisp SVG rects, so a hiker can be any color without tinting a PNG.
 */
import { LCD_GREENS } from '../../../minigames/palette';

/** Letter → color; a letter with no color (and '.') is clear. */
export type PixelColors = Readonly<Record<string, string | undefined>>;

export interface PixelArt {
  rows: readonly string[];
  /** Where the mock-ups' (x, y) is inside the rows. */
  ox: number;
  oy: number;
}

/** One rect per run of the same letter on a row. */
export interface PixelRun {
  x: number;
  y: number;
  w: number;
  ch: string;
}

/** The rows as runs (mirrored when `flip`), skipping clear pixels. */
export function pixelRuns(rows: readonly string[], colors: PixelColors, flip = false): PixelRun[] {
  const out: PixelRun[] = [];
  rows.forEach((row0, y) => {
    const row = flip ? [...row0].reverse().join('') : row0;
    let x = 0;
    while (x < row.length) {
      const ch = row[x]!;
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (colors[ch]) out.push({ x, y, w: end - x, ch });
      x = end;
    }
  });
  return out;
}

/** The mock-ups' skin. */
export const SKIN = '#E8C9A0';

/** The chunky hiker's palette in a hiker's color: outline, color, skin, pack, legs. */
export const hikerColors = (color: string): PixelColors => ({
  o: LCD_GREENS[1],
  c: color,
  s: SKIN,
  p: LCD_GREENS[3],
  l: LCD_GREENS[2],
});

/**
 * The mock-ups' chunky 14 × 30 hiker (`hd.py`'s `hiker()`), with their pack
 * and arm: 18 × 34 in all. Its (x, y) is the mock-ups': the hat brim's left
 * edge, 3 pixels in from the pack and 3 below the hat's top.
 */
export const CHUNKY_HIKER: Readonly<Record<'armUp' | 'armDown', PixelArt>> = {
  armUp: {
    ox: 3,
    oy: 3,
    rows: [
      '.......cccccc.....',
      '.......cccccc.....',
      '.......cccccc.....',
      '......oooooooo....',
      '......oooooooo....',
      '.......oooooo..sss',
      '......osssssso.sss',
      '......osssssso.sss',
      '......osossoso.ccc',
      '......osssssso.ccc',
      '......osssssso.ccc',
      '......osssssso.ccc',
      '.......oooooo..ccc',
      '.....ooooooooooccc',
      '.ooooccccccccccccc',
      'opppocccccccccco..',
      'opppocccccccccco..',
      'opppocccccccccco..',
      'opppocccccccccco..',
      'opppocccccccccco..',
      'opppocccccccccco..',
      'opppocccccccccco..',
      '.oooocccccccccco..',
      '....occcccccccco..',
      '.....oooooooooo...',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '.....oooo..oooo...',
      '.....oooo..oooo...',
    ],
  },
  armDown: {
    ox: 3,
    oy: 3,
    rows: [
      '.......cccccc.....',
      '.......cccccc.....',
      '.......cccccc.....',
      '......oooooooo....',
      '......oooooooo....',
      '.......oooooo.....',
      '......osssssso....',
      '......osssssso....',
      '......osossoso....',
      '......osssssso....',
      '......osssssso....',
      '......osssssso....',
      '.......oooooo.....',
      '.....oooooooooo...',
      '.oooocccccccccco..',
      'opppoccccccccccccc',
      'opppoccccccccccccc',
      'opppoccccccccccccc',
      'opppoccccccccccccc',
      'opppoccccccccccccc',
      'opppoccccccccccccc',
      'opppoccccccccccccc',
      '.ooooccccccccccccc',
      '....occcccccccco..',
      '.....oooooooooo...',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '......lll..lll....',
      '.....oooo..oooo...',
      '.....oooo..oooo...',
    ],
  },
};
