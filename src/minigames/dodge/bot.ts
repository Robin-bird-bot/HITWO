/**
 * Dodge's demo bot (docs/design/20-challenge-popup.md, section 7; the
 * prototype's version, generalized): every [0.12–0.22 s] it looks a moment
 * ahead (the game stepped on with the sprite standing still), scores spots
 * in the box by how near every hit shape is, and steers to the safest one
 * near it. Now and then it hesitates, so the demo shows hits too.
 *
 * On the sand floor (52-gallery-dodge-biome-games-and-muffin.md, section 2)
 * it would rather not stand on sand, and it goes around sand on its way
 * when it can (sand.ts); snow's snow patches the same
 * (53-dec-7-fixes-games-and-dodge-weather.md, section 9.3). In a heat wave
 * it likes a sun spot (9.4), and in the wind it leans into the gusts (9.2).
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { edges, SPRITE_HALF, type Box } from './geometry';
import { blocksNow, effectiveBox, hitShapes, liveShapes, step, type DodgeState } from './logic';
import { onSandAt, sandWaypoint } from './sand';
import { touches, type Point, type Shape } from './shapes';
import type { Part } from './types';
import { spotAt, windPush } from './weather';

const D = BALANCE.minigames.dodge;

/**
 * Where the Woods Monster's fire leaves room now: the middle of every column
 * with no flame (76, section 9.1). A narrow column can fall between the
 * bot's usual spots, so it tries these too.
 */
export function fireGaps(parts: readonly Part[], box: Box): number[] {
  const flames = parts.flatMap((p) => (p.kind === 'flame' ? [p] : []));
  if (!flames.length) return [];
  const n = Math.round(D.fire.width / flames[0]!.uw);
  const burning = new Set(flames.map((p) => Math.round(p.u * n - 0.5)));
  const e = edges(box);
  return Array.from({ length: n }, (_, c) => c)
    .filter((c) => !burning.has(c))
    .map((c) => e.left + ((c + 0.5) * box.w) / n);
}

/** Whether the straight way from `a` to `b` runs through any of these shapes (past its first few units). */
function through(shapes: readonly Shape[], a: Point, b: Point): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  for (let k = 4; k <= d; k += 3) {
    const q = { x: a.x + ((b.x - a.x) * k) / d, y: a.y + ((b.y - a.y) * k) / d };
    if (shapes.some((sh) => touches(sh, q, D.hitRadius + 1))) return true;
  }
  return false;
}

/** The cells that slow the sprite: the sand, or snow's snow patches (never both). */
const slowCells = (s: DodgeState): readonly number[] => s.sand ?? s.snowCells ?? [];

/**
 * Leaning into the wind (53, section 9.2): the way to go, as a speed, less
 * the gust's push, as an input (up to length 1).
 */
function lean(s: DodgeState, way: Point): Point {
  const push = windPush(s);
  if (!push.x && !push.y) return way;
  const top = D.moveSpeed;
  const k = D.weather.wind.botLean;
  const v = { x: way.x * top - push.x * k, y: way.y * top - push.y * k };
  const len = Math.hypot(v.x, v.y) / top;
  return len > 1 ? { x: v.x / top / len, y: v.y / top / len } : { x: v.x / top, y: v.y / top };
}

type Memory = { at?: number; target?: Point; idleUntil?: number } & Record<string, unknown>;

/** How near a shape is to a point (0 inside, then in steps of 3 units up to 18). */
function nearness(shape: Shape, p: Point): number {
  for (let r = 0; r <= 18; r += 3) if (touches(shape, p, r)) return r;
  return 24;
}

/** The danger at a point: every hit shape, nearer is worse. */
const danger = (shapes: readonly Shape[], p: Point): number =>
  shapes.reduce((sum, sh) => sum + Math.exp(-nearness(sh, p) / 11), 0);

export function dodgeBot(
  s: DodgeState,
  memo: Record<string, unknown>,
  rng: RngState,
  time: number,
): Point | null {
  const mem = memo as Memory;
  if (s.over) return { x: 0, y: 0 };
  if (mem.idleUntil !== undefined && time < mem.idleUntil) return lean(s, { x: 0, y: 0 });
  if (mem.at === undefined || time >= mem.at) {
    mem.at = time + 0.12 + nextFloat(rng) * 0.1;
    // Sometimes it hesitates for a moment.
    if (nextFloat(rng) < 0.18) {
      mem.idleUntil = time + 0.15 + nextFloat(rng) * 0.2;
      return lean(s, { x: 0, y: 0 });
    }
    // A moment ahead: the game stepped on with the sprite still.
    let ahead = s;
    const shapes: Shape[] = [...hitShapes(s, 0.15)];
    for (let k = 0; k < 18 && !ahead.over; k++) {
      ahead = step(ahead, 1 / 60, { x: 0, y: 0 });
      if (k % 6 === 5) shapes.push(...hitShapes(ahead, 0.15));
    }
    const box = effectiveBox(s);
    const e = edges(box);
    const blocks = blocksNow(s);
    const sand = slowCells(s);
    const spots = (s.sun?.spots ?? []).map(spotAt);
    let best: Point = s.pos;
    let bestScore = Infinity;
    // Spots across the box, plus the Woods Monster's gaps: the fire's safe
    // columns and the middle of a blue rune circle (76, section 9).
    const rows = Array.from({ length: 7 }, (_, j) => e.top + 8 + ((box.h - 16) * j) / 6);
    const burning = liveShapes(s, ['flame']);
    const places: Point[] = [
      ...Array.from({ length: 9 }, (_, i) => e.left + 8 + ((box.w - 16) * i) / 8).flatMap((x) =>
        rows.map((y) => ({ x, y })),
      ),
      ...fireGaps(s.parts, box).flatMap((x) => rows.map((y) => ({ x, y }))),
      ...s.parts.flatMap((p) =>
        p.kind === 'ritual' && p.color === 'blue' ? [{ x: p.cx, y: p.cy }] : [],
      ),
    ];
    {
      for (const p of places) {
        if (blocks.some((b) => Math.hypot(p.x - b.x, p.y - b.y) < b.r + 6)) continue;
        // Fire walls (56, section 10.3): it keeps [16] px clear of them.
        if (
          s.fireWalls &&
          Math.min(
            p.x - SPRITE_HALF.w - e.left,
            e.right - p.x - SPRITE_HALF.w,
            p.y - SPRITE_HALF.h - e.top,
            e.bottom - p.y - SPRITE_HALF.h,
          ) < D.fireWalls.botClearPx
        )
          continue;
        // Danger first; then not too far, and not hugging the walls.
        const far = Math.hypot(p.x - s.pos.x, p.y - s.pos.y) / 200;
        const edge =
          Math.min(p.x - e.left, e.right - p.x, p.y - e.top, e.bottom - p.y) < 12 ? 0.05 : 0;
        const sandy = onSandAt(box, sand, p) ? D.sand.botAvoid : 0;
        const sunny = spots.some((c) => Math.hypot(p.x - c.x, p.y - c.y) <= D.weather.heat.spotR)
          ? D.weather.heat.botWant
          : 0;
        // Never across the Woods Monster's fire while it burns (76, section 9.1).
        const across = burning.length && through(burning, s.pos, p) ? 3 : 0;
        const score = danger(shapes, p) + far + edge + sandy - sunny + across;
        if (score < bestScore) {
          bestScore = score;
          best = p;
        }
      }
    }
    // Nowhere far enough from the fire (a squeezed box): its middle.
    mem.target = bestScore === Infinity && s.fireWalls ? { x: box.cx, y: box.cy } : best;
  }
  // Around the sand (or snow), when it can; leaning into the wind.
  const goal = mem.target ?? s.pos;
  const slow = slowCells(s);
  const t = slow.length ? sandWaypoint(effectiveBox(s), slow, s.pos, goal) : goal;
  const dx = t.x - s.pos.x;
  const dy = t.y - s.pos.y;
  const d = Math.hypot(dx, dy);
  return lean(s, d < 2 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d });
}
