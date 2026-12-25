/**
 * Sort Resource's pictures (89-co-op-games.md, sections 3.2 and 3.4), from
 * Wyatt's prototype (`SR_SPRITES` and `SR_TOOL_ART` in sort.js): the five
 * kinds at 12 × 12, in the item colors, and the four tools at 24 pixels long
 * in the greens.
 */
import { g } from '../../../../minigames/greens';
import type {
  Kind,
  Mark,
  ThingColor,
  Tool,
} from '../../../../minigames/coopGames/sortResource/words';
import type { PixelColors } from '../../shell/pixelSprites';

/** The bright item colors: the one thing here that isn't green. */
export const THING_HEX: Readonly<Record<ThingColor, string>> = {
  red: '#cf4a3c',
  blue: '#4c7cc4',
  yellow: '#e6c13d',
  white: '#efeee4',
  purple: '#8b5cb8',
};

const KINDS_ART: Readonly<Record<Kind, readonly string[]>> = {
  mushroom: [
    '....KKKK....',
    '..KKCCCCKK..',
    '.KCCCCCCCCK.',
    'KCCCCCCCCCCK',
    'KCCCCCCCCCCK',
    'KDDDDDDDDDDK',
    '.KKKWWWWKKK.',
    '....KWWK....',
    '....KWWK....',
    '....KWWK....',
    '...KWWWWK...',
    '....KKKK....',
  ],
  berry: [
    '......GG....',
    '.....GGK....',
    '...KKKKKK...',
    '..KCCKKCCK..',
    '.KCLCCKCLCK.',
    '.KCCCCKCCCK.',
    '.KKCCKKKCCK.',
    '..KKKCCCKK..',
    '...KCLCCK...',
    '...KCCCCK...',
    '....KCCK....',
    '.....KK.....',
  ],
  flower: [
    '....KKKK....',
    '...KCCCCK...',
    '.KKKCCCCKKK.',
    'KCCCKCCKCCCK',
    'KCCCKYYKCCCK',
    '.KKKYYYYKKK.',
    '.KCCKYYKCCK.',
    'KCCCCKKCCCCK',
    '.KKKKGGKKKK.',
    '.....GG.....',
    '....GGG.....',
    '.....GG.....',
  ],
  leaf: [
    '......K.....',
    '.....KCK....',
    '....KCDCK...',
    '...KCCDCCK..',
    '..KDCCDCCDK.',
    '.KCCDCDCDCCK',
    '.KCCCDDDCCCK',
    '.KDCCCDCCCDK',
    '..KDCCDCCDK.',
    '...KKCDCKK..',
    '.....KBK....',
    '......B.....',
  ],
  feather: [
    '.........KKK',
    '........KCCK',
    '.......KCCQK',
    '......KCKQCK',
    '.....KCCQCK.',
    '....KCCQCCK.',
    '...KCKQCCK..',
    '...KCQCCK...',
    '..KCQCCK....',
    '..KQKKK.....',
    '.KQK........',
    'KQK.........',
  ],
};

const mix = (hex: string, other: string, t: number): string => {
  const at = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(at(hex, i) + (at(other, i) - at(hex, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

/** A kind's rows with its marking: spots of a lighter color, or darker stripes. */
export function thingRows(kind: Kind, mark: Mark): string[] {
  return KINDS_ART[kind].map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== 'C') return ch;
        if (mark === 'spotted' && (x * 7 + y * 3) % 5 === 0) return 'S';
        return mark === 'striped' && y % 3 === 1 ? 'D' : ch;
      })
      .join(''),
  );
}

export function thingColors(color: ThingColor): PixelColors {
  const base = THING_HEX[color];
  const white = color === 'white';
  return {
    K: g(1),
    C: base,
    D: mix(base, '#000000', 0.32),
    L: mix(base, '#ffffff', 0.55),
    S: white ? '#9c9a8c' : mix(base, '#ffffff', 0.75),
    W: '#efeee4',
    G: '#4f8a3c',
    B: '#6b4a2a',
    Q: white ? '#a9a593' : '#f3f1e6',
    Y: color === 'yellow' ? '#8a5a2b' : '#e6c13d',
  };
}

/** The tools at full size (3.9): 24 pixels long, lying on their shelves. */
export const TOOL_ART: Readonly<Record<Tool, readonly string[]>> = {
  pipette: [
    '..KKKK..................',
    '.KMMMMK.................',
    'KMLMMMMKKKKKKKKKKKKK....',
    'KMMMMMMKWWWWWWWWWWWWKK..',
    'KMMMMMMKPPPPPPPPWWWWWWKK',
    'KMMMMMMKWWWWWWWWWWWWKK..',
    'KDMMMMMKKKKKKKKKKKKK....',
    '.KDDDDK.................',
    '..KKKK..................',
  ],
  glass: [
    '...KKKKKK...............',
    '..KWWWWWWK..............',
    '.KWWLLWWWWK.............',
    'KWWLWWWWWWWK............',
    'KWWWWWWWWWWKKKKKKKKKKKK.',
    'KWWWWWWWWWWKMMMMMMMMMMMK',
    'KWWWWWWWWWWKDDDDDDDDDDDK',
    'KWWWWWWWWWWKKKKKKKKKKKK.',
    '.KWWWWWWWWK.............',
    '..KWWWWWWK..............',
    '...KKKKKK...............',
  ],
  lamp: [
    '..............KKKKKKK...',
    'KKKKKKKKKKKKKKKMMMMMKK..',
    'KDDDDDDDDDDDDDKMPPPPPK.L',
    'KDMDMDMDMDDWDDKMPPPPPKL.',
    'KDDDDDDDDDDDDDKMPPPPPK.L',
    'KKKKKKKKKKKKKKKMMMMMKK..',
    '..............KKKKKKK...',
  ],
  scale: [
    '....KKKKKKKKKKKKKKKK....',
    '....KLLLLLLLLLLLLLLK....',
    '....KKKKKKKKKKKKKKKK....',
    '........KK....KK........',
    '..KKKKKKKKKKKKKKKKKKKK..',
    '..KMMMMMMKKKKKKMMMMMMK..',
    '..KMMMMMKWWWWWWKMMMMMK..',
    '..KMMMMMKWWKWWWKMMMMMK..',
    '..KMMMMMKWWWKWWKMMMMMK..',
    '..KMMMMMMKKKKKKMMMMMMK..',
    '..KKKKKKKKKKKKKKKKKKKK..',
  ],
};
/** The greens, with the pipette's and the lamp's purple. */
export const TOOL_COLORS: PixelColors = {
  K: g(1),
  W: g(9),
  L: g(7),
  M: g(5),
  D: g(3),
  P: THING_HEX.purple,
};
