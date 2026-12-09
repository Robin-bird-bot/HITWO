/**
 * Rope Swing (docs/design/47-opportunities-and-new-challenges.md, section
 * 8.1): one button to swing across a river gorge on ropes. A passing
 * challenge.
 *
 * - **The scene:** side view. The hiker on the left ledge; ropes hang from
 *   branches over the gap, each swinging on its own timing; the landing
 *   ledge on the right.
 * - **One button** does everything: jump from the ledge, let go of a rope,
 *   let go of the last one to reach the landing ledge. A jump flies at the
 *   rope end's speed (let go on the forward swing to fly far). Passing near
 *   a rope's end grabs it.
 * - **Miss:** the hiker falls into the river and fails (go back, and a
 *   Fall). **The landing ledge:** pass. Landing back on the start ledge is
 *   no harm: try again.
 * - **By tier:** a longer course with more ropes; the landing arc on every
 *   rope (I), the first only (II) or none; wind gusts from Tier III; frayed
 *   ropes that snap [1.2 s] after a grab from Tier IV.
 *
 * The longer course, the camera and the power bar
 * (52-gallery-dodge-biome-games-and-muffin.md, section 5):
 *
 * - **The course** is [2] screens long at Tier I up to [4] at Tier V, with
 *   the ropes [1.5]× as far apart as before; they fill it, so there are more
 *   by tier.
 * - **The camera** follows the hiker sideways, easing, keeping them a third
 *   of the way in from the left, and stops at the course's ends.
 * - **The power bar:** holding (`press`) starts a bar that climbs and falls,
 *   one sweep up and down in [1.0–0.7] s by tier; letting go (`release`)
 *   jumps, off the ledge or off the rope, at the swing's speed plus the
 *   bar's power × [boost], the way the hiker is going. A tap jumps with
 *   almost no power, as before.
 *
 * Grab anywhere, red tops (57-minigame-changes.md, section 3):
 *
 * - **The whole rope grabs:** hands passing within [8] of any point on a
 *   rope grab it (the knot keeps its own reach, [13]). A grab above the knot
 *   slides the hiker down to it (`slide`) at [150] a second, riding the
 *   swing; letting go does nothing while sliding.
 * - **Red tops** (Tier III and up): the top share of every rope (by tier)
 *   is red. Grabbing there slips (`slip`, [0.3] s), then the hiker drops
 *   from there with no push and can't grab another rope on the way down:
 *   a fall, like a miss.
 *
 * Pure and seeded; scene units (a screen is 320 × 240), y down, x along the
 * course from its left end. The hiker's point is their hands; their feet are
 * `FEET` below.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passingResult } from '../passing';
import { allDone, endTurn, newTurns, playing, tickTurns, type Turns } from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const RW = BALANCE.minigames.ropeSwing;
/** From the hands to the feet. */
export const FEET = 18;

export interface Rope {
  x: number;
  length: number;
  periodSec: number;
  /** The swing's most angle (radians) and where in the swing it starts. */
  swing: number;
  phase: number;
  frayed: boolean;
}

/** `slide`: grabbed above the knot, sliding down to it. `slip`: grabbed the red, about to fall. */
export type Stage = 'ledge' | 'flight' | 'slide' | 'slip' | 'hang' | 'landed' | 'fell';

/** Where the landing ledge starts: a little past the last rope. */
export const landX = (s: Pick<RopeSwingState, 'ropes'>): number =>
  (s.ropes.at(-1)?.x ?? RW.firstRopeX) + RW.landPast;

/** The room between ropes (52, section 5: [1.5]× what it was). */
export const ropeGap = (): number => RW.ropeGap * RW.gapTimes;

/** How many ropes fill a tier's course: as many as fit before the landing ledge's room. */
export function ropeCount(tier: Tier): number {
  const course = RW.tiers[tier].screens * RW.screen;
  const room = course - RW.landRoom - RW.landPast - RW.firstRopeX;
  return Math.max(1, Math.floor(room / ropeGap()) + 1);
}

/** The course's length: the tier's screens, or as long as the ropes need (and at least a screen). */
function courseFor(tier: Tier, ropes: number, auto: boolean): number {
  const need = RW.firstRopeX + (ropes - 1) * ropeGap() + RW.landPast + RW.landRoom;
  return Math.max(RW.screen, auto ? RW.tiers[tier].screens * RW.screen : need, need);
}

export interface RopeSwingState {
  tier: Tier;
  turns: Turns;
  ropes: Rope[];
  stage: Stage;
  stageTime: number;
  /** The hands, and their speed (units a second). */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The rope held (or last held), and when it was let go of (game time). */
  rope: number;
  leftAt: number;
  /** Where on the held rope the hands are: 0 at its anchor, 1 at the knot. */
  grabT: number;
  /** Slipped off a red top: falling, and no rope can be grabbed on the way down. */
  slipped: boolean;
  /** A frayed rope that snapped (by index), for the screen. */
  snapped: number[];
  /** The course's length, from its left end. */
  course: number;
  /** The camera's left edge on the course. */
  camX: number;
  /** When the hold that powers up the jump started (game time), or null when not holding. */
  chargeAt: number | null;
  /**
   * Whether Space, the mouse or the button is held down. A hold that started
   * in the air starts the bar on the next grab (or back on the start ledge).
   */
  held: boolean;
  /** The wind now (units a second²), and when it next changes. */
  wind: number;
  gustUntil: number;
  outcomes: Record<string, 'across' | 'fell'>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** A rope's angle at a time (radians; 0 straight down, positive to the right). */
export const angleOf = (r: Rope, t: number): number =>
  r.swing * Math.sin((t / r.periodSec) * Math.PI * 2 + r.phase);

/** A point on a rope at a time: `t` 0 at its anchor, 1 at its end. */
export function ropePoint(r: Rope, time: number, t: number): { x: number; y: number } {
  const a = angleOf(r, time);
  return { x: r.x + Math.sin(a) * r.length * t, y: RW.anchorY + Math.cos(a) * r.length * t };
}

/** The red share of the tier's ropes (from Tier III): grabbing above it slips. */
export const redShare = (tier: Tier): number => RW.tiers[tier].red;

/**
 * Where on a rope (its `t`, 0 at the anchor) the nearest point to a spot is,
 * and how far the spot is from it.
 */
export function nearestOnRope(
  r: Rope,
  time: number,
  p: { x: number; y: number },
): { t: number; dist: number } {
  const e = ropePoint(r, time, 1);
  const dx = e.x - r.x;
  const dy = e.y - RW.anchorY;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 > 0 ? Math.max(0, Math.min(1, ((p.x - r.x) * dx + (p.y - RW.anchorY) * dy) / len2)) : 1;
  return { t, dist: Math.hypot(r.x + dx * t - p.x, RW.anchorY + dy * t - p.y) };
}

/** A rope's end, and its speed, at a time. */
export function ropeEnd(r: Rope, t: number): { x: number; y: number; vx: number; vy: number } {
  const a = angleOf(r, t);
  const da =
    r.swing * Math.cos((t / r.periodSec) * Math.PI * 2 + r.phase) * ((Math.PI * 2) / r.periodSec);
  return {
    x: r.x + Math.sin(a) * r.length,
    y: RW.anchorY + Math.cos(a) * r.length,
    vx: Math.cos(a) * r.length * da,
    vy: -Math.sin(a) * r.length * da,
  };
}

function makeRopes(tier: Tier, rng: RngState, n: number): Rope[] {
  const t = RW.tiers[tier];
  const span = (a: readonly [number, number]) => a[0] + nextFloat(rng) * (a[1] - a[0]);
  const gap = ropeGap();
  const ropes = Array.from({ length: n }, (_, k) => ({
    x: RW.firstRopeX + k * gap,
    length: span(RW.ropeLength),
    periodSec: span(t.periodSec),
    swing: (span(t.swingDeg) * Math.PI) / 180,
    phase: nextFloat(rng) * Math.PI * 2,
    frayed: false,
  }));
  // Frayed ropes: never the first.
  for (const k of shuffle(rng, ropes.map((_, i) => i).slice(1)).slice(0, t.frayed))
    ropes[k]!.frayed = true;
  return ropes;
}

const standing = { x: RW.startX, y: RW.ledgeY - FEET };

function startTurn(s: RopeSwingState): RopeSwingState {
  return {
    ...s,
    stage: 'ledge',
    stageTime: 0,
    ...standing,
    vx: 0,
    vy: 0,
    rope: -1,
    leftAt: -9,
    grabT: 1,
    slipped: false,
    snapped: [],
    chargeAt: null,
    held: false,
    // Each hiker starts with the camera at the start.
    camX: 0,
  };
}

export function newRopeSwing(
  options: { tier: Tier; ropes?: number },
  order: readonly string[],
  seed: number,
): RopeSwingState {
  const rng = seedRng(seed);
  const n = Math.max(1, options.ropes ?? ropeCount(options.tier));
  return startTurn({
    tier: options.tier,
    turns: newTurns(order),
    ropes: makeRopes(options.tier, rng, n),
    course: courseFor(options.tier, n, options.ropes === undefined),
    camX: 0,
    chargeAt: null,
    held: false,
    stage: 'ledge',
    stageTime: 0,
    ...standing,
    vx: 0,
    vy: 0,
    rope: -1,
    leftAt: -9,
    grabT: 1,
    slipped: false,
    snapped: [],
    wind: 0,
    gustUntil: 0,
    outcomes: {},
    time: 0,
    over: order.length === 0,
    rng,
  });
}

/**
 * The bar's power now, 0 to 1: it climbs from the moment the hold started
 * and falls again, one sweep up and down in the tier's `sweepSec`.
 */
export function power(s: Pick<RopeSwingState, 'chargeAt' | 'time' | 'tier'>): number {
  if (s.chargeAt === null) return 0;
  const p = (s.time - s.chargeAt) / RW.sweepSec[s.tier];
  return 1 - Math.abs(1 - 2 * (p - Math.floor(p)));
}

/** Whether the hiker can power up a jump now: on the ledge or on a rope. */
const ready = (s: RopeSwingState): boolean =>
  !s.over && playing(s.turns) && (s.stage === 'ledge' || s.stage === 'hang');

/**
 * Pressed (Space, a click, the button): the power bar starts. Pressed in
 * the air, it starts on the next grab (or back on the start ledge) instead.
 */
export function press(s: RopeSwingState): RopeSwingState {
  if (s.over || s.held) return s;
  if (!ready(s) || s.chargeAt !== null) return { ...s, held: true };
  return { ...s, held: true, chargeAt: s.time };
}

/** Let go: jump off the ledge, or let go of the rope, with the bar's power. */
export function release(s: RopeSwingState): RopeSwingState {
  if (!ready(s) || s.chargeAt === null) return s.held ? { ...s, held: false } : s;
  const v = launch(s, power(s));
  const out = {
    ...s,
    held: false,
    chargeAt: null,
    stage: 'flight' as const,
    stageTime: 0,
    vx: v.vx,
    vy: v.vy,
  };
  return s.stage === 'hang' ? { ...out, leftAt: s.time } : out;
}

/**
 * The launch: off the ledge, the jump; off a rope, the rope end's speed (×
 * `letGoBoost`). Then the power × `boost` on top, the way the hiker is
 * going (on a rope, along its swing; at the swing's end, toward its bottom).
 */
export function launch(s: RopeSwingState, p: number): { vx: number; vy: number } {
  if (s.stage !== 'hang') {
    const n = Math.hypot(RW.jump.vx, RW.jump.vy);
    const add = (p * RW.boost) / n;
    return { vx: RW.jump.vx * (1 + add), vy: RW.jump.vy * (1 + add) };
  }
  const r = s.ropes[s.rope]!;
  const e = ropeEnd(r, s.time);
  const a = angleOf(r, s.time);
  const speed = Math.hypot(e.vx, e.vy);
  // Which way along the swing: the way it's moving, or toward the bottom when it's still.
  const along =
    speed > 1e-6 ? Math.sign(e.vx * Math.cos(a) - e.vy * Math.sin(a)) : -Math.sign(a) || 1;
  const extra = p * RW.boost * along;
  return {
    vx: e.vx * RW.letGoBoost + Math.cos(a) * extra,
    vy: e.vy * RW.letGoBoost - Math.sin(a) * extra,
  };
}

/** A rope letting go on its own (a frayed one snapping): no power. */
function letGo(s: RopeSwingState, boost: number): RopeSwingState {
  const e = ropeEnd(s.ropes[s.rope]!, s.time);
  return {
    ...s,
    stage: 'flight',
    stageTime: 0,
    vx: e.vx * boost,
    vy: e.vy * boost,
    leftAt: s.time,
    chargeAt: null,
  };
}

/** Where the camera heads: the hiker a third of the way in, within the course. */
export function camTarget(s: Pick<RopeSwingState, 'x' | 'course'>): number {
  const x = s.x - RW.screen * RW.camera.third;
  return Math.max(0, Math.min(s.course - RW.screen, x));
}

function done(s: RopeSwingState, how: 'across' | 'fell'): RopeSwingState {
  const id = s.turns.order[s.turns.at]!;
  return {
    ...s,
    stage: how === 'across' ? 'landed' : 'fell',
    stageTime: 0,
    chargeAt: null,
    outcomes: { ...s.outcomes, [id]: how },
  };
}

/**
 * The rope the hands grab now, and where on it (57, section 3.1): its knot
 * within `reach` (at the knot), or any point within `grabReach`. Not the rope
 * just let go of, for a moment, nor a snapped one.
 */
export function grabbing(
  s: Pick<RopeSwingState, 'ropes' | 'rope' | 'leftAt' | 'snapped' | 'time'>,
  hands: { x: number; y: number },
): { rope: number; t: number } | null {
  for (let k = 0; k < s.ropes.length; k++) {
    if (k === s.rope && s.time - s.leftAt < RW.regrabSec) continue;
    if (s.snapped.includes(k)) continue;
    const r = s.ropes[k]!;
    const e = ropeEnd(r, s.time);
    if (Math.hypot(e.x - hands.x, e.y - hands.y) <= RW.reach) return { rope: k, t: 1 };
    const near = nearestOnRope(r, s.time, hands);
    if (near.dist <= RW.grabReach) return { rope: k, t: near.t };
  }
  return null;
}

/** One step of flight: gravity and wind; a grab, a landing or a fall. */
function fly(s: RopeSwingState, dt: number): RopeSwingState {
  const vy = s.vy + RW.gravity * dt;
  let vx = s.vx + s.wind * dt;
  let x = s.x + vx * dt;
  // The far end of the course is a wall: a long jump drops onto the landing ledge.
  const wall = s.course - RW.farWall;
  if (x > wall) {
    x = wall;
    vx = Math.min(0, vx);
  }
  const y = s.y + vy * dt;
  const next = { ...s, x, y, vx, vy };
  // A rope within reach (not the one just let go of, for a moment; none after a slip).
  const grab = s.slipped ? null : grabbing(s, { x, y });
  if (grab) {
    const r = s.ropes[grab.rope]!;
    const p = ropePoint(r, s.time, grab.t);
    const stage: Stage = grab.t >= 1 ? 'hang' : grab.t < redShare(s.tier) ? 'slip' : 'slide';
    return { ...next, stage, stageTime: 0, rope: grab.rope, grabT: grab.t, x: p.x, y: p.y };
  }
  // Feet onto a ledge, coming down.
  const feetBefore = s.y + FEET;
  const feet = y + FEET;
  if (vy > 0 && feetBefore <= RW.ledgeY && feet >= RW.ledgeY) {
    if (x >= landX(s)) return done({ ...next, y: RW.ledgeY - FEET }, 'across');
    if (x <= RW.startEdge)
      return {
        ...next,
        stage: 'ledge',
        stageTime: 0,
        ...standing,
        vx: 0,
        vy: 0,
        // Back on the start ledge, the next jump can grab again.
        slipped: false,
      };
  }
  if (y > RW.riverY || x < -10) return done(next, 'fell');
  return next;
}

export function tick(s0: RopeSwingState, dt: number): RopeSwingState {
  if (s0.over) return s0;
  const s1 = step(s0, dt);
  // The camera eases toward the hiker (after the step, so it follows where they are now).
  const to = camTarget(s1);
  const camX = s1.camX + (to - s1.camX) * Math.min(1, RW.camera.ease * dt);
  return { ...s1, camX };
}

function step(s0: RopeSwingState, dt: number): RopeSwingState {
  let s: RopeSwingState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  // Wind gusts (from Tier III).
  const most = RW.tiers[s.tier].wind;
  if (most > 0 && s.time >= s.gustUntil) {
    const rng: RngState = [...s.rng];
    const span = RW.gustSec[0] + nextFloat(rng) * (RW.gustSec[1] - RW.gustSec[0]);
    s = { ...s, rng, wind: (nextFloat(rng) * 2 - 1) * most, gustUntil: s.time + span };
  }
  if (!playing(s.turns)) return s;
  // Still held from before (pressed in the air, or before the turn began): the bar starts now.
  if (s.held && s.chargeAt === null && ready(s)) s = { ...s, chargeAt: s.time };
  const t = s.stageTime + dt;
  switch (s.stage) {
    case 'ledge':
      return { ...s, stageTime: t };
    case 'flight':
      return fly({ ...s, stageTime: t }, dt);
    case 'slide': {
      // Down to the knot, riding the swing (the time on the rope keeps counting).
      const rope = s.ropes[s.rope]!;
      const grabT = Math.min(1, s.grabT + (RW.slideSpeed / rope.length) * dt);
      const p = ropePoint(rope, s.time, grabT);
      return { ...s, stage: grabT >= 1 ? 'hang' : 'slide', stageTime: t, grabT, x: p.x, y: p.y };
    }
    case 'slip': {
      // The rope jerks; then the hiker drops from there, with no push.
      const p = ropePoint(s.ropes[s.rope]!, s.time, s.grabT);
      if (t < RW.slipSec) return { ...s, stageTime: t, x: p.x, y: p.y };
      return {
        ...s,
        stage: 'flight',
        stageTime: 0,
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        leftAt: s.time,
        slipped: true,
        chargeAt: null,
      };
    }
    case 'hang': {
      const rope = s.ropes[s.rope]!;
      if (rope.frayed && t >= RW.frayedSec)
        return { ...letGo(s, 0.6), snapped: [...s.snapped, s.rope] };
      const e = ropeEnd(rope, s.time);
      return { ...s, stageTime: t, x: e.x, y: e.y };
    }
    case 'landed':
    case 'fell': {
      if (t < 1.3)
        return {
          ...s,
          stageTime: t,
          ...(s.stage === 'fell' ? { y: Math.min(RW.riverY + 12, s.y + dt * 30) } : {}),
        };
      const turns = endTurn(s.turns, s.stage === 'landed');
      if (allDone(turns)) return { ...s, turns, over: true };
      return startTurn({ ...s, turns });
    }
  }
}

/** Whether the landing arc shows now (by tier: every rope, the first only, or none). */
export function arcShown(s: RopeSwingState): boolean {
  const arc = RW.tiers[s.tier].arc;
  if (arc === 'none' || !playing(s.turns)) return false;
  if (s.stage === 'ledge') return true;
  if (s.stage !== 'hang') return false;
  return arc === 'all' || s.rope === 0;
}

/** Where letting go now would fly, with the bar's power now: dots along the path (no wind). */
export function arc(s: RopeSwingState): { x: number; y: number }[] {
  let x = s.x;
  let y = s.y;
  const v = s.stage === 'ledge' || s.stage === 'hang' ? launch(s, power(s)) : { vx: 0, vy: 0 };
  let vy = v.vy;
  const out: { x: number; y: number }[] = [];
  const dt = RW.arcSec / RW.arcDots;
  for (let k = 0; k < RW.arcDots; k++) {
    vy += RW.gravity * dt;
    x += v.vx * dt;
    y += vy * dt;
    if (y + FEET > RW.riverY + 10) break;
    out.push({ x, y });
  }
  return out;
}

/** Across: moves on. Fell in: goes back (and the card's Fall). */
export function result(s: RopeSwingState): MinigameResult {
  const order = s.turns.order;
  return passingResult(
    order,
    s.tier,
    order.filter((id) => s.outcomes[id] === 'across'),
    {},
  );
}
