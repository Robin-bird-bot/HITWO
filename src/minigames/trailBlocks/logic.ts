/**
 * Trail Blocks (docs/design/14-minigames-trail-blocks.md, section 2): one
 * first-person timing game in four versions. Pure and seeded, stepped in
 * small steps.
 *
 * - **Chop Tree:** a marker sweeps across a bar with green zones at both
 *   ends; the closer to the outer edge, the stronger the swing. Each pass
 *   takes a random time from the tier's range (picked as it turns around).
 * - **Mine Rockslide:** hold to fill a power bar (it rises to the top, then
 *   drops while you hold); let go in the green zone, which moves after
 *   every swing. The middle of the zone is strongest.
 * - **River Flood:** a marker sweeps across a bar with a few green spots;
 *   hitting a spot scoops water and the spot is gone. A new set comes once
 *   they all are. The middle of a spot is strongest.
 * - **Clearing Animals:** a circle shrinks toward a ring; click when its
 *   edge is in the ring. Just outside it is a weak hit; a circle that
 *   passes the ring is a miss. Every try is somewhere new.
 * - **After every swing** the control freezes where it stopped for a
 *   moment (input waits), then the Rockslide's zone and the Animals' ring
 *   move on.
 *
 * **Energy:** one bar of each hiker's chunk, spent in line order. A swing
 * costs a little, a miss more, a perfect swing gives a little back. When a
 * hiker's chunk is empty they're out (and lose real energy) and the next
 * hiker takes over; the work done stays. **The work** clears the way for the
 * whole party; if every chunk runs out first, nobody gets past.
 *
 * **Pass and play** (72-pass-and-play.md, section 7.3): the game is measured
 * in chunks, so a player's part is their hikers' chunks (each player's
 * together, in line order). When the last of a player's chunks runs out, the
 * swing plays out, then the game stands still until the handoff's CONTINUE
 * and the next player's first hiker swings on.
 *
 * **Online** (88-minigames-online.md, section 2): everyone has their own
 * board for their own hikers, the same pieces from the seed (`Parts`), and
 * the others' play on small live copies in the top corners (`copyBoxes`).
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { coopOrder, newRun, sideNow, sideOf, type CoopRun, type Side } from '../coop';
import { passingResult } from '../passing';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const B = BALANCE.minigames.trailBlocks;
const COPIES = BALANCE.online.minigames.trailBlocks;

export type { Tier };
export type Version = 'chop' | 'rockslide' | 'river' | 'animals';
export type Quality = 'perfect' | 'good' | 'weak' | 'miss';

export const VERSIONS: readonly { id: Version; name: string; hud: string; work: string }[] = [
  { id: 'chop', name: 'Chop Tree', hud: 'Chop tree', work: 'Tree' },
  { id: 'rockslide', name: 'Mine Rockslide', hud: 'Rockslide', work: 'Rocks' },
  { id: 'river', name: 'River Flood', hud: 'River flood', work: 'Water' },
  { id: 'animals', name: 'Clearing Animals', hud: 'Clear animals', work: 'Animals' },
];

export interface TrailBlocksState {
  version: Version;
  tier: Tier;
  order: string[];
  /** Each hiker's energy left in the bar, in line order, and whose is being spent. */
  chunks: number[];
  /** How big each hiker's chunk is (bigger with SNACK). */
  chunkSize: number;
  active: number;
  ranOut: string[];
  work: number;
  total: number;
  /** Playing; a swing is playing out (input waits); cleared; everyone ran out. */
  phase: 'play' | 'swing' | 'cleared' | 'out';
  swingLeft: number;
  time: number;
  /** Chop and River: the marker on the bar (0 to 1), which way it's going, and how long this pass takes. */
  marker: { pos: number; dir: 1 | -1; passSec: number };
  /** Rockslide: how long the button has been held (the power rises, then drops), and the zone's middle. */
  held: number;
  zone: number;
  /** River: the spots (their middles, 0 to 1) and which are gone. */
  spots: { at: number; hit: boolean }[];
  /** Animals: how long the current circle has been shrinking, and where this try's ring is. */
  circle: number;
  ring: { x: number; y: number };
  /** The last swing: its work and quality, when, and (Animals) where the ring was. */
  lastSwing?: { work: number; quality: Quality; at: number; ring?: { x: number; y: number } };
  swings: number;
  /**
   * Pass and play (72-pass-and-play.md, section 7.3): the players' parts, in
   * chunks (one a hiker). A new part stands still until the handoff's
   * CONTINUE.
   */
  coop?: CoopRun;
  /** Pass and play: a new part's handoff waits for the last swing to play out. */
  passing?: true;
  /** Online: how many other players' boards show beside this one, and whether the button is down. */
  others?: number;
  holding?: boolean;
  rng: RngState;
}

/** Chop: a pass time from the tier's range; River: the tier's. */
const passFor = (rng: RngState, version: Version, tier: Tier): number => {
  if (version !== 'chop') return B.river.passSec[tier];
  const [a, b] = B.chop.passSec[tier];
  return a + nextFloat(rng) * (b - a);
};

/** The scene a copy shows: all of it above the bottom panel. */
export const COPY_SCENE = { w: 320, h: 196 } as const;

/** Online: where the others' small live copies are (scene units), and how small, in seat order. */
export function copyBoxes(
  others: number,
): { x: number; y: number; w: number; h: number; scale: number }[] {
  const at = COPIES.copies[others];
  if (!at) return [];
  const { scale } = at;
  const w = COPY_SCENE.w * scale;
  const h = COPY_SCENE.h * scale;
  const xs = [at.x, COPY_SCENE.w - at.x - w, at.x + w + COPIES.gap];
  return xs.slice(0, others).map((x) => ({ x, y: COPIES.top, w, h, scale }));
}

/** Animals: somewhere new for the ring, clear of the HUD, the whistle and (online) the others' copies. */
function newRing(rng: RngState, tier: Tier, others = 0): { x: number; y: number } {
  const A = B.animals;
  const reach = A.ring.r + A.thickness[tier] / 2 + A.weakReach;
  const t = A.tool;
  const copies = copyBoxes(others);
  for (let tries = 0; tries < 60; tries++) {
    const x = A.area.x[0] + nextFloat(rng) * (A.area.x[1] - A.area.x[0]);
    const y = A.area.y[0] + nextFloat(rng) * (A.area.y[1] - A.area.y[0]);
    const clearHud = y - reach >= A.hudBottom;
    const clearTool = x + reach <= t.x || y + reach <= t.y || x - reach >= t.x + t.w;
    const clearCopies = copies.every(
      (c) => x + reach <= c.x || x - reach >= c.x + c.w || y - reach >= c.y + c.h,
    );
    if (clearHud && clearTool && clearCopies) return { x, y };
  }
  return { x: A.ring.x, y: A.ring.y + 20 };
}

/** A back-and-forth sweep: 0 → 1 over one pass, then back. */
const tri = (x: number): number => {
  const m = ((x % 2) + 2) % 2;
  return m < 1 ? m : 2 - m;
};

const between = (rng: RngState, a: number, b: number) => a + nextFloat(rng) * (b - a);

function newSpots(rng: RngState, tier: Tier): { at: number; hit: boolean }[] {
  const n = B.river.spots[tier];
  const w = B.river.spot[tier];
  // One in each slice of the bar, never touching the ends.
  return Array.from({ length: n }, (_, k) => {
    const lo = Math.max(w / 2 + 0.02, k / n + w / 2);
    const hi = Math.min(1 - w / 2 - 0.02, (k + 1) / n - w / 2);
    return { at: between(rng, lo, Math.max(lo, hi)), hit: false };
  });
}

const newZone = (rng: RngState, tier: Tier) => {
  const w = B.rockslide.zone[tier];
  return between(rng, 0.2 + w / 2, 1 - w / 2);
};

export function newTrailBlocks(
  options: {
    version: Version;
    tier: Tier;
    /** Prepare: the share of the work a tool takes off (an axe, a pickaxe, a ditch: half). */
    lessWork?: number;
    /** Prepare SNACK: each makes every hiker's energy chunk bigger. */
    snacks?: number;
    /** Pass and play (72, section 7.3): each hiker's player; the chunks are split between them. */
    coop?: Readonly<Record<string, Side>>;
    /** Online: how many other players have a board of their own. */
    others?: number;
  },
  order0: readonly string[],
  seed: number,
): TrailBlocksState {
  const rng = seedRng(seed);
  const w = B.work[options.tier];
  const chunkSize = B.chunk * (1 + Math.max(0, options.snacks ?? 0) * B.snack);
  // Pass and play: each player's chunks together (as the play stage lines them up).
  const order = options.coop
    ? coopOrder(order0, options.coop, sideOf(options.coop, order0[0] ?? ''))
    : order0;
  return {
    version: options.version,
    tier: options.tier,
    order: [...order],
    chunks: order.map(() => chunkSize),
    chunkSize,
    active: 0,
    ranOut: [],
    work: 0,
    total: Math.round(
      (w.base + w.perHiker * order.length) *
        (1 - Math.max(0, Math.min(0.9, options.lessWork ?? 0))),
    ),
    phase: order.length ? 'play' : 'out',
    swingLeft: 0,
    time: 0,
    marker: { pos: 0, dir: 1, passSec: passFor(rng, options.version, options.tier) },
    held: 0,
    zone: newZone(rng, options.tier),
    spots: newSpots(rng, options.tier),
    circle: 0,
    ring: newRing(rng, options.tier, options.others),
    swings: 0,
    ...(options.others ? { others: options.others } : {}),
    ...(options.coop ? { coop: newRun(options.coop, order.length, order, {}) } : {}),
    rng,
  };
}

/**
 * Pass and play: how many chunks have been spent (the parts' measure), part
 * way through the one being spent.
 */
export const chunksSpent = (s: TrailBlocksState): number =>
  s.chunks.reduce((n, c) => n + (1 - c / s.chunkSize), 0);

// ── The controls ───────────────────────────────────────────────────────────

/** Chop and River: where the marker is on the bar (0 to 1). */
export const markerAt = (s: TrailBlocksState): number => s.marker.pos;

/**
 * Chop: where the axe is (third pass). It's on the side of the bar the
 * marker is on. After the marker turns at an edge and heads back to the
 * middle, the axe slides down out of view (passed behind the hiker's back);
 * once the marker crosses the middle, it slides up on that side. Each slide
 * takes [0.2 s] or [20%] of the pass, whichever is shorter, so it's always
 * in place before the far zone. While a swing plays out, it's up on the
 * marker's side (a click mid-bar pops it into place there).
 *
 * `up`: 1 in place, 0 out of view.
 */
export function axePose(s: TrailBlocksState): { side: 'left' | 'right'; up: number } {
  const { pos, dir, passSec } = s.marker;
  const side = pos < 0.5 ? 'left' : 'right';
  if (s.phase === 'swing') return { side, up: 1 };
  const slide = Math.min(B.axeSlideSec, B.axeSlideShare * passSec);
  const towardEdge = side === 'left' ? dir < 0 : dir > 0;
  if (towardEdge) {
    // Crossed the middle this long ago: sliding up.
    const since = Math.abs(pos - 0.5) * passSec;
    return { side, up: Math.min(1, since / slide) };
  }
  // Turned at this side's edge this long ago, heading for the middle: sliding down.
  const since = (side === 'left' ? pos : 1 - pos) * passSec;
  return { side, up: Math.max(0, 1 - since / slide) };
}

/** Chop: the axe's frame, this long after a swing: ready → raise → chop-1 → chop-2 (the hit) → back to ready. */
export function chopFrame(since: number): 'axe-ready' | 'axe-raise' | 'axe-chop-1' | 'axe-chop-2' {
  const c = B.chopSec;
  if (since < 0) return 'axe-ready';
  if (since < c.raise) return 'axe-raise';
  if (since < c.raise + c.chop1) return 'axe-chop-1';
  if (since < c.raise + c.chop1 + c.chop2) return 'axe-chop-2';
  // Back over [0.15 s]: chop-1 for the first half, then ready.
  if (since < c.raise + c.chop1 + c.chop2 + c.back / 2) return 'axe-chop-1';
  return 'axe-ready';
}

/** When the chop hits (chop-2 starts): chips fly then. */
export const chopHitSec = (): number => B.chopSec.raise + B.chopSec.chop1;

export type Lean = (typeof B.whistle.leans)[number];

/** Animals: the whistle's lean frame whose direction is closest to the ring's, as seen from the mouthpiece. */
export function leanFor(ring: { x: number; y: number }): Lean {
  const W = B.whistle;
  const mx = W.x + W.mouth.x;
  const my = W.y + W.mouth.y;
  const deg = (Math.atan2(-(ring.y - my), ring.x - mx) * 180) / Math.PI;
  return W.leans.reduce((a, b) => (Math.abs(b - deg) < Math.abs(a - deg) ? b : a));
}

/**
 * Animals: the whistle now. At rest; a good whistle (full or weak) leans
 * toward the ring and moves [6] toward it, then eases back; a whiff just
 * shakes it [1] unit.
 */
export function whistlePose(s: TrailBlocksState): {
  frame: string;
  dx: number;
  dy: number;
  lean: Lean | null;
} {
  const W = B.whistle;
  const rest = { frame: 'whistle-rest', dx: 0, dy: 0, lean: null };
  const sw = s.lastSwing;
  if (!sw) return rest;
  const since = s.time - sw.at;
  if (sw.quality === 'miss') {
    if (since >= W.shakeSec) return rest;
    return { ...rest, dx: Math.sin(since * Math.PI * 2 * 25) * W.shake };
  }
  if (since >= W.leanSec + W.backSec || !sw.ring) return rest;
  const lean = leanFor(sw.ring);
  const mx = W.x + W.mouth.x;
  const my = W.y + W.mouth.y;
  const d = Math.hypot(sw.ring.x - mx, sw.ring.y - my) || 1;
  const k = since < W.leanSec ? 1 : 1 - (since - W.leanSec) / W.backSec;
  return {
    frame: `whistle-lean-${lean}`,
    dx: ((sw.ring.x - mx) / d) * W.move * k,
    dy: ((sw.ring.y - my) / d) * W.move * k,
    lean,
  };
}

/** Whether the control is frozen where the last swing stopped it. */
export const frozen = (s: TrailBlocksState): boolean => s.phase === 'swing';

/** Rockslide: how full the power bar is (0 to 1). */
export const powerAt = (s: TrailBlocksState): number => tri(s.held / B.rockslide.fillSec[s.tier]);

/** Animals: the shrinking circle's radius. */
export const circleRadius = (s: TrailBlocksState): number => {
  const A = B.animals;
  return Math.max(0, A.ring.r * A.startScale * (1 - s.circle / A.shrinkSec[s.tier]));
};

/** How a swing went: its quality and accuracy (0 to 1, 1 the best), for the control now. */
export function judge(s: TrailBlocksState): { quality: Quality; accuracy: number; spot?: number } {
  const perfect = (d: number, half: number) => d <= B.perfectShare * half;
  switch (s.version) {
    case 'chop': {
      const z = B.chop.zone[s.tier];
      const pos = markerAt(s);
      // Strongest at the outer edges.
      const a = pos <= z ? 1 - pos / z : pos >= 1 - z ? (pos - (1 - z)) / z : -1;
      if (a < 0) return { quality: 'miss', accuracy: 0 };
      return { quality: a >= 1 - B.perfectShare ? 'perfect' : 'good', accuracy: a };
    }
    case 'rockslide': {
      const half = B.rockslide.zone[s.tier] / 2;
      const d = Math.abs(powerAt(s) - s.zone);
      if (d > half) return { quality: 'miss', accuracy: 0 };
      return { quality: perfect(d, half) ? 'perfect' : 'good', accuracy: 1 - d / half };
    }
    case 'river': {
      const half = B.river.spot[s.tier] / 2;
      const pos = markerAt(s);
      let best = -1;
      let bestD = Infinity;
      s.spots.forEach((sp, k) => {
        const d = Math.abs(pos - sp.at);
        if (!sp.hit && d <= half && d < bestD) {
          best = k;
          bestD = d;
        }
      });
      if (best < 0) return { quality: 'miss', accuracy: 0 };
      return {
        quality: perfect(bestD, half) ? 'perfect' : 'good',
        accuracy: 1 - bestD / half,
        spot: best,
      };
    }
    case 'animals': {
      const half = B.animals.thickness[s.tier] / 2;
      const d = Math.abs(circleRadius(s) - B.animals.ring.r);
      if (d <= half)
        return { quality: perfect(d, half) ? 'perfect' : 'good', accuracy: 1 - d / half };
      if (d <= half + B.animals.weakReach) return { quality: 'weak', accuracy: 0 };
      return { quality: 'miss', accuracy: 0 };
    }
  }
}

/** The work a swing does. */
export function workFor(quality: Quality, accuracy: number): number {
  if (quality === 'perfect') return B.perfect;
  if (quality === 'weak') return B.animals.weakWork;
  if (quality === 'miss') return 0;
  return B.good[0] + (B.good[1] - B.good[0]) * Math.max(0, Math.min(1, accuracy));
}

// ── Swinging and spending ──────────────────────────────────────────────────

/** A swing lands: spend the energy, do the work, and move the control on. */
function land(
  s0: TrailBlocksState,
  quality: Quality,
  accuracy: number,
  spot?: number,
): TrailBlocksState {
  const rng = [...s0.rng] as RngState;
  const work = workFor(quality, accuracy);
  const cost = quality === 'miss' ? B.missCost : B.swingCost;
  const chunks = [...s0.chunks];
  const i = s0.active;
  chunks[i] = Math.max(0, chunks[i]! - cost);
  if (quality === 'perfect' && chunks[i]! > 0)
    chunks[i] = Math.min(s0.chunkSize, chunks[i]! + B.perfectRefund);
  let active = i;
  const ranOut = [...s0.ranOut];
  if (chunks[i]! <= 0) {
    ranOut.push(s0.order[i]!);
    active = i + 1;
  }
  const done = Math.min(s0.total, s0.work + work);
  let s: TrailBlocksState = {
    ...s0,
    rng,
    chunks,
    active,
    ranOut,
    work: done,
    swings: s0.swings + 1,
    lastSwing: {
      work,
      quality,
      at: s0.time,
      ...(s0.version === 'animals' ? { ring: { ...s0.ring } } : {}),
    },
  };
  // A River spot that's hit is gone at once (the Rockslide and the Animals move on after the freeze).
  if (s.version === 'river' && spot !== undefined) {
    const spots = s.spots.map((sp, k) => (k === spot ? { ...sp, hit: true } : sp));
    s = { ...s, spots: spots.every((sp) => sp.hit) ? newSpots(rng, s.tier) : spots };
  }
  if (done >= s.total) return { ...s, phase: 'cleared' };
  if (active >= s.order.length) return { ...s, phase: 'out' };
  // Pass and play: the next hiker is the other player's, so their part starts
  // (the handoff once this swing has played out).
  const run = s.coop;
  if (run && sideOf(run.owners, s.order[active]!) !== sideNow(run)) {
    const side = sideOf(run.owners, s.order[active]!);
    const at = run.parts.findIndex((p, k) => k > run.at && p.side === side);
    if (at > run.at) s = { ...s, coop: { ...run, at }, passing: true };
  }
  return { ...s, phase: 'swing', swingLeft: Math.max(B.swingSec, B.freezeSec) };
}

/** The freeze is over: the Rockslide's zone and the Animals' ring move somewhere new. */
function moveOn(s: TrailBlocksState): TrailBlocksState {
  const rng = [...s.rng] as RngState;
  if (s.version === 'rockslide') return { ...s, rng, held: 0, zone: newZone(rng, s.tier) };
  if (s.version === 'animals')
    return { ...s, rng, circle: 0, ring: newRing(rng, s.tier, s.others) };
  return s;
}

/** The marker sweeps on, turning around at the ends (Chop picks a new pass time as it turns). */
function sweep(s: TrailBlocksState, dt: number): TrailBlocksState {
  let { pos, dir, passSec } = s.marker;
  let rng = s.rng;
  pos += (dir * dt) / passSec;
  for (let guard = 0; guard < 4 && (pos > 1 || pos < 0); guard++) {
    if (pos > 1) {
      pos = 2 - pos;
      dir = -1;
    } else {
      pos = -pos;
      dir = 1;
    }
    if (s.version === 'chop') {
      rng = [...rng] as RngState;
      passSec = passFor(rng, s.version, s.tier);
    }
  }
  return { ...s, rng, marker: { pos: Math.max(0, Math.min(1, pos)), dir, passSec } };
}

/** A press: Chop, River and Animals swing now (the Rockslide swings on release). */
export function press(s: TrailBlocksState): TrailBlocksState {
  if (s.phase !== 'play' || s.version === 'rockslide' || s.coop?.wait) return s;
  const j = judge(s);
  return land(s, j.quality, j.accuracy, j.spot);
}

/** Letting go of the Rockslide's power bar: the swing. */
export function release(s: TrailBlocksState): TrailBlocksState {
  if (s.phase !== 'play' || s.version !== 'rockslide' || s.held <= 0 || s.coop?.wait) return s;
  const j = judge(s);
  return land(s, j.quality, j.accuracy);
}

/**
 * Time passes: the swing plays out with the control frozen where it
 * stopped; then the marker sweeps, the power bar fills while held, and the
 * circle shrinks (one that passes the ring is a miss).
 */
export function tick(s0: TrailBlocksState, dt: number, holding: boolean): TrailBlocksState {
  // Pass and play: still while the device passes.
  if (s0.phase === 'cleared' || s0.phase === 'out' || s0.coop?.wait) return s0;
  let s: TrailBlocksState = { ...s0, time: s0.time + dt };
  if (s.phase === 'swing') {
    const swingLeft = s.swingLeft - dt;
    if (swingLeft > 0) return { ...s, swingLeft };
    s = moveOn({ ...s, phase: 'play', swingLeft: 0 });
    // Pass and play: the last player's swing has played out; the device passes.
    if (s.passing && s.coop) {
      s = { ...s, coop: { ...s.coop, wait: true } };
      delete s.passing;
    }
    return s;
  }
  if (s.version === 'chop' || s.version === 'river') s = sweep(s, dt);
  if (s.version === 'rockslide' && holding) s = { ...s, held: s.held + dt };
  if (s.version === 'animals') {
    s = { ...s, circle: s.circle + dt };
    const A = B.animals;
    const inner = A.ring.r - A.thickness[s.tier] / 2 - A.weakReach;
    if (circleRadius(s) < inner) return land(s, 'miss', 0);
  }
  return s;
}

// ── What it shows ──────────────────────────────────────────────────────────

/** Whose chunk is being spent. */
export const activeHiker = (s: TrailBlocksState): string | undefined => s.order[s.active];

/** How far along the obstacle is drawn: stage 0 to 4. */
export const stage = (s: TrailBlocksState): number =>
  Math.min(4, Math.floor((s.work / s.total) * 5));

/** Animals: how many are still on the trail. */
export const animalsLeft = (s: TrailBlocksState): number =>
  Math.ceil(B.animals.crowd * (1 - s.work / s.total) - 1e-9);

/** River: where the top of the water is (scene y). */
export const waterTop = (s: TrailBlocksState): number => {
  const [full, clear] = B.river.waterTop;
  return full + (clear - full) * (s.work / s.total);
};

/**
 * The passing result: cleared, the whole party moves on and only hikers
 * who ran out pay; everyone out, nobody gets past.
 */
export function result(s: TrailBlocksState): MinigameResult {
  const costs = Object.fromEntries(s.ranOut.map((id) => [id, { energy: B.ranOutEnergy }]));
  return passingResult(s.order, s.tier, s.phase === 'cleared' ? s.order : [], costs);
}

/** What a player can do on their own board (88, section 2): swing, or (the Rockslide) hold and let go. */
export type TrailBlocksAct = { swing: true } | { hold: boolean };
export const TRAIL_BLOCKS_RULES: SharedRules<TrailBlocksState, TrailBlocksAct> = {
  sec: 1 / 120,
  step: (s, dt) => tick(s, dt, !!s.holding),
  act: (s, a) => {
    if ('swing' in a) return press(s);
    if (s.version !== 'rockslide' || !!s.holding === a.hold) return s;
    const next = { ...s, holding: a.hold };
    return a.hold ? next : release(next);
  },
  over: (s) => s.phase === 'cleared' || s.phase === 'out',
};
