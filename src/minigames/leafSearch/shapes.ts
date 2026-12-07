/**
 * Leaf Search's shapes (52-gallery-dodge-biome-games-and-muffin.md, section
 * 4.1; the mock-ups' `tools/dec6b.py`): the three leaves, the mitten and
 * the sea glass, as rows of letters, one a pixel. They're drawn at 2 scene
 * units a pixel, and the logic tests the same rows for what covers what.
 */

/** Scene units a pixel for the leaves and the things. */
export const SCALE = 2;

export type LeafKind = 'maple' | 'oak' | 'long';

/** Leaves: 'a' the edge, 'b' the leaf, 'c' the stem. */
export const LEAF_ROWS: Readonly<Record<LeafKind, readonly string[]>> = {
  maple: [
    '....a....',
    '.a.aba.a.',
    '.abbbbba.',
    'aabbbbbaa',
    '.abbbbba.',
    'aabbbbbaa',
    '..abbba..',
    '...aca...',
    '....c....',
  ],
  oak: [
    '..aa.aa..',
    '.abbabba.',
    'abbbbbbba',
    '.abbbbba.',
    'abbbbbbba',
    '.abbbbba.',
    '..abbba..',
    '...aca...',
    '....c....',
  ],
  long: [
    '...aa...',
    '..abba..',
    '.abbbba.',
    '.abbbba.',
    'abbbbbba',
    '.abbbba.',
    '.abbbba.',
    '..abba..',
    '...ac...',
    '....c...',
  ],
};

export const LEAF_KINDS: readonly LeafKind[] = ['maple', 'oak', 'long'];

/** The mitten: 'a' the outline, 'b' the hiker's color, 'c' the cuff. */
export const MITTEN_ROWS: readonly string[] = [
  '.aaa....',
  'abbba.aa',
  'abbbbaba',
  'abbbbbba',
  'abbbbbba',
  '.abbbba.',
  '.acccca.',
  '.aaaaaa.',
];

/**
 * A decoy's gray glove: the mitten's size, with fingers ('a' the outline,
 * 'b' the glove, 'c' the cuff).
 */
export const GLOVE_ROWS: readonly string[] = [
  '.a.a.a..',
  'abababaa',
  'abbbbaba',
  'abbbbbba',
  'abbbbbba',
  '.abbbba.',
  '.acccca.',
  '.aaaaaa.',
];

/** Two pieces of sea glass: 'a' the outline, 'b' the hiker's color, 'w' the shine. */
export const GLASS_ROWS: readonly (readonly string[])[] = [
  ['..aaaa..', '.abbbbaa', 'abwbbbba', 'abbbbbba', '.abbbbba', '.aabbba.', '...aaa..'],
  ['.aaa....', 'abbbaa..', 'abwbbbaa', 'abbbbbba', '.abbbbba', '..aabbba', '....aaa.'],
];

/** A thing's rows: the mitten (a decoy's glove), or one of the sea glass shapes. */
export const thingRows = (
  skin: 'leaves' | 'beachGlass',
  shape: number,
  decoy = false,
): readonly string[] =>
  skin === 'beachGlass' ? GLASS_ROWS[shape % GLASS_ROWS.length]! : decoy ? GLOVE_ROWS : MITTEN_ROWS;

/** The rows' size in scene units. */
export const rowsSize = (rows: readonly string[]): { w: number; h: number } => ({
  w: Math.max(...rows.map((r) => r.length)) * SCALE,
  h: rows.length * SCALE,
});

/** Whether the rows have a pixel at (col, row), mirrored when `flip`. */
export function rowsHave(rows: readonly string[], col: number, row: number, flip = false): boolean {
  const r = rows[row];
  if (r === undefined || col < 0 || col >= r.length) return false;
  const ch = flip ? r[r.length - 1 - col] : r[col];
  return ch !== undefined && ch !== '.';
}
