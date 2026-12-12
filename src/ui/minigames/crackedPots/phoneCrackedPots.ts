/**
 * Cracked Pots on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`), and the
 * bigger, easier pieces (64-touch-reworks.md, section 11):
 *
 * - **The box** takes all the room between the two pots, and the shards are
 *   laid out in it not overlapping: in rows, biggest first, the rows closing
 *   up by the shards' own shapes (`blanketLayout`). They keep their size,
 *   since they have to match the pot; if they can't all fit, the last ones
 *   go in at the bottom, overlapping as little as they can.
 * - **Picked by the shard's own pixels** (its mask), not its box; on no
 *   shard, the nearest within [12 px] (`pickShard`).
 * - The held shard is drawn [30 px] above the finger and lands where it's
 *   drawn (the component, with phone/pieces.ts).
 *
 * Plain numbers in scene units (a pot pixel is one). Computers keep
 * today's blanket.
 */
import type { CrackedPotsState, Shard } from '../../../minigames/crackedPots/logic';
import type { Box } from '../phone/layout';
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'crackedPots',
  onGame: [{ gesture: 'drag', does: 'move a shard' }],
};

type Point = { x: number; y: number };

/** A pot's pixels: which shard each is (−1: none). */
type PotMap = { width: number; map: ArrayLike<number> };

/**
 * A shard's outline down each of its columns: its topmost and lowest pixel
 * (none: the column is empty).
 */
function columnsOf(shard: Shard, pot: PotMap) {
  const top: number[] = [];
  const bottom: number[] = [];
  for (let x = 0; x < shard.w; x++) {
    let t = -1;
    let b = -1;
    for (let y = 0; y < shard.h; y++) {
      if (pot.map[(shard.y0 + y) * pot.width + shard.x0 + x] !== shard.id) continue;
      if (t < 0) t = y;
      b = y;
    }
    top.push(t);
    bottom.push(b);
  }
  return { top, bottom };
}

/** Biggest first: the most pixels, the tallest or the widest (then the game's order). */
const ORDERS: readonly ((a: Shard, b: Shard) => number)[] = [
  (a, b) => b.cells - a.cells || b.h - a.h || a.id - b.id,
  (a, b) => b.h - a.h || b.cells - a.cells || a.id - b.id,
  (a, b) => b.w - a.w || b.cells - a.cells || a.id - b.id,
];

/** One try, in one order: each shard's top-left (box-relative), and the pixels that overlap. */
function layOut(
  game: Pick<CrackedPotsState, 'shards' | 'pots'>,
  order: (a: Shard, b: Shard) => number,
  W: number,
  H: number,
  gap: number,
) {
  // The first free row down each column, and every pixel taken.
  const free = new Array<number>(W).fill(0);
  const taken = new Uint8Array(W * H);
  const at = new Map<number, Point>();
  let overlap = 0;
  for (const shard of [...game.shards].sort(order)) {
    const pot = game.pots[shard.pot];
    if (!pot) continue;
    const { top, bottom } = columnsOf(shard, pot);
    const mine = (x: number, y: number) =>
      pot.map[(shard.y0 + y) * pot.width + shard.x0 + x] === shard.id;
    /** How many of its pixels at (x, y) would lie on others'. */
    const over = (x: number, y: number) => {
      let n = 0;
      for (let c = 0; c < shard.w; c++)
        for (let r = top[c]!; r >= 0 && r <= bottom[c]!; r++)
          if (mine(c, r) && y + r < H && taken[(y + r) * W + x + c]) n++;
      return n;
    };
    let best: { x: number; y: number; over: number } | null = null;
    for (let x = 0; x + shard.w <= W; x++) {
      // As high as every column (and its neighbors within `gap`) allows.
      let y = 0;
      for (let c = 0; c < shard.w; c++) {
        if (top[c]! < 0) continue;
        for (let d = -gap; d <= gap; d++) {
          const col = x + c + d;
          if (col >= 0 && col < W) y = Math.max(y, free[col]! - top[c]!);
        }
      }
      if (y + shard.h <= H) {
        if (!best || best.over > 0 || y < best.y) best = { x, y, over: 0 };
      } else if (!best || best.over > 0) {
        // Past the bottom: in at the bottom, where it lies on the fewest pixels.
        const low = Math.max(0, H - shard.h);
        const n = over(x, low);
        if (!best || n < best.over) best = { x, y: low, over: n };
      }
    }
    const b = best ?? { x: 0, y: 0, over: 0 };
    overlap += b.over;
    for (let c = 0; c < shard.w; c++) {
      if (bottom[c]! < 0) continue;
      free[b.x + c] = Math.max(free[b.x + c]!, b.y + bottom[c]! + 1 + gap);
      for (let r = top[c]!; r <= bottom[c]!; r++)
        if (mine(c, r) && b.y + r < H) taken[(b.y + r) * W + b.x + c] = 1;
    }
    at.set(shard.id, { x: b.x, y: b.y });
  }
  return { at, overlap };
}

/**
 * Where each shard lies in the box (its top-left): biggest first, in rows
 * that close up by the shards' own shapes. Each goes as high as it can (then
 * as far left), `gap` from every other shard's pixels, so a shard can tuck
 * under a neighbor's curve. Their size stays (they have to match the pot).
 * One that can't fit any more goes in at the bottom where it lies on the
 * fewest pixels; of a few orders (most pixels, tallest, widest first), the
 * one that overlaps least.
 */
export function blanketLayout(
  game: Pick<CrackedPotsState, 'shards' | 'pots'>,
  box: Box,
  gap: number,
): Map<number, Point> {
  const W = Math.floor(box.w);
  const H = Math.floor(box.h);
  let best: ReturnType<typeof layOut> | null = null;
  for (const order of ORDERS) {
    const r = layOut(game, order, W, H, gap);
    if (!best || r.overlap < best.overlap) best = r;
    if (best.overlap === 0) break;
  }
  const at = new Map<number, Point>();
  for (const [id, p] of best?.at ?? []) at.set(id, { x: box.x + p.x, y: box.y + p.y });
  return at;
}

/** How many of the shards' pixels lie on another's where they're laid out (0: none overlap). */
export function overlapOf(
  game: Pick<CrackedPotsState, 'shards' | 'pots'>,
  at: ReadonlyMap<number, Point>,
): number {
  const seen = new Map<string, number>();
  let n = 0;
  for (const shard of game.shards) {
    const pot = game.pots[shard.pot];
    const p = at.get(shard.id);
    if (!pot || !p) continue;
    for (let y = 0; y < shard.h; y++)
      for (let x = 0; x < shard.w; x++) {
        if (pot.map[(shard.y0 + y) * pot.width + shard.x0 + x] !== shard.id) continue;
        const k = `${p.x + x},${p.y + y}`;
        if (seen.has(k)) n++;
        else seen.set(k, shard.id);
      }
  }
  return n;
}

/** The layout for a round, worked out once (the last few rounds kept). */
const laidCache = new Map<string, Map<number, Point>>();
export function blanketFor(
  key: string,
  game: Pick<CrackedPotsState, 'shards' | 'pots'>,
  box: Box,
  gap: number,
): Map<number, Point> {
  let laid = laidCache.get(key);
  if (!laid) {
    laid = blanketLayout(game, box, gap);
    laidCache.set(key, laid);
    for (const k of [...laidCache.keys()].slice(0, -4)) laidCache.delete(k);
  }
  return laid;
}

/** Whether a shard's own pixel is at (x, y) in its box (its pot's map). */
function onPixel(
  shard: Shard,
  pot: { width: number; map: ArrayLike<number> },
  x: number,
  y: number,
) {
  if (x < 0 || y < 0 || x >= shard.w || y >= shard.h) return false;
  return pot.map[(shard.y0 + y) * pot.width + (shard.x0 + x)] === shard.id;
}

/**
 * How far a point is from a shard's own pixels drawn at `at` (0 on one).
 * Only looks within `reach` of its box.
 */
export function fromShard(shard: Shard, pot: PotMap, at: Point, p: Point, reach: number): number {
  const lx = p.x - at.x;
  const ly = p.y - at.y;
  if (onPixel(shard, pot, Math.floor(lx), Math.floor(ly))) return 0;
  if (lx < -reach || ly < -reach || lx > shard.w + reach || ly > shard.h + reach) return Infinity;
  let best = Infinity;
  const x0 = Math.max(0, Math.floor(lx - reach));
  const x1 = Math.min(shard.w - 1, Math.ceil(lx + reach));
  const y0 = Math.max(0, Math.floor(ly - reach));
  const y1 = Math.min(shard.h - 1, Math.ceil(ly + reach));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!onPixel(shard, pot, x, y)) continue;
      // The pixel's nearest point to the finger.
      const dx = Math.max(x - lx, 0, lx - (x + 1));
      const dy = Math.max(y - ly, 0, ly - (y + 1));
      best = Math.min(best, Math.hypot(dx, dy));
    }
  }
  return best;
}

/**
 * The loose shard a finger at `p` picks: the topmost whose pixels it lands
 * on, else the nearest within `reach`. `posOf` is where each is drawn.
 */
export function pickShard(
  game: Pick<CrackedPotsState, 'shards' | 'pots'>,
  posOf: (shard: Shard) => Point,
  p: Point,
  reach: number,
): Shard | null {
  let best: { shard: Shard; far: number } | null = null;
  const loose = game.shards.filter((s) => !s.placed);
  // Topmost first: a later shard is drawn over an earlier one.
  for (let i = loose.length - 1; i >= 0; i--) {
    const shard = loose[i]!;
    const pot = game.pots[shard.pot];
    if (!pot) continue;
    const far = fromShard(shard, pot, posOf(shard), p, reach);
    if (far === 0) return shard;
    if (far <= reach && (!best || far < best.far)) best = { shard, far };
  }
  return best?.shard ?? null;
}
