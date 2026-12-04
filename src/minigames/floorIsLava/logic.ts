/**
 * Floor Is Lava (docs/design/47-opportunities-and-new-challenges.md,
 * section 8.7): a platformer up the inside of a cinder cone while the lava
 * rises. A passing challenge, Lava Lands only.
 *
 * - **One hiker at a time** climbs the same ledges; the lava starts below
 *   each one and rises at the tier's pace.
 * - **Controls:** left and right, and jump. A jump pressed a moment early,
 *   or just after stepping off a ledge, still counts. Ledges are one-way:
 *   jump up through them, land on top.
 * - **Pass:** reach the rim. **Fail:** the lava catches you (go back, and
 *   Burning).
 * - **By tier:** a taller climb and faster lava; crumbling ledges (Tier
 *   II), moving ledges and lava bursts (Tier IV), and the hot floor (Tier
 *   V): faster, and harder to stop.
 *
 * Pure and seeded. World units, y down: the rim is at 0, the base at
 * `height`.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passingResult } from '../passing';
import { allDone, endTurn, newTurns, playing, tickTurns, type Turns } from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const FL = BALANCE.minigames.floorIsLava;

export interface Ledge {
  /** Its left end and top at rest, and its width. */
  x: number;
  y: number;
  w: number;
  crumbles: boolean;
  moves: boolean;
  phase: number;
}

export type Stage = 'climb' | 'rim' | 'caught';

export interface FloorIsLavaState {
  tier: Tier;
  turns: Turns;
  height: number;
  ledges: Ledge[];
  stage: Stage;
  stageTime: number;
  /** The hiker's feet (middle), speed, and the ledge they stand on (-1: in the air). */
  x: number;
  y: number;
  vx: number;
  vy: number;
  on: number;
  /** Since leaving the ground, and since jump was pressed (for the forgiving jump). */
  airTime: number;
  jumpAt: number;
  /** Held: -1 left, 1 right, 0 neither. */
  dir: number;
  lava: number;
  /** Ledges that have crumbled, and when each started to (turn time). */
  crumbling: Record<number, number>;
  /** Lava bursts: where, and when they started (turn time). */
  bursts: { x: number; at: number }[];
  nextBurst: number;
  turnTime: number;
  outcomes: Record<string, 'rim' | 'caught'>;
  time: number;
  over: boolean;
  rng: RngState;
}

const right = FL.left + FL.width;

function makeLedges(tier: Tier, height: number, rng: RngState): Ledge[] {
  const t = FL.tiers[tier];
  const span = (a: readonly [number, number]) => a[0] + nextFloat(rng) * (a[1] - a[0]);
  // The base: the whole floor.
  const out: Ledge[] = [
    { x: FL.left, y: height, w: FL.width, crumbles: false, moves: false, phase: 0 },
  ];
  let mid = FL.left + FL.width / 2;
  let y = height;
  const add = (top: number) => {
    const w = span(FL.ledge.w);
    mid = Math.max(
      FL.left + w / 2,
      Math.min(right - w / 2, mid + (nextFloat(rng) * 2 - 1) * FL.ledge.dx),
    );
    const special = nextFloat(rng);
    out.push({
      x: mid - w / 2,
      y: top,
      w,
      crumbles: special < t.crumble,
      moves: special >= t.crumble && special < t.crumble + t.moving,
      phase: nextFloat(rng) * Math.PI * 2,
    });
  };
  for (;;) {
    const next = y - span(FL.ledge.gapY);
    if (next < FL.ledge.gapY[0]) break;
    add(next);
    y = next;
  }
  // The last step to the rim is never more than a jump.
  if (y > FL.ledge.gapY[1]) add(y / 2);
  // The rim.
  out.push({ x: FL.left, y: 0, w: FL.width, crumbles: false, moves: false, phase: 0 });
  return out;
}

/** A ledge's left end now (moving ones slide back and forth). */
export function ledgeX(l: Ledge, turnTime: number): number {
  if (!l.moves) return l.x;
  const x = l.x + Math.sin((turnTime / FL.move.sec) * Math.PI * 2 + l.phase) * FL.move.amp;
  return Math.max(FL.left, Math.min(right - l.w, x));
}

/** Whether a ledge is still there (a crumbling one is gone once it's crumbled). */
export const ledgeThere = (s: FloorIsLavaState, k: number): boolean =>
  s.crumbling[k] === undefined || s.turnTime - s.crumbling[k]! < FL.crumbleSec;

function startTurn(s: FloorIsLavaState): FloorIsLavaState {
  return {
    ...s,
    stage: 'climb',
    stageTime: 0,
    x: FL.left + 24,
    y: s.height,
    vx: 0,
    vy: 0,
    on: 0,
    airTime: 0,
    jumpAt: -9,
    dir: 0,
    lava: s.height + FL.lavaStart,
    crumbling: {},
    bursts: [],
    nextBurst: 2,
    turnTime: 0,
  };
}

export function newFloorIsLava(
  options: { tier: Tier; height?: number },
  order: readonly string[],
  seed: number,
): FloorIsLavaState {
  const rng = seedRng(seed);
  const height = options.height ?? FL.tiers[options.tier].height;
  return startTurn({
    tier: options.tier,
    turns: newTurns(order),
    height,
    ledges: makeLedges(options.tier, height, rng),
    stage: 'climb',
    stageTime: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    on: 0,
    airTime: 0,
    jumpAt: -9,
    dir: 0,
    lava: 0,
    crumbling: {},
    bursts: [],
    nextBurst: 0,
    turnTime: 0,
    outcomes: {},
    time: 0,
    over: order.length === 0,
    rng,
  });
}

/** Holding left (-1), right (1) or neither (0). */
export const steer = (s: FloorIsLavaState, dir: number): FloorIsLavaState =>
  s.dir === dir ? s : { ...s, dir: Math.sign(dir) };

/** Jump pressed. */
export const jump = (s: FloorIsLavaState): FloorIsLavaState =>
  s.over || !playing(s.turns) || s.stage !== 'climb' ? s : { ...s, jumpAt: s.turnTime };

function finish(s: FloorIsLavaState, how: 'rim' | 'caught'): FloorIsLavaState {
  const id = s.turns.order[s.turns.at]!;
  return { ...s, stage: how, stageTime: 0, outcomes: { ...s.outcomes, [id]: how } };
}

export function tick(s0: FloorIsLavaState, dt: number): FloorIsLavaState {
  if (s0.over) return s0;
  let s: FloorIsLavaState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.stage !== 'climb') {
    const t = s.stageTime + dt;
    if (t < 1.4) return { ...s, stageTime: t };
    const turns = endTurn(s.turns, s.stage === 'rim');
    if (allDone(turns)) return { ...s, turns, over: true };
    return startTurn({ ...s, turns });
  }
  const tier = FL.tiers[s.tier];
  const turnTime = s.turnTime + dt;
  s = { ...s, turnTime, lava: s.lava - tier.lava * dt };
  // Running: toward the held side; on the hot floor faster and slippier.
  const run = FL.run * (tier.hot ? FL.hot.run : 1);
  const accel = FL.accel * (tier.hot ? FL.hot.accel : 1);
  const want = s.dir * run;
  const dv = Math.max(-accel * dt, Math.min(accel * dt, want - s.vx));
  let vx = s.vx + dv;
  // Jumping: from the ground, or just after leaving it.
  let vy = s.vy;
  let on = s.on;
  let airTime = on >= 0 ? 0 : s.airTime + dt;
  let jumpAt = s.jumpAt;
  if (turnTime - jumpAt <= FL.bufferSec && (on >= 0 || airTime <= FL.coyoteSec)) {
    vy = -FL.jumpV;
    on = -1;
    airTime = FL.coyoteSec + 1;
    jumpAt = -9;
  }
  // Standing on a ledge: carried by a moving one, dropped by a crumbled one.
  let x = s.x;
  const y = s.y;
  const crumbling = { ...s.crumbling };
  if (on >= 0) {
    const l = s.ledges[on]!;
    x += ledgeX(l, turnTime) - ledgeX(l, s.turnTime);
    if (l.crumbles && crumbling[on] === undefined) crumbling[on] = turnTime;
    const lx = ledgeX(l, turnTime);
    const gone = crumbling[on] !== undefined && turnTime - crumbling[on]! >= FL.crumbleSec;
    if (gone || x < lx - FL.hikerW / 2 || x > lx + l.w + FL.hikerW / 2) on = -1;
  }
  if (on < 0) vy += FL.gravity * dt;
  else vy = 0;
  const nx = Math.max(FL.left + FL.hikerW / 2, Math.min(right - FL.hikerW / 2, x + vx * dt));
  if (nx !== x + vx * dt) vx = 0;
  let ny = y + vy * dt;
  // Landing: coming down through a ledge's top.
  if (on < 0 && vy > 0) {
    for (let k = 0; k < s.ledges.length; k++) {
      const l = s.ledges[k]!;
      if (!ledgeThereAt(crumbling, k, turnTime)) continue;
      const lx = ledgeX(l, turnTime);
      if (y <= l.y && ny >= l.y && nx >= lx - FL.hikerW / 2 && nx <= lx + l.w + FL.hikerW / 2) {
        ny = l.y;
        vy = 0;
        on = k;
        break;
      }
    }
  }
  s = { ...s, x: nx, y: ny, vx, vy, on, airTime, jumpAt, crumbling };
  if (on === s.ledges.length - 1) return finish(s, 'rim');
  // Lava bursts (Tier IV and up).
  if (tier.bursts && turnTime >= s.nextBurst) {
    const rng: RngState = [...s.rng];
    const span = FL.burst.everySec;
    s = {
      ...s,
      rng,
      bursts: [
        ...s.bursts.filter((b) => turnTime - b.at < FL.burst.sec),
        { x: FL.left + nextFloat(rng) * FL.width, at: turnTime },
      ],
      nextBurst: turnTime + span[0] + nextFloat(rng) * (span[1] - span[0]),
    };
  }
  if (s.y >= s.lava - 1) return finish(s, 'caught');
  for (const b of s.bursts) {
    const age = turnTime - b.at;
    if (age > FL.burst.sec) continue;
    const top = s.lava - Math.sin((age / FL.burst.sec) * Math.PI) * FL.burst.up;
    if (Math.abs(b.x - s.x) < 7 && s.y >= top) return finish(s, 'caught');
  }
  return s;
}

const ledgeThereAt = (crumbling: Record<number, number>, k: number, t: number): boolean =>
  crumbling[k] === undefined || t - crumbling[k]! < FL.crumbleSec;

/** Reached the rim: moves on. Caught: goes back (and Burning). */
export function result(s: FloorIsLavaState): MinigameResult {
  const order = s.turns.order;
  return passingResult(
    order,
    s.tier,
    order.filter((id) => s.outcomes[id] === 'rim'),
    {},
  );
}
