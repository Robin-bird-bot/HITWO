/**
 * Map & Compass's forest (89-co-op-games.md, section 8), made from the seed:
 * a trail with square turns for each walker, landmarks by it, and trees
 * spread evenly over all of it, so nothing on the ground shows the trail.
 * Pure, and the same on every device. Everything is in tiles.
 */
import { BALANCE } from '../../../config/balance';
import { int, nextFloat, roll, seedRng, shuffle } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { Tier } from '../../types';
import type { Spot } from '../walk';

const MC = BALANCE.coopGames.mapCompass;

/** The landmarks. Nobody in the game ever names them. */
export type MarkKind =
  | 'split'
  | 'bear'
  | 'birch'
  | 'pond'
  | 'hollow'
  | 'owl'
  | 'ring'
  | 'cairn'
  | 'arch'
  /** Tier III: a pine that isn't split. */
  | 'pine';
const NINE: readonly MarkKind[] = [
  'split',
  'bear',
  'birch',
  'pond',
  'hollow',
  'owl',
  'ring',
  'cairn',
  'arch',
];

export interface Mark extends Spot {
  kind: MarkKind;
}
/** Corners, from the start to the flag. */
export type Trail = readonly Spot[];
export interface Forest {
  w: number;
  h: number;
  /** One for each walker. */
  trails: readonly Trail[];
  marks: readonly Mark[];
  /** Tree trunks, out past every edge too; `r` is how big a tree looks (0 to 2). */
  trees: readonly (Spot & { r: number })[];
}

/** How far from a trail (tiles), and how far along it the nearest point is. */
export function along(trail: Trail, p: Spot): { off: number; at: number } {
  let off = Infinity;
  let at = 0;
  let before = 0;
  for (let i = 1; i < trail.length; i++) {
    const [a, b] = [trail[i - 1]!, trail[i]!];
    const len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
    const t = Math.max(0, Math.min(len, (p.x - a.x) * ux + (p.y - a.y) * uy));
    const [dx, dy] = [p.x - a.x - ux * t, p.y - a.y - uy * t];
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < off) [off, at] = [d, before + t];
    before += len;
  }
  return { off, at };
}
export const lengthOf = (trail: Trail): number =>
  trail.reduce(
    (n, p, i) => (i ? n + Math.abs(p.x - trail[i - 1]!.x) + Math.abs(p.y - trail[i - 1]!.y) : 0),
    0,
  );
/** The point this far along. */
export function pointAt(trail: Trail, at: number): Spot {
  let left = Math.max(0, at);
  for (let i = 1; i < trail.length; i++) {
    const [a, b] = [trail[i - 1]!, trail[i]!];
    const len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    if (left <= len) {
      const k = left / len;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    left -= len;
  }
  return trail[trail.length - 1]!;
}
const apart = (a: Spot, b: Spot): number => {
  const [dx, dy] = [a.x - b.x, a.y - b.y];
  return Math.sqrt(dx * dx + dy * dy);
};

/** The gap between two legs along the grid. */
function legsApart(a: Spot, b: Spot, c: Spot, d: Spot): number {
  const gap = (p: number, q: number, r: number, s: number) =>
    Math.max(
      0,
      Math.max(Math.min(p, q), Math.min(r, s)) - Math.min(Math.max(p, q), Math.max(r, s)),
    );
  const [dx, dy] = [gap(a.x, b.x, c.x, d.x), gap(a.y, b.y, c.y, d.y)];
  return Math.sqrt(dx * dx + dy * dy);
}

const LEG = { least: 3, most: 7 };
/** The corners stay empty: the map's compass is in one, and the forest can be turned any way. */
const corner = (p: Spot): boolean =>
  (p.x < 2.8 || p.x > MC.forest.w - 2.8) && (p.y < 2.5 || p.y > MC.forest.h - 2.5);

/** A trail with this many turns, from the left side; or none, if it ran out of room. */
function tryTrail(
  r: RngState,
  turns: number,
  others: readonly Trail[],
  loose: boolean,
): Trail | null {
  const { w, h } = MC.forest;
  const trail: Spot[] = [{ x: int(r, 1, 2) + 0.5, y: int(r, 2, h - 3) + 0.5 }];
  for (let i = 0; i <= turns; i++) {
    const from = trail[trail.length - 1]!;
    const flat = i % 2 === 0;
    const could: Spot[] = [];
    for (let len = LEG.least; len <= LEG.most; len++)
      for (const way of [1, -1]) {
        const to = flat
          ? { x: from.x + len * way, y: from.y }
          : { x: from.x, y: from.y + len * way };
        // Now and then it doubles back a little.
        if (flat && way < 0 && !(i > 1 && len < 5 && roll(r, 0.25))) continue;
        if (to.x < 1 || to.x > w - 1 || to.y < 1 || to.y > h - 1 || corner(to)) continue;
        // Never near itself: off one leg is never on another.
        const near = trail.some(
          (p, k) => k > 0 && k < trail.length - 1 && legsApart(trail[k - 1]!, p, from, to) < 3,
        );
        // Another walker's trail can be crossed, but never walked along.
        const along2 = others.some((o) =>
          o.some((p, k) => {
            if (!k) return false;
            const a = o[k - 1]!;
            return (a.y === p.y) === flat && legsApart(a, p, from, to) < (loose ? 1 : 2);
          }),
        );
        if (!near && !along2) could.push(to);
      }
    if (!could.length) return null;
    trail.push(could[int(r, 0, could.length - 1)]!);
  }
  return trail;
}

function trailFor(r: RngState, tier: Tier, others: readonly Trail[], loose: boolean): Trail | null {
  const { turns, tiles } = MC.tiers[tier];
  for (let k = 0; k < 220; k++) {
    const t = tryTrail(r, turns, others, loose);
    if (!t) continue;
    const len = lengthOf(t);
    const ends = [t[0]!, t[t.length - 1]!];
    if (len < tiles[0] || len > tiles[1] || apart(ends[0]!, ends[1]!) < 8) continue;
    if (
      others.every((o) => ends.every((e) => apart(e, o[0]!) > 3 && apart(e, o[o.length - 1]!) > 3))
    )
      return t;
  }
  return null;
}

/** Room round a landmark, so it's never in the way. */
const BESIDE = { least: 1.3, most: 2.4 };

function marksFor(
  r: RngState,
  tier: Tier,
  trails: readonly Trail[],
  loose: boolean,
): Mark[] | null {
  const room = loose ? 2.3 : 3;
  const { w, h } = MC.forest;
  const t = MC.tiers[tier];
  const must: MarkKind[] = [];
  if (t.alike) must.push('split', 'pine');
  for (let i = 0; i < (t.ponds ?? 0); i++) must.push('pond');
  const rest = shuffle(
    r,
    NINE.filter((k) => !must.includes(k)),
  );
  const many = Math.min(must.length + rest.length, t.marks + MC.moreMarks * (trails.length - 1));
  const kinds = shuffle(r, [...must, ...rest.slice(0, many - must.length)]);

  const spots: Spot[] = [];
  const all: Spot[] = [];
  for (let y = 1; y <= h - 1; y += 0.5) for (let x = 1; x <= w - 1; x += 0.5) all.push({ x, y });
  const off = new Map(all.map((p) => [p, Math.min(...trails.map((o) => along(o, p).off))]));
  const ends = trails.flatMap((o) => [o[0]!, o[o.length - 1]!]);
  const free = (p: Spot, room: number) =>
    !corner(p) &&
    off.get(p)! >= BESIDE.least &&
    spots.every((o) => apart(o, p) >= room) &&
    ends.every((e) => apart(e, p) >= 1.8);

  // One by each turn first, a turn of each trail at a time.
  const turns: Spot[] = [];
  for (let i = 1; i <= t.turns; i++) for (const o of trails) turns.push(o[i]!);
  for (const at of turns) {
    if (spots.length >= many) break;
    if (spots.some((o) => apart(o, at) <= 3)) continue;
    const could = all.filter(
      (p) => off.get(p)! <= BESIDE.most && apart(p, at) <= 2.5 && free(p, room),
    );
    if (could.length) spots.push(could[int(r, 0, could.length - 1)]!);
  }
  // Then wherever a trail goes longest without one, and the last ones anywhere there's room.
  while (spots.length < many) {
    const could = all.filter((p) => free(p, room));
    if (!could.length) return null;
    const lonely = could.map((p) => ({ p, far: Math.min(12, ...spots.map((o) => apart(o, p))) }));
    const near = lonely.filter(({ p }) => off.get(p)! <= BESIDE.most);
    const from = near.length && spots.length < many - 1 ? near : lonely;
    const most = Math.max(...from.map((x) => x.far));
    const best = from.filter((x) => x.far > most - 1);
    spots.push(best[int(r, 0, best.length - 1)]!.p);
  }
  const marks = spots.map((p, i) => ({ ...p, kind: kinds[i]! }));
  // Two that look alike are never side by side.
  const pair = (a: MarkKind, b: MarkKind) =>
    marks.some(
      (m) => m.kind === a && marks.some((o) => o !== m && o.kind === b && apart(m, o) < 5),
    );
  return pair('split', 'pine') || pair('pond', 'pond') ? null : marks;
}

/** A landmark this close to a turn can be seen from it. */
const SEEN = 4;

export function makeForest(tier: Tier, walkers: number, seed: number): Forest {
  const { w, h } = MC.forest;
  let best: Pick<Forest, 'trails' | 'marks'> | null = null;
  let least = Infinity;
  const near = Math.min(SEEN, MC.tiers[tier].sees ?? SEEN);
  for (let k = 0; k < 160 && least > 0 && !(best && k > 60); k++) {
    // Two long trails don't always fit: closer together, then.
    const loose = k > 25;
    const r = seedRng((seed + k * 7919) >>> 0);
    const trails: Trail[] = [];
    while (trails.length < walkers) {
      const t = trailFor(r, tier, trails, loose);
      if (!t) break;
      trails.push(t);
    }
    if (trails.length < walkers) continue;
    const marks = marksFor(r, tier, trails, loose);
    if (!marks) continue;
    const bare = trails.flatMap((o) =>
      o.slice(1, -1).filter((p) => marks.every((m) => apart(m, p) > near)),
    ).length;
    if (bare < least) [best, least] = [{ trails, marks }, bare];
  }
  if (!best) throw new Error(`No forest for Tier ${tier}, seed ${seed}`);

  // Any side can be the start's.
  const r = seedRng((seed ^ 0x5eed) >>> 0);
  const [fx, fy] = [roll(r, 0.5), roll(r, 0.5)];
  const turn = <T extends Spot>(p: T): T => ({
    ...p,
    x: fx ? w - p.x : p.x,
    y: fy ? h - p.y : p.y,
  });
  const trails = best.trails.map((o) => o.map(turn));
  const marks = best.marks.map(turn);

  // Every other tile has a tree, a little off its middle, so there's always a way between two.
  const trees: (Spot & { r: number })[] = [];
  const ends = trails.flatMap((o) => [o[0]!, o[o.length - 1]!]);
  for (let y = -7; y < h + 7; y++)
    for (let x = -9; x < w + 9; x++) {
      const p = {
        x: x + 0.5 + (nextFloat(r) - 0.5) * 0.44,
        y: y + 0.5 + (nextFloat(r) - 0.5) * 0.44,
        r: int(r, 0, 2),
      };
      if ((x + y) % 2 !== 0) continue;
      if (marks.some((m) => apart(m, p) < 1.25) || ends.some((e) => apart(e, p) < 0.9)) continue;
      trees.push(p);
    }
  return { w, h, trails, marks, trees };
}
