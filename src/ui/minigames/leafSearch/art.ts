/**
 * Leaf Search's art in code (mock-ups `docs/mockups/dec6-evening/leaf-search.png`
 * and `beach-glass.png`, from `tools/dec6b.py`; the big leaves and stones,
 * `docs/mockups/dec7/leaf-search-big.png` and `beach-glass-big.png`, from
 * `dec7/tools/dec7.py`): the leaves and stones as one SVG path per color
 * (cached by shape), the floor's specks and twigs, the wet sand and its
 * foam, the mitten, the sea glass and the hand.
 */
import { seedRng, int, nextFloat } from '../../../engine/rng';
import {
  bigLeafRows,
  LEAF_ROWS,
  type BigLeafKind,
  type LeafKind,
} from '../../../minigames/leafSearch/shapes';
import { ellipseRows, lineCells } from '../shell/pixelShapes';
import { pxPath, type Px } from '../shell/pixelPlacement';
import { pixelRuns } from '../shell/pixelSprites';

/** Rows as one path per letter (sprite pixels). */
export function letterPaths(rows: readonly string[], flip = false): Record<string, string> {
  const by: Record<string, Px[]> = {};
  const letters = new Set(rows.join('').replace(/\./g, ''));
  const any = Object.fromEntries([...letters].map((ch) => [ch, ch]));
  for (const r of pixelRuns(rows, any, flip)) (by[r.ch] ??= []).push({ x: r.x, y: r.y, w: r.w });
  return Object.fromEntries(Object.entries(by).map(([ch, rects]) => [ch, pxPath(rects)]));
}

const leafCache = new Map<string, Record<string, string>>();
/** A leaf's paths ('a' the edge, 'b' the leaf, 'c' the stem), in sprite pixels. */
export function leafPaths(kind: LeafKind, flip: boolean): Record<string, string> {
  const key = `${kind}${flip ? 'f' : ''}`;
  let p = leafCache.get(key);
  if (!p) {
    p = letterPaths(LEAF_ROWS[kind], flip);
    leafCache.set(key, p);
  }
  return p;
}

const bigLeafCache = new Map<string, Record<string, string>>();
/**
 * A big leaf's paths, in scene units (53, section 16): 'a' the outline,
 * 'b' the leaf, 'l' its lighter half, 'v' the veins, 'm' the midrib and stem.
 */
export function bigLeafPaths(kind: BigLeafKind, turn: number): Record<string, string> {
  const key = `${kind}${turn}`;
  let p = bigLeafCache.get(key);
  if (!p) {
    p = letterPaths(bigLeafRows(kind, turn));
    bigLeafCache.set(key, p);
  }
  return p;
}

/**
 * A stone's look (the Dec 7 mock-up's): the shine's inset and size (shares
 * of the stone, less the inset), the crack's ends in from the corners, and
 * the specks kept in from the edge.
 */
const STONE = {
  shine: { x: 5, y: 3, w: 0.55, h: 0.5 },
  crack: { x0: 8, y0: 6, x1: 10, y1: 7 },
  specks: { n: 3, inX: 6, inY: 4 },
} as const;

const stoneCache = new Map<
  string,
  { body: Record<string, string>; shine: string; crack: string }
>();
/**
 * A stone's paths (the mock-up's): its ellipse ('f' fill, 'o' outline), the
 * lighter shine at its top-left (at `STONE.shine`'s inset), and a crack
 * line across some of them.
 */
export function stonePaths(w: number, h: number) {
  const key = `${w}x${h}`;
  let p = stoneCache.get(key);
  if (!p) {
    const S = STONE.shine;
    const C = STONE.crack;
    const sw = Math.max(2, Math.round(w * S.w) - S.x);
    const sh = Math.max(2, Math.round(h * S.h) - S.y);
    p = {
      body: letterPaths(ellipseRows(w, h)),
      shine: letterPaths(ellipseRows(sw, sh, { outline: false })).f ?? '',
      crack: pxPath(lineCells(C.x0, h - C.y0, w - C.x1, C.y1).map(([x, y]) => ({ x, y }))),
    };
    stoneCache.set(key, p);
  }
  return p;
}

/** Where the shine sits on a stone. */
export const STONE_SHINE_AT = { x: STONE.shine.x, y: STONE.shine.y } as const;

/** A few darker specks on a stone, seeded by its id (the same every time). */
export function stoneSpecks(w: number, h: number, id: number): string {
  const rng = seedRng(id * 13 + 1);
  const K = STONE.specks;
  const out: Px[] = [];
  for (let k = 0; k < K.n; k++)
    out.push({ x: int(rng, K.inX, w - 1 - K.inX), y: int(rng, K.inY, h - 1 - K.inY) });
  return pxPath(out);
}

/**
 * Litter on the floor (Claude's call): flat old leaves, or little pebbles,
 * that can't be moved. Each in one flat tone with no edge: darker than the
 * forest floor (the leaves you can move are lighter, with a dark edge), or
 * lighter than the wet sand (the stones are darker).
 */
export const LITTER = { leaves: 120, pebbles: 70 } as const;

/**
 * The floor's look, seeded: specks, twigs and flat old leaves (Leaf Search),
 * or specks and pebbles (Beach Glass). None of it moves: the floor reads as
 * covered, and the leaves (stones) you can move lie on top.
 */
export function floorSpecks(
  beach: boolean,
  seed: number,
): { light: string; dark: string; twigs: string; litter: string } {
  const rng = seedRng(seed * 31 + 7);
  const light: Px[] = [];
  const dark: Px[] = [];
  const litter: Px[] = [];
  if (beach) {
    for (let k = 0; k < LITTER.pebbles; k++) {
      const w = int(rng, 3, 6);
      const h = int(rng, 2, 4);
      const x = int(rng, 0, 316);
      const y = int(rng, 26, 200);
      for (const r of pixelRuns(ellipseRows(w, h), { f: 'f', o: 'o' }))
        litter.push({ x: x + r.x, y: y + r.y, w: r.w });
    }
  } else {
    const kinds = Object.keys(LEAF_ROWS) as LeafKind[];
    for (let k = 0; k < LITTER.leaves; k++) {
      const rows = LEAF_ROWS[kinds[int(rng, 0, kinds.length - 1)]!];
      const flip = nextFloat(rng) < 0.5;
      const x = int(rng, -8, 310);
      const y = int(rng, 18, 196);
      for (const r of pixelRuns(rows, { a: 'a', b: 'b', c: 'c' }, flip))
        litter.push({ x: x + r.x * 2, y: y + r.y * 2, w: r.w * 2, h: 2 });
    }
  }
  const count = beach ? 700 : 500;
  const lightShare = beach ? 0.6 : 0.3;
  for (let k = 0; k < count; k++) {
    const p = { x: int(rng, 0, 319), y: int(rng, 22, 205) };
    (nextFloat(rng) < lightShare ? light : dark).push(p);
  }
  const twigs: Px[] = [];
  if (!beach) {
    for (let k = 0; k < 18; k++) {
      const x = int(rng, 10, 299);
      const y = int(rng, 30, 195);
      for (const [cx, cy] of lineCells(x, y, x + int(rng, 8, 19), y + int(rng, -6, 5)))
        twigs.push({ x: cx, y: cy });
    }
  }
  return {
    light: pxPath(light),
    dark: pxPath(dark),
    twigs: pxPath(twigs),
    litter: pxPath(litter),
  };
}

/** The foam along the top of the wet sand: its wash (G8) and its edge (G9), `surge` lower. */
export function foamPaths(surge: number): { wash: string; edge: string } {
  const wash: Px[] = [];
  const edge: Px[] = [];
  for (let x = 0; x < 320; x++) {
    const y = 24 + Math.trunc(3 * Math.sin(x / 13)) + surge;
    wash.push({ x, y: 20, h: y - 20 });
    edge.push({ x, y });
  }
  return { wash: pxPath(wash), edge: pxPath(edge) };
}

/** The pointer while it holds a leaf or stone: a little grabbing hand (9 × 8). */
export const HAND = [
  '..aa.aa..',
  '.abbabba.',
  '.abbbbba.',
  'abbbbbbba',
  'abbbbbbba',
  '.abbbbba.',
  '..abbba..',
  '..aaaaa..',
];
