/**
 * Gone Fishin’ (docs/design/48-hikers-games-and-gallery.md, section 6.12;
 * the old Citro Tub of 47, section 6.5): the arcade hook game. An
 * opportunity.
 *
 * - One hiker at a time, in line order, with the tier's casts each.
 * - **Aim:** the hook slides along the top (← →, or toward the pointer).
 * - **Drop:** Space (or a click) drops it. It sinks through the water, and
 *   **the first thing it touches is hooked**: a resource floating by (they
 *   float left to right in three lanes) or a chest on the bottom (an item).
 *   Touching nothing, it comes back up empty.
 * - **The reel:** the old tension bar, which now **waits [1 s]** before it
 *   starts to move. Hold to raise the marker, let go to lower it; keep it in
 *   the drifting green zone while the catch bar fills. Too high too long and
 *   the line snaps; too low too long and it slips off.
 * - A floating resource gives the prize ladder's small number of that
 *   resource; a chest gives an item.
 *
 * Pure and seeded; scene units (320 × 240), y down. The screen sends steer,
 * aim, press and release.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, winsResult, type Prize } from '../prizes/prizes';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier, Win } from '../types';

const GF = BALANCE.minigames.goneFishin;
const PZ = BALANCE.minigames.prizes;

/** How far the hook can slide (scene x). */
export const HOOK_X = { min: 24, max: 296 } as const;

/** A resource floating by in a lane. */
export interface Floater {
  id: number;
  res: string;
  lane: number;
  x: number;
  speed: number;
}

export interface Chest {
  x: number;
  taken: boolean;
}

/** What's on the hook. */
export type Hooked = { kind: 'resource'; res: string; n: number } | { kind: 'chest' };

export type Stage = 'aim' | 'drop' | 'reel' | 'after';
export type Ending = 'caught' | 'empty' | 'snapped' | 'slipped';

export interface GoneFishinState {
  tier: Tier;
  pool: readonly string[];
  turns: Turns;
  casts: number;
  castsLeft: number;
  stage: Stage;
  stageTime: number;
  /** The hook: where it is, the arrow held (−1, 0, 1), and the pointer's x to slide toward. */
  hookX: number;
  hookY: number;
  steer: number;
  target: number | null;
  /** The button (mouse, finger or Space) is held. */
  holding: boolean;
  floaters: Floater[];
  nextId: number;
  /** When each lane's next floater comes in (game time). */
  spawnAt: number[];
  chests: Chest[];
  hooked: Hooked | null;
  /** Reel: the marker, the zone's middle and size, the catch bar, and time too high or too low. */
  marker: number;
  zone: number;
  zoneSize: number;
  zonePhase: number;
  fill: number;
  high: number;
  low: number;
  /** How the last cast ended, and what it won. */
  ending: Ending | null;
  won: Prize | null;
  /** Where the hook was when the cast ended (it comes back up from there). */
  endY: number;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

const span = (rng: RngState, [a, b]: readonly [number, number]) => a + nextFloat(rng) * (b - a);

function newFloater(s: GoneFishinState, rng: RngState, lane: number, x: number): Floater {
  const drift = GF.tiers[s.tier].drift;
  return {
    id: s.nextId,
    res: pick(rng, s.pool),
    lane,
    x,
    speed: drift * (0.75 + nextFloat(rng) * 0.5),
  };
}

/** The river at a turn's start: each lane already has a few things floating along it. */
function stock(s: GoneFishinState, rng: RngState): GoneFishinState {
  let out: GoneFishinState = { ...s, floaters: [], spawnAt: [] };
  const t = GF.tiers[s.tier];
  GF.lanes.forEach((_, lane) => {
    let x = -10 + nextFloat(rng) * 60;
    while (x < 330) {
      out = {
        ...out,
        floaters: [...out.floaters, newFloater(out, rng, lane, x)],
        nextId: out.nextId + 1,
      };
      x += t.drift * span(rng, t.spawnSec);
    }
    out = { ...out, spawnAt: [...out.spawnAt, out.time + span(rng, t.spawnSec)] };
  });
  return out;
}

/** Chests on the bottom, apart from each other (seeded). */
function placeChests(rng: RngState): Chest[] {
  const out: Chest[] = [];
  const slots = GF.chests;
  const width = (HOOK_X.max - HOOK_X.min - 40) / slots;
  for (let k = 0; k < slots; k++) {
    out.push({ x: HOOK_X.min + 20 + width * k + 12 + nextFloat(rng) * (width - 24), taken: false });
  }
  return out;
}

function startCast(s: GoneFishinState): GoneFishinState {
  return {
    ...s,
    stage: 'aim',
    stageTime: 0,
    hookY: GF.hookTop,
    hooked: null,
    ending: null,
    won: null,
  };
}

function startTurn(s: GoneFishinState): GoneFishinState {
  const rng: RngState = [...s.rng];
  const stocked = stock({ ...s, castsLeft: s.casts, chests: placeChests(rng) }, rng);
  return startCast({ ...stocked, rng, hookX: 160, steer: 0, target: null });
}

export function newGoneFishin(
  options: { tier: Tier; pool: readonly string[]; casts?: number },
  order: readonly string[],
  seed: number,
): GoneFishinState {
  const casts = options.casts ?? GF.tiers[options.tier].casts;
  return startTurn({
    tier: options.tier,
    pool: options.pool,
    turns: newTurns(order),
    casts,
    castsLeft: casts,
    stage: 'aim',
    stageTime: 0,
    hookX: 160,
    hookY: GF.hookTop,
    steer: 0,
    target: null,
    holding: false,
    floaters: [],
    nextId: 0,
    spawnAt: [],
    chests: [],
    hooked: null,
    marker: 0.4,
    zone: 0.5,
    zoneSize: GF.tiers[options.tier].zone,
    zonePhase: 0,
    fill: 0,
    high: 0,
    low: 0,
    ending: null,
    won: null,
    endY: GF.hookTop,
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  });
}

/** What a hooked thing gives. */
export function prizeOf(h: Hooked): Prize {
  return h.kind === 'chest'
    ? { kind: 'item', item: 'any' }
    : { kind: 'resources', ids: Array.from({ length: h.n }, () => h.res) };
}

/** Holding an arrow (−1 left, 1 right, 0 none). */
export const steer = (s: GoneFishinState, dir: number): GoneFishinState => ({
  ...s,
  steer: Math.sign(dir),
  target: dir ? null : s.target,
});

/** The pointer: the hook slides toward this x while aiming. */
export const aimAt = (s: GoneFishinState, x: number): GoneFishinState => ({
  ...s,
  target: Math.max(HOOK_X.min, Math.min(HOOK_X.max, x)),
});

function endCast(s: GoneFishinState, ending: Ending): GoneFishinState {
  let wins = s.wins;
  let won: Prize | null = null;
  if (ending === 'caught' && s.hooked) {
    const id = current(s.turns)!;
    won = prizeOf(s.hooked);
    wins = { ...wins, [id]: addPrize(wins[id] ?? {}, won) };
  }
  return {
    ...s,
    wins,
    won,
    stage: 'after',
    stageTime: 0,
    ending,
    endY: s.hookY,
    castsLeft: s.castsLeft - 1,
  };
}

/** Press (mouse down, finger down, Space down): drops the hook, or reels. */
export function press(s: GoneFishinState): GoneFishinState {
  if (s.over || !playing(s.turns)) return { ...s, holding: true };
  if (s.stage === 'aim') return { ...s, holding: true, stage: 'drop', stageTime: 0 };
  return { ...s, holding: true };
}

/** Release: eases off the line. */
export const release = (s: GoneFishinState): GoneFishinState => ({ ...s, holding: false });

/** Whether the tension bar is still waiting (the first second after a bite). */
export const reelWaiting = (s: GoneFishinState): boolean =>
  s.stage === 'reel' && s.stageTime < GF.reelWaitSec;

/** The thing the sinking hook touches now, if any: the first floater or chest in reach. */
function touched(s: GoneFishinState): { floater?: Floater; chest?: number } | null {
  for (const f of s.floaters) {
    const y = GF.lanes[f.lane]!;
    if (Math.hypot(f.x - s.hookX, y - s.hookY) <= GF.hookR + 4) return { floater: f };
  }
  if (s.hookY >= GF.bottom - 8) {
    const k = s.chests.findIndex((c) => !c.taken && Math.abs(c.x - s.hookX) <= GF.hookR + 6);
    if (k >= 0) return { chest: k };
  }
  return null;
}

/** The floaters drift along, leave on the right, and new ones come in on the left. */
function drift(s: GoneFishinState, dt: number, rng: RngState): GoneFishinState {
  const t = GF.tiers[s.tier];
  let floaters = s.floaters.map((f) => ({ ...f, x: f.x + f.speed * dt })).filter((f) => f.x < 336);
  let nextId = s.nextId;
  const spawnAt = [...s.spawnAt];
  for (let lane = 0; lane < spawnAt.length; lane++) {
    if (s.time >= spawnAt[lane]!) {
      floaters = [...floaters, newFloater({ ...s, nextId }, rng, lane, -12)];
      nextId += 1;
      spawnAt[lane] = s.time + span(rng, t.spawnSec);
    }
  }
  return { ...s, floaters, nextId, spawnAt };
}

export function tick(s0: GoneFishinState, dt: number): GoneFishinState {
  if (s0.over) return s0;
  let s: GoneFishinState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const rng: RngState = [...s.rng];
  const st = s.stageTime + dt;
  s = drift({ ...s, stageTime: st, rng }, dt, rng);

  if (s.stage === 'aim') {
    let x = s.hookX + s.steer * GF.hookSpeed * dt;
    if (!s.steer && s.target !== null) {
      const d = s.target - s.hookX;
      x = s.hookX + Math.sign(d) * Math.min(Math.abs(d), GF.hookSpeed * dt);
    }
    return { ...s, hookX: Math.max(HOOK_X.min, Math.min(HOOK_X.max, x)) };
  }
  if (s.stage === 'drop') {
    const next = { ...s, hookY: Math.min(GF.bottom, s.hookY + GF.dropSpeed * dt) };
    const hit = touched(next);
    if (hit?.floater) {
      const f = hit.floater;
      return startReel({
        ...next,
        floaters: next.floaters.filter((x) => x.id !== f.id),
        hooked: { kind: 'resource', res: f.res, n: PZ.resources.small[s.tier] },
        hookY: GF.lanes[f.lane]!,
      });
    }
    if (hit?.chest !== undefined) {
      const k = hit.chest;
      return startReel({
        ...next,
        chests: next.chests.map((c, i) => (i === k ? { ...c, taken: true } : c)),
        hooked: { kind: 'chest' },
      });
    }
    if (next.hookY >= GF.bottom) return endCast(next, 'empty');
    return next;
  }
  if (s.stage === 'reel') {
    // The bar waits a moment after the bite, so there's time to get ready.
    if (st < GF.reelWaitSec) return s;
    const t = GF.tiers[s.tier];
    const moving = st - GF.reelWaitSec;
    const marker = Math.max(0, Math.min(1, s.marker + (s.holding ? GF.rise : -GF.fall) * dt));
    const half = s.zoneSize / 2;
    const zone =
      half +
      ((Math.sin(moving * t.zoneSpeed * Math.PI * 2 + s.zonePhase) + 1) / 2) * (1 - 2 * half);
    const above = marker > zone + half;
    const below = marker < zone - half;
    const high = above ? s.high + dt : 0;
    const low = below ? s.low + dt : 0;
    const fill = !above && !below ? s.fill + dt / t.fillSec : s.fill;
    const next = { ...s, marker, zone, high, low, fill };
    if (high >= GF.highSec) return endCast(next, 'snapped');
    if (low >= GF.lowSec) return endCast(next, 'slipped');
    if (fill >= 1) return endCast(next, 'caught');
    return next;
  }
  if (s.stage === 'after' && st >= GF.afterSec) {
    if (s.castsLeft > 0) return startCast(s);
    const turns = endTurn(s.turns, true);
    if (allDone(turns)) return { ...s, turns, over: true };
    return startTurn({ ...s, turns });
  }
  return s;
}

/** The reel starts: the zone in the middle, the marker just under it, the bar still for a moment. */
function startReel(s: GoneFishinState): GoneFishinState {
  const rng: RngState = [...s.rng];
  const half = s.zoneSize / 2;
  const zonePhase = nextFloat(rng) * Math.PI * 2;
  // Where the zone starts is where it'll be when it starts to move.
  const zone = half + ((Math.sin(zonePhase) + 1) / 2) * (1 - 2 * half);
  return {
    ...s,
    rng,
    stage: 'reel',
    stageTime: 0,
    marker: zone,
    zone,
    zoneSize: GF.tiers[s.tier].zone,
    zonePhase,
    fill: 0,
    high: 0,
    low: 0,
  };
}

/** Where the hook is drawn: sinking, reeling up with the catch bar, or coming back up. */
export function hookDrawY(s: GoneFishinState): number {
  if (s.stage === 'reel') return s.hookY - (s.hookY - GF.surface) * s.fill * 0.85;
  if (s.stage === 'after') {
    const from = s.ending === 'caught' ? GF.surface : s.endY;
    const k = Math.min(1, s.stageTime / (GF.afterSec * 0.6));
    return from + (GF.hookTop - from) * k;
  }
  return s.hookY;
}

export const result = (s: GoneFishinState): MinigameResult => winsResult(s.turns.order, s.wins);
