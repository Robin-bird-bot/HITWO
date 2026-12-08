/**
 * Patrols in the station (47-opportunities-and-new-challenges.md, section
 * 8.4; 48-hikers-games-and-gallery.md, section 6.5): Abandoned Ranger
 * Station's bears and Bountiful Ranger Station's rangers. Each walks a
 * route through a few rooms (never the start room) and sees in a cone in
 * front of it.
 *
 * - One that sees the hiker **chases** them. Losing sight a moment, it goes
 *   where it last saw them and looks around, then goes back to its route.
 * - A hiding hiker is always safe (55-medium-fixes-caps-and-the-shop.md,
 *   section 2.3): one it watched hide, it walks to the hiding spot, sniffs
 *   about a moment, then gives up and goes back to its route. Getting out
 *   right beside it is still dangerous: it can see the hiker again.
 * - From the tiers that say so, it turns around now and then; a wanderer
 *   picks its next stop at random.
 *
 * Pure and seeded.
 */
import { int, nextFloat, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { cellOf, pathTo, type Plan } from './plan';
import { clearLine } from './sight';
import { follow } from './walk';

type Pt = { x: number; y: number };

/** How a patrol moves and sees (cells, cells a second, degrees, seconds). */
export interface PatrolNumbers {
  walk: number;
  chase: number;
  sight: number;
  coneDeg: number;
  searchSec: number;
  catchCells: number;
  turnEverySec: number;
  /** How long one sniffs at a hiding spot it watched the hiker get into (none: `searchSec`). */
  sniffSec?: number;
}

export interface Patroller {
  pos: Pt;
  facing: number;
  mode: 'patrol' | 'chase' | 'look' | 'search' | 'sniff' | 'return';
  /** The route's stops (cells), and which one it's heading for. */
  route: Pt[];
  stop: number;
  path: Pt[];
  /** Where it last saw (or heard) the hiker. */
  target: Pt | null;
  /** When it last saw the hiker, when its search ends, when it next turns around. */
  sawAt: number;
  until: number;
  turnAt: number;
  /** It watched the hiker hide: it's going to that hiding spot (`target`) to sniff about. */
  sawHide: boolean;
  wanders: boolean;
}

/** What a patrol needs to know about the station and the hiker. */
export interface Watch {
  plan: Plan;
  solid: Set<number>;
  pos: Pt;
  /** The hiding spot the hiker is in (its furniture id), or none. */
  hidden: number | null;
  /** Seconds into this hiker's turn. */
  turnTime: number;
}

const middle = (c: Pt): Pt => ({ x: c.x + 0.5, y: c.y + 0.5 });

/** A free cell in a room (its middle if free). */
export function freeIn(p: Plan, solid: Set<number>, r: Plan['rooms'][number], rng: RngState): Pt {
  for (let k = 0; k < 30; k++) {
    const c = { x: int(rng, r.x0, r.x1), y: int(rng, r.y0, r.y1) };
    if (!solid.has(c.y * p.cols + c.x)) return c;
  }
  return { x: r.x0, y: r.y0 };
}

/** `count` patrols, each on a route through up to `stops` rooms other than the start room. */
export function makePatrol(
  p: Plan,
  solid: Set<number>,
  rng: RngState,
  n: { count: number; wanderers: number; stops: number; turnEverySec: number },
): Patroller[] {
  const start = cellOf(p.start);
  const rooms = p.rooms.filter(
    (r) => !(start.x >= r.x0 && start.x <= r.x1 && start.y >= r.y0 && start.y <= r.y1),
  );
  return Array.from({ length: n.count }, (_, k) => {
    const stops = shuffle(rng, rooms)
      .slice(0, Math.min(n.stops, rooms.length))
      .map((r) => freeIn(p, solid, r, rng));
    const first = stops[0] ?? start;
    return {
      pos: middle(first),
      facing: nextFloat(rng) * Math.PI * 2,
      mode: 'patrol',
      route: stops,
      stop: stops.length > 1 ? 1 : 0,
      path: [],
      target: null,
      sawAt: -9,
      until: 0,
      turnAt: n.turnEverySec * (0.5 + nextFloat(rng)),
      sawHide: false,
      wanders: k < n.wanderers,
    } satisfies Patroller;
  });
}

/** Whether a patrol sees the hiker now: in its cone and in sight, close enough, not hidden (right beside it, always). */
export function sees(w: Watch, b: Patroller, n: PatrolNumbers): boolean {
  if (w.hidden !== null) return false;
  const d = Math.hypot(w.pos.x - b.pos.x, w.pos.y - b.pos.y);
  if (d < 1.5) return true;
  if (d > n.sight) return false;
  const a = Math.atan2(w.pos.y - b.pos.y, w.pos.x - b.pos.x);
  const off = Math.abs(((a - b.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return off <= ((n.coneDeg / 2) * Math.PI) / 180 && clearLine(w.plan, b.pos, w.pos);
}

/** A path to a spot, or (when the spot's a piece of furniture) to the free cell beside it nearest the patrol. */
export function goTo(w: Watch, b: Patroller, to: Pt): Patroller {
  const from = cellOf(b.pos);
  const c = cellOf(to);
  const goals = w.solid.has(c.y * w.plan.cols + c.x)
    ? [
        { x: c.x - 1, y: c.y },
        { x: c.x + 1, y: c.y },
        { x: c.x, y: c.y - 1 },
        { x: c.x, y: c.y + 1 },
      ]
    : [c];
  let best: Pt[] | null = null;
  for (const g of goals) {
    const p = pathTo(w.plan, w.solid, from, g);
    if (p && (!best || p.length < best.length)) best = p;
  }
  return { ...b, path: best ?? [] };
}

/** One step of a patrol: seeing, chasing, looking around, going back, turning around. */
export function stepPatroller(
  w: Watch,
  b0: Patroller,
  dt: number,
  rng: RngState,
  n: PatrolNumbers,
  turnAround: boolean,
): Patroller {
  let b = { ...b0 };
  // Seeing the hiker (never while they hide): a chase, even from sniffing beside them.
  if (sees(w, b, n)) {
    if (b.mode !== 'chase' || b.sawHide) b = { ...b, mode: 'chase', path: [], sawHide: false };
    b.sawAt = w.turnTime;
    b.target = { ...w.pos };
  }
  switch (b.mode) {
    case 'chase': {
      // Lost sight a moment ago: go where it last saw the hiker, then look around.
      if (!b.sawHide && w.turnTime - b.sawAt > 0.6) {
        b = { ...goTo(w, b, b.target ?? b.pos), mode: 'look' };
        break;
      }
      if (b.sawHide) {
        if (!b.path.length) b = goTo(w, b, b.target ?? w.pos);
        // Beside the spot (or it can't get there): it sniffs about.
        if (!b.path.length)
          b = {
            ...b,
            mode: 'sniff',
            sawHide: false,
            until: w.turnTime + (n.sniffSec ?? n.searchSec),
          };
      } else if (!b.path.length || Math.floor(w.turnTime * 4) !== Math.floor((w.turnTime - dt) * 4))
        b = goTo(w, b, w.pos);
      break;
    }
    case 'look':
      if (!b.path.length) b = { ...b, mode: 'search', until: w.turnTime + n.searchSec };
      break;
    case 'sniff': {
      // Nose to the spot, head going side to side; then it gives up.
      const at = b.target ?? b.pos;
      const to = Math.atan2(at.y - b.pos.y, at.x - b.pos.x);
      b.facing = (at === b.pos ? b.facing : to) + Math.sin(w.turnTime * 5) * 0.5;
      if (w.turnTime >= b.until) {
        const stop = b.route[b.stop] ?? cellOf(b.pos);
        b = { ...goTo(w, b, stop), mode: 'return', target: null };
      }
      break;
    }
    case 'search':
      b.facing += dt * 2.2;
      if (w.turnTime >= b.until) {
        const stop = b.route[b.stop] ?? cellOf(b.pos);
        b = { ...goTo(w, b, stop), mode: 'return' };
      }
      break;
    case 'return':
    case 'patrol': {
      if (!b.path.length) {
        if (b.mode === 'patrol' && b.route.length > 1) {
          const next = b.wanders ? int(rng, 0, b.route.length - 1) : (b.stop + 1) % b.route.length;
          b = { ...goTo(w, b, b.route[next]!), stop: next };
        } else b = { ...b, mode: 'patrol' };
      }
      // Turning around now and then.
      if (turnAround && b.mode === 'patrol' && w.turnTime >= b.turnAt) {
        b = {
          ...b,
          facing: b.facing + Math.PI,
          turnAt: w.turnTime + n.turnEverySec * (0.5 + nextFloat(rng)),
          until: w.turnTime + 1,
        };
      }
      break;
    }
  }
  // Moving along its path (standing still while it turns around).
  const paused = b.mode === 'patrol' && w.turnTime < b.until;
  if (b.path.length && !paused && b.mode !== 'search' && b.mode !== 'sniff') {
    const speed = b.mode === 'chase' ? n.chase : n.walk;
    const f = follow(w.plan, w.solid, b.pos, b.path, speed * dt);
    b = { ...b, pos: f.pos, path: f.path, ...(f.heading !== null ? { facing: f.heading } : {}) };
  }
  return b;
}

/** Whether a patrol has the hiker: touching them. A hiding hiker is never caught (55, section 2.3). */
export function caughtBy(w: Watch, patrol: readonly Patroller[], n: PatrolNumbers): boolean {
  if (w.hidden !== null) return false;
  return patrol.some((b) => Math.hypot(b.pos.x - w.pos.x, b.pos.y - w.pos.y) <= n.catchCells);
}
