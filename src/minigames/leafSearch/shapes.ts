/**
 * Leaf Search's shapes (52-gallery-dodge-biome-games-and-muffin.md, section
 * 4.1; the mock-ups' `tools/dec6b.py`): the three small leaves (Leaf Raker's
 * and Pile Jump's, and the floor's litter), the mitten and the sea glass,
 * as rows of letters, one a pixel; and the big leaves the board is covered
 * with (53-dec-7-fixes-games-and-dodge-weather.md, section 16; the
 * mock-ups' `docs/mockups/dec7/tools/dec7.py`), one a scene unit. The logic
 * tests the same rows as are drawn for what covers what.
 */
import { BALANCE } from '../../config/balance';

const LS = BALANCE.minigames.leafSearch;

/** Scene units a pixel for the small leaves. */
export const SCALE = 2;

/** Scene units a pixel for the mittens and sea glass: 3× (53, section 16). */
export const THING_SCALE = LS.thingScale;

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

/** The rows' size in scene units, at `scale` units a pixel. */
export const rowsSize = (rows: readonly string[], scale = SCALE): { w: number; h: number } => ({
  w: Math.max(...rows.map((r) => r.length)) * scale,
  h: rows.length * scale,
});

/** Whether the rows have a pixel at (col, row), mirrored when `flip`. */
export function rowsHave(rows: readonly string[], col: number, row: number, flip = false): boolean {
  const r = rows[row];
  if (r === undefined || col < 0 || col >= r.length) return false;
  const ch = flip ? r[r.length - 1 - col] : r[col];
  return ch !== undefined && ch !== '.';
}

// ── The big leaves (53, section 16) ───────────────────────────────────────

/** An almond leaf, one with a bite out of its edge, or a maple. */
export type BigLeafKind = 'almond' | 'nibbled' | 'maple';

export const BIG_LEAF_KINDS: readonly BigLeafKind[] = ['almond', 'nibbled', 'maple'];

/**
 * The mock-up's drawing (`dec7.py`'s `big_leaf` and `maple`): an almond's
 * half-width for its length, its stem past the blade, the side veins and
 * the bite; a maple's points and the notch at its stem. Art, not balance.
 */
const ART = {
  almond: { halfWide: 0.42, curve: 0.8, stem: 6, tipGap: 2, veins: 3, veinRun: 0.1, veinOut: 0.6 },
  bite: { at: 0.12, half: 0.12, keep: 0.55 },
  maple: { points: 0.38, teeth: 0.08, notch: 0.35, notchKeep: 0.55, vein: 1.15, stem: 1.3 },
} as const;

/** The pixels of a line (Bresenham), whole units. */
function cells(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const ex = Math.round(x1);
  const ey = Math.round(y1);
  const dx = Math.abs(ex - x);
  const dy = -Math.abs(ey - y);
  const sx = x < ex ? 1 : -1;
  const sy = y < ey ? 1 : -1;
  let err = dx + dy;
  const out: [number, number][] = [];
  for (;;) {
    out.push([x, y]);
    if (x === ex && y === ey) return out;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

/** Whether a point on a leaf (along it `u`, across it `v`, from its middle) is on its blade. */
function onBlade(kind: BigLeafKind, u: number, v: number): boolean {
  if (kind === 'maple') {
    // Five points, the top one up; the stem's notch at the bottom.
    const M = ART.maple;
    const r = LS.leaf.across / 2;
    const a = Math.atan2(v, u);
    let k =
      1 + M.points * Math.cos(5 * (a + Math.PI / 2)) + M.teeth * Math.cos(15 * (a + Math.PI / 2));
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < M.notch)
      k *= M.notchKeep;
    return Math.hypot(u, v) <= r * k;
  }
  // An almond: the stem end toward −u, the tip toward +u.
  const A = ART.almond;
  const L = LS.leaf.long;
  if (u < -L / 2 || u > L / 2) return false;
  let most = L * A.halfWide * Math.sin((Math.PI * (u + L / 2)) / L) ** A.curve;
  const B = ART.bite;
  if (kind === 'nibbled' && v > 0 && Math.abs(u - L * B.at) < L * B.half) most *= B.keep;
  return Math.abs(v) <= most;
}

/** The veins (`v`) and the midrib and stem (`m`): lines along the leaf, as (u, v) ends, and how wide. */
function linesOf(
  kind: BigLeafKind,
): { ch: 'v' | 'm'; from: number[]; to: number[]; wide: number }[] {
  if (kind === 'maple') {
    const M = ART.maple;
    const r = LS.leaf.across / 2;
    const veins = [0, 1, 2, 3, 4].map((j) => {
      const a = -Math.PI / 2 + (2 * Math.PI * j) / 5;
      return {
        ch: 'v' as const,
        from: [0, 0],
        to: [r * M.vein * Math.cos(a), r * M.vein * Math.sin(a)],
        wide: 1,
      };
    });
    return [...veins, { ch: 'm', from: [0, 0], to: [0, r * M.stem], wide: 2 }];
  }
  const A = ART.almond;
  const L = LS.leaf.long;
  const W = L * A.halfWide;
  const out: { ch: 'v' | 'm'; from: number[]; to: number[]; wide: number }[] = [];
  for (let k = 1; k <= A.veins; k++) {
    const x = -L / 2 + (L * k) / (A.veins + 1);
    for (const side of [-1, 1])
      out.push({ ch: 'v', from: [x, 0], to: [x + L * A.veinRun, side * W * A.veinOut], wide: 1 });
  }
  out.push({ ch: 'm', from: [-L / 2 - A.stem, 0], to: [L / 2 - A.tipGap, 0], wide: 1 });
  return out;
}

const bigCache = new Map<string, readonly string[]>();

/**
 * A big leaf's rows, one letter a scene unit, lying `turn` of
 * `leaf.turns` ways round: 'a' the dark outline, 'b' the leaf, 'l' its
 * lighter half (almonds), 'v' the side veins, 'm' the midrib and the stem.
 * Trimmed to the leaf; pure, and the same every time.
 */
export function bigLeafRows(kind: BigLeafKind, turn: number): readonly string[] {
  const n = LS.leaf.turns;
  const t = ((Math.round(turn) % n) + n) % n;
  const key = `${kind}${t}`;
  const done = bigCache.get(key);
  if (done) return done;
  const angle = (2 * Math.PI * t) / n;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const R =
    Math.ceil(
      kind === 'maple'
        ? (LS.leaf.across / 2) * (1 + ART.maple.points + ART.maple.teeth)
        : LS.leaf.long / 2 + ART.almond.stem,
    ) + 2;
  const size = 2 * R + 1;
  // A pixel (i, j) is (i − R, j − R) from the leaf's middle; turned back, along it and across it.
  const blade = (i: number, j: number) => {
    const x = i - R;
    const y = j - R;
    return i >= 0 && j >= 0 && i < size && j < size && onBlade(kind, x * c + y * s, -x * s + y * c);
  };
  const grid: string[][] = [];
  for (let j = 0; j < size; j++) {
    const row: string[] = [];
    for (let i = 0; i < size; i++) {
      if (!blade(i, j)) {
        row.push('.');
        continue;
      }
      const edge = !blade(i - 1, j) || !blade(i + 1, j) || !blade(i, j - 1) || !blade(i, j + 1);
      const x = i - R;
      const y = j - R;
      const across = -x * s + y * c;
      row.push(edge ? 'a' : kind !== 'maple' && across < 0 ? 'l' : 'b');
    }
    grid.push(row);
  }
  // The lines, turned: veins only inside the blade, the midrib and stem over everything.
  const turned = (p: readonly number[]) => [R + p[0]! * c - p[1]! * s, R + p[0]! * s + p[1]! * c];
  for (const line of linesOf(kind)) {
    const [x0, y0] = turned(line.from);
    const [x1, y1] = turned(line.to);
    const steep = Math.abs(y1! - y0!) > Math.abs(x1! - x0!);
    for (let w = 0; w < line.wide; w++) {
      const ox = steep ? w : 0;
      const oy = steep ? 0 : w;
      for (const [x, y] of cells(x0! + ox, y0! + oy, x1! + ox, y1! + oy)) {
        const ch = grid[y]?.[x];
        if (ch === undefined) continue;
        if (line.ch === 'm' || ch === 'b' || ch === 'l') grid[y]![x] = line.ch;
      }
    }
  }
  // Trimmed to what's drawn.
  const used = (row: readonly string[]) => row.some((ch) => ch !== '.');
  const top = grid.findIndex(used);
  const bottom = grid.length - 1 - [...grid].reverse().findIndex(used);
  let left = size;
  let right = -1;
  for (const row of grid) {
    for (let i = 0; i < size; i++) {
      if (row[i] === '.') continue;
      left = Math.min(left, i);
      right = Math.max(right, i);
    }
  }
  const rows = grid.slice(top, bottom + 1).map((row) => row.slice(left, right + 1).join(''));
  bigCache.set(key, rows);
  return rows;
}
