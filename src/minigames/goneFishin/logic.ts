/**
 * Citro Tub (docs/design/77-new-hikers-citro-tub-and-sounds.md, section 6):
 * Gone Fishin’s hook game (48-hikers-games-and-gallery.md, section 6.12) in
 * the tub. It keeps the id `goneFishin`. An opportunity.
 *
 * - One hiker at a time, in line order, with the tier's casts each.
 * - **Aim:** the hook slides along the top (← →, or toward the pointer).
 * - **Drop:** Space (or a click) drops it. It sinks, and **the first thing
 *   it touches is hooked**: a Citro bottle drifting by (left to right, in
 *   three lanes: top, middle and deep) or a chest on the bottom (an item).
 *   Touching nothing, it comes back up empty.
 * - **The bottles:** each one's tag shows what's inside, rolled when it's
 *   made: a resource, a stat or a condition. A top bottle holds a small
 *   prize, a middle one a medium prize and a deep one a big prize.
 * - **The reel** (82-woods-monster-citro-tub-and-fixes.md, section 2), like
 *   Stardew Valley's: the bar waits [1 s], then the catch moves up and down
 *   it by itself. Hold to raise the green zone, let go to lower it (Sketchy
 *   Bridge's physics, `quick/zoneBar.ts`). While the catch is in the zone
 *   the catch bar fills; outside, it drains. Outside too long in a row and
 *   the line snaps. Each depth has its own reel: deeper takes longer, with a
 *   smaller zone and a faster catch that sometimes darts; a chest is hardest.
 * - Plush hikers get Morale in place of Appetite, as Raccoon Shuffle's
 *   prizes do.
 *
 * Pure and seeded; scene units (320 × 240), y down. The screen sends steer,
 * aim, press and release.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  addPrize,
  prizeLabel,
  winsResult,
  type Prize,
  type PrizeSize,
  type StatName,
} from '../prizes/prizes';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import { BAR_H, dart, inZone, moveZone, nextPick, nextTarget, toward } from '../quick/zoneBar';
import type { MinigameResult, Tier, Win } from '../types';

const GF = BALANCE.minigames.goneFishin;
const PZ = BALANCE.minigames.prizes;

/** How far the hook can slide (scene x). */
export const HOOK_X = { min: 24, max: 296 } as const;

/** The three lanes, top to deep, then the chests on the bottom. */
export type Depth = 'top' | 'middle' | 'deep' | 'chest';
export const LANE_DEPTHS: readonly Depth[] = ['top', 'middle', 'deep'];
/** The prize a lane's bottles hold. */
const LANE_SIZES: readonly PrizeSize[] = ['small', 'medium', 'big'];

/** The conditions a bottle can hold. */
export type BottleCondition = 'energized' | 'inspired' | 'happy';
const CONDITIONS: readonly BottleCondition[] = ['energized', 'inspired', 'happy'];
const STATS: readonly StatName[] = ['energy', 'morale', 'appetite'];

/** What's in a bottle, as its tag shows it. */
export type Holds =
  | { kind: 'resource'; res: string; n: number }
  | { kind: 'stat'; stat: StatName; n: number }
  | { kind: 'condition'; id: BottleCondition; n: number };

/** A Citro bottle drifting in a lane. */
export interface Bottle {
  id: number;
  lane: number;
  x: number;
  speed: number;
  holds: Holds;
}

export interface Chest {
  x: number;
  taken: boolean;
}

/** What's on the hook. */
export type Hooked = { kind: 'bottle'; lane: number; holds: Holds } | { kind: 'chest' };

export type Stage = 'aim' | 'drop' | 'reel' | 'after';
export type Ending = 'caught' | 'empty' | 'snapped';

export interface GoneFishinState {
  tier: Tier;
  pool: readonly string[];
  /** Plush hikers (no Appetite: an Appetite bottle holds Morale for them). */
  plush: readonly string[];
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
  bottles: Bottle[];
  nextId: number;
  /** When each lane's next bottle comes in (game time). */
  spawnAt: number[];
  chests: Chest[];
  hooked: Hooked | null;
  /** Reel: how it goes at this depth, and the green zone (its bottom on the bar, speed and height). */
  reel: Reel;
  zoneY: number;
  zoneV: number;
  zoneH: number;
  /** The catch on the bar: its height, where it's heading, and when it picks again (reel time). */
  iconY: number;
  iconTo: number;
  retargetAt: number;
  /** The catch bar (0–1), and how long the catch has been out of the zone in a row. */
  fill: number;
  outside: number;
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

/** A stat bottle's amount by lane (77, section 6.3): Morale climbs from small; Energy and Appetite are medium, medium, big. */
function statAmount(stat: StatName, lane: number, tier: Tier): number {
  if (stat === 'morale') return PZ.morale[tier] + (GF.moraleMore[lane] ?? 0);
  return lane >= 2 ? PZ.stat.big[tier] : PZ.stat.medium[tier];
}

/**
 * What a new bottle in a lane holds, from the seed (always the same four
 * numbers from the RNG, so the other rolls stay in step).
 */
export function rollHolds(
  rng: RngState,
  lane: number,
  tier: Tier,
  pool: readonly string[],
  plush = false,
): Holds {
  const H = GF.holds;
  const roll = nextFloat(rng) * (H.resource + H.stat + H.condition);
  const which = Math.min(2, Math.floor(nextFloat(rng) * 3));
  const res = pick(rng, pool);
  const size = LANE_SIZES[lane] ?? 'small';
  if (roll < H.resource) return { kind: 'resource', res, n: PZ.resources[size][tier] };
  if (roll < H.resource + H.stat) {
    const rolled = STATS[which]!;
    // A plush hiker's Appetite bottle is Morale, the same amount (as Raccoon Shuffle's).
    const stat = plush && rolled === 'appetite' ? 'morale' : rolled;
    return { kind: 'stat', stat, n: statAmount(rolled, lane, tier) };
  }
  return { kind: 'condition', id: CONDITIONS[which]!, n: GF.conditions[lane] ?? 1 };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 'S'}`;

/** What a hooked thing gives. */
export function prizeOf(h: Hooked): Prize {
  if (h.kind === 'chest') return { kind: 'item', item: 'any' };
  const b = h.holds;
  switch (b.kind) {
    case 'resource':
      return { kind: 'resources', ids: Array.from({ length: b.n }, () => b.res) };
    case 'stat':
      return { kind: 'stat', stat: b.stat, n: b.n };
    case 'condition':
      return b.id === 'energized'
        ? {
            kind: 'condition',
            condition: { id: b.id, length: GF.energizedDays, unit: 'days', stacks: b.n },
            label: `ENERGIZED ×${b.n}`,
          }
        : {
            kind: 'condition',
            condition: { id: b.id, length: b.n, unit: 'phases' },
            label: `${b.id.toUpperCase()} FOR ${plural(b.n, 'PHASE')}`,
          };
  }
}

/** The line when a catch comes up: "YOU GOT 2 FLINT!", "YOU’RE ENERGIZED ×2!". */
export const caughtLine = (p: Prize): string =>
  p.kind === 'condition' ? `YOU’RE ${p.label}!` : `YOU GOT ${prizeLabel(p)}!`;

/** A reel: the catch bar's time, the zone's height, the catch's speed (and how far it goes), darts, and the snap. */
export interface Reel {
  fillSec: number;
  zone: number;
  iconSpeed: number;
  reach: number;
  darts: boolean;
  snapSec: number;
}

/** A depth's reel at a tier (82, section 2). */
export function reelOf(tier: Tier, depth: Depth): Reel {
  const t = GF.tiers[tier];
  const d = GF.depths[depth];
  return {
    fillSec: t.fillSec * d.fill,
    zone: t.zone * d.zone,
    iconSpeed: t.iconSpeed * d.icon,
    reach: d.icon,
    darts: d.darts,
    snapSec: d.snapSec,
  };
}

/** The depth of what's on the hook. */
export const depthOf = (h: Hooked): Depth =>
  h.kind === 'chest' ? 'chest' : (LANE_DEPTHS[h.lane] ?? 'top');

/** Whether the hiker casting now is a plush one. */
const plushNow = (s: GoneFishinState): boolean => s.plush.includes(current(s.turns) ?? '');

function newBottle(s: GoneFishinState, rng: RngState, lane: number, x: number): Bottle {
  const drift = GF.tiers[s.tier].drift;
  return {
    id: s.nextId,
    lane,
    x,
    speed: drift * (0.75 + nextFloat(rng) * 0.5),
    holds: rollHolds(rng, lane, s.tier, s.pool, plushNow(s)),
  };
}

/** The tub at a turn's start: each lane already has a few bottles drifting along it. */
function stock(s: GoneFishinState, rng: RngState): GoneFishinState {
  let out: GoneFishinState = { ...s, bottles: [], spawnAt: [] };
  const t = GF.tiers[s.tier];
  GF.lanes.forEach((_, lane) => {
    let x = -10 + nextFloat(rng) * 60;
    while (x < 330) {
      out = {
        ...out,
        bottles: [...out.bottles, newBottle(out, rng, lane, x)],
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
  options: { tier: Tier; pool: readonly string[]; casts?: number; plush?: readonly string[] },
  order: readonly string[],
  seed: number,
): GoneFishinState {
  const casts = options.casts ?? GF.tiers[options.tier].casts;
  const reel = reelOf(options.tier, 'middle');
  return startTurn({
    tier: options.tier,
    pool: options.pool,
    plush: options.plush ?? [],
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
    bottles: [],
    nextId: 0,
    spawnAt: [],
    chests: [],
    hooked: null,
    ...barAtStart(reel),
    ending: null,
    won: null,
    endY: GF.hookTop,
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  });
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

/** Whether the reel is still waiting (the first second after a bite). */
export const reelWaiting = (s: GoneFishinState): boolean =>
  s.stage === 'reel' && s.stageTime < GF.reelWaitSec;

/** How close to a bottle the hook must pass to hook it. */
export const HOOK_REACH = GF.hookR + 4;

/** The thing the sinking hook touches now, if any: the first bottle or chest in reach. */
function touched(s: GoneFishinState): { bottle?: Bottle; chest?: number } | null {
  for (const b of s.bottles) {
    const y = GF.lanes[b.lane]!;
    if (Math.hypot(b.x - s.hookX, y - s.hookY) <= HOOK_REACH) return { bottle: b };
  }
  if (s.hookY >= GF.bottom - 8) {
    const k = s.chests.findIndex((c) => !c.taken && Math.abs(c.x - s.hookX) <= GF.hookR + 6);
    if (k >= 0) return { chest: k };
  }
  return null;
}

/** The bottles drift along, leave on the right, and new ones come in on the left. */
function drift(s: GoneFishinState, dt: number, rng: RngState): GoneFishinState {
  const t = GF.tiers[s.tier];
  let bottles = s.bottles.map((b) => ({ ...b, x: b.x + b.speed * dt })).filter((b) => b.x < 336);
  let nextId = s.nextId;
  const spawnAt = [...s.spawnAt];
  for (let lane = 0; lane < spawnAt.length; lane++) {
    if (s.time >= spawnAt[lane]!) {
      bottles = [...bottles, newBottle({ ...s, nextId }, rng, lane, -12)];
      nextId += 1;
      spawnAt[lane] = s.time + span(rng, t.spawnSec);
    }
  }
  return { ...s, bottles, nextId, spawnAt };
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
    if (hit?.bottle) {
      const b = hit.bottle;
      return startReel({
        ...next,
        bottles: next.bottles.filter((x) => x.id !== b.id),
        hooked: { kind: 'bottle', lane: b.lane, holds: b.holds },
        hookY: GF.lanes[b.lane]!,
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
    const next = reelTick(s, dt, rng);
    if (next.fill >= 1) return endCast(next, 'caught');
    // Only time out of the zone snaps it, never an empty catch bar.
    if (next.outside >= next.reel.snapSec) return endCast(next, 'snapped');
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

/** The bar before it moves: the catch in the middle, the zone around it. */
function barAtStart(
  reel: Reel,
): Pick<
  GoneFishinState,
  'reel' | 'zoneY' | 'zoneV' | 'zoneH' | 'iconY' | 'iconTo' | 'retargetAt' | 'fill' | 'outside'
> {
  const middle = BAR_H / 2;
  return {
    reel,
    zoneY: middle - reel.zone / 2,
    zoneV: 0,
    zoneH: reel.zone,
    iconY: middle,
    iconTo: middle,
    retargetAt: 0,
    fill: 0,
    outside: 0,
  };
}

/** The reel starts, at its depth's speed; the bar is still for a moment. */
const startReel = (s: GoneFishinState): GoneFishinState => ({
  ...s,
  ...barAtStart(reelOf(s.tier, s.hooked ? depthOf(s.hooked) : 'middle')),
  stage: 'reel',
  stageTime: 0,
});

/** One moment of reeling: the zone, the catch, then the catch bar and the snap. */
function reelTick(s0: GoneFishinState, dt: number, rng: RngState): GoneFishinState {
  const { reel } = s0;
  let s: GoneFishinState = { ...s0, ...moveZone(s0, s0.holding, dt) };
  // The catch picks a new height every so often, and eases toward it.
  if (s.stageTime >= s.retargetAt) {
    s = {
      ...s,
      iconTo: nextTarget(s.iconY, rng, reel.reach),
      retargetAt: s.stageTime + nextPick(rng),
      // A dart: a sudden jump, from the deep (never as the bar starts).
      iconY: s.iconY + (reel.darts && s.retargetAt > 0 ? dart(rng) : 0),
    };
  }
  const iconY = toward(s.iconY, s.iconTo, reel.iconSpeed * dt);
  s = { ...s, iconY: Math.max(0, Math.min(BAR_H, iconY)) };
  const step = dt / reel.fillSec;
  return inZone(s)
    ? { ...s, fill: s.fill + step, outside: 0 }
    : { ...s, fill: Math.max(0, s.fill - step * GF.drain), outside: s.outside + dt };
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
