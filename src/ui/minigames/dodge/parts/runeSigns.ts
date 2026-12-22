/**
 * The signs on the Woods Monster's rune circles
 * (docs/design/82-woods-monster-citro-tub-and-fixes.md, section 1.4): a
 * vortex for purple, an X for red, a star for yellow, a star with arrows
 * pointing in for orange, and footprints for blue. Pixel art, one pixel per
 * scene unit (`#` is a pixel), drawn into the circle in its own color.
 */
import type { RuneColor } from '../../../../minigames/dodge/attacks/monster';

export const RUNE_SIGNS: Readonly<Record<RuneColor, readonly string[]>> = {
  purple: [
    '....####.....',
    '..###..###...',
    '.##......##..',
    '##..####..##.',
    '#..##..##..#.',
    '#..#....#..#.',
    '#..#..#.##..#',
    '#..####.##.##',
    '##......#..#.',
    '.##....##..#.',
    '..######..##.',
    '.........##..',
    '........##...',
    '.....####....',
  ],
  red: [
    '##.......##',
    '###.....###',
    '.###...###.',
    '..###.###..',
    '...#####...',
    '....###....',
    '...#####...',
    '..###.###..',
    '.###...###.',
    '###.....###',
    '##.......##',
  ],
  yellow: [
    '......#......',
    '......#......',
    '......#......',
    '.....###.....',
    '.....###.....',
    '....#####....',
    '#############',
    '....#####....',
    '.....###.....',
    '.....###.....',
    '......#......',
    '......#......',
    '......#......',
  ],
  orange: [
    '....#####....',
    '.....###.....',
    '......#......',
    '.............',
    '#.....#.....#',
    '##...###...##',
    '###.#####.###',
    '##...###...##',
    '#.....#.....#',
    '.............',
    '......#......',
    '.....###.....',
    '....#####....',
  ],
  blue: [
    '.##........',
    '####.......',
    '####.......',
    '####.......',
    '.##........',
    '...........',
    '.##.....##.',
    '.##....####',
    '.......####',
    '.......####',
    '........##.',
    '...........',
    '........##.',
    '........##.',
  ],
};

/** A grid turned a quarter clockwise. */
export const quarterTurn = (rows: readonly string[]): string[] =>
  Array.from({ length: rows[0]?.length ?? 0 }, (_, x) =>
    rows.map((_, y) => rows[rows.length - 1 - y]![x]).join(''),
  );

/** A grid turned this many quarters. */
export function turned(rows: readonly string[], quarters: number): readonly string[] {
  let out = rows;
  for (let k = 0; k < ((quarters % 4) + 4) % 4; k++) out = quarterTurn(out);
  return out;
}

/**
 * A sign as one SVG path of pixel rects (each row's runs), its middle at
 * (cx, cy), kept on whole pixels of its own grid.
 */
export function signPath(rows: readonly string[], cx: number, cy: number): string {
  const x0 = cx - (rows[0]?.length ?? 0) / 2;
  const y0 = cy - rows.length / 2;
  return rows
    .flatMap((row, y) =>
      [...row.matchAll(/#+/g)].map(
        (run) =>
          `M${(x0 + run.index).toFixed(2)} ${(y0 + y).toFixed(2)}h${run[0].length}v1h-${run[0].length}z`,
      ),
    )
    .join('');
}
