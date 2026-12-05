/**
 * Coastal Cliff (docs/design/47-opportunities-and-new-challenges.md,
 * section 8.6; the run then jump, 48-hikers-games-and-gallery.md, section
 * 6.6): a running jump onto a goal zone at the cliff's edge. A passing
 * challenge, Oregon Coast only.
 *
 * - **The opening:** the screen shows the cliff's edge and the goal zone,
 *   then pans back to the hikers.
 * - **One hiker at a time, run then jump** (as in Mario & Sonic at the
 *   Olympics):
 *   1. Mash (Space, or alternate A/D or ← →, or tap) to fill the speed bar.
 *      It drains a little all the time (slower at Tier I). The first press
 *      starts the run.
 *   2. Near the rock at the end of the run-up the game slows down and shows
 *      a key prompt. When you press sets the takeoff point, and how close to
 *      the rock sets the takeoff's quality.
 *   3. Miss the prompt: you trip on the rock, the same as short.
 * - **The distance** is speed × the takeoff's quality, from the takeoff
 *   point. From Tier III a crosswind (the flag) pushes the jump; at Tier V
 *   the tide slides the zone back and forth.
 * - **Ways to fail** (Wyatt): short of the zone (or tripped), the hiker goes
 *   back; past it, over the edge, they stay on the tile with a Fall (`fell`).
 *
 * Pure and seeded. World units: the cliff top runs from 0 to `edgeX`.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passingResult } from '../passing';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const CC = BALANCE.minigames.coastalCliff;

/** `ready`: waiting for the first press. `prompt`: slowed down near the rock. */
export type Stage = 'intro' | 'ready' | 'run' | 'prompt' | 'flight' | 'landed';
export type Landing = 'made' | 'short' | 'trip' | 'over';
/** A mash press: Space and taps have no side; A/D and ← → only count when the side changes. */
export type MashSide = 'left' | 'right' | null;

export interface CoastalCliffState {
  tier: Tier;
  turns: Turns;
  zone: number;
  stage: Stage;
  /** Seconds in this stage (real time, even while slowed down). */
  stageTime: number;
  /** This hiker's wind (world units the landing moves). */
  wind: number;
  /** The speed bar (0–1); held still once the prompt shows. */
  speed: number;
  /** The last side mashed (A/D, ← →). */
  lastSide: MashSide;
  /** The jumper's place on the run-up, and where they took off. */
  x: number;
  takeoffX: number;
  /** The takeoff's quality (worst to 1). */
  quality: number;
  /** Where this hiker lands, and how it went. */
  landX: number;
  landing: Landing | null;
  outcomes: Record<string, Landing>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** The goal zone now: it ends at the edge, and the tide slides it at Tier V. */
export function zoneAt(
  s: Pick<CoastalCliffState, 'tier' | 'zone'>,
  time: number,
): { from: number; to: number } {
  const tide = CC.tiers[s.tier].tide * Math.sin((time / CC.tideSec) * Math.PI * 2);
  // The tide only ever pulls it back from the edge.
  const to = CC.edgeX - CC.edgeMargin + Math.min(0, tide);
  return { from: to - s.zone, to };
}

/** Where the prompt shows: `promptDist` before the rock. */
export const promptX = (): number => CC.rockX - CC.promptDist;

/** The run's pace at a speed (world units a second, before slowing down). */
export const paceAt = (speed: number): number => CC.runPace[0] + speed * CC.runPace[1];

/** The takeoff's quality at a place: the worst as the prompt shows, 1 right at the rock. */
export function takeoffQuality(x: number): number {
  const k = Math.max(0, Math.min(1, (x - promptX()) / CC.promptDist));
  return CC.worstTakeoff + (1 - CC.worstTakeoff) * k;
}

/** Where a jump lands (before the wind): speed × the takeoff's quality, from the takeoff point. */
export const reach = (takeoffX: number, speed: number, quality: number): number =>
  takeoffX + CC.jump[0] + speed * quality * (CC.jump[1] - CC.jump[0]);

function startJumper(s: CoastalCliffState, rng: RngState): CoastalCliffState {
  const w = CC.tiers[s.tier].wind;
  return {
    ...s,
    stage: 'ready',
    stageTime: 0,
    wind: (nextFloat(rng) * 2 - 1) * w,
    speed: 0,
    lastSide: null,
    x: CC.startX,
    takeoffX: CC.startX,
    quality: 0,
    landing: null,
  };
}

export function newCoastalCliff(
  options: { tier: Tier; zone?: number },
  order: readonly string[],
  seed: number,
): CoastalCliffState {
  return {
    tier: options.tier,
    turns: newTurns(order),
    zone: options.zone ?? CC.tiers[options.tier].zone,
    stage: 'intro',
    stageTime: 0,
    wind: 0,
    speed: 0,
    lastSide: null,
    x: CC.startX,
    takeoffX: CC.startX,
    quality: 0,
    landX: 0,
    landing: null,
    outcomes: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
}

/** A mash press: more speed (the first one starts the run). Ignored once the prompt shows. */
export function mash(s: CoastalCliffState, side: MashSide = null): CoastalCliffState {
  if (s.over || !playing(s.turns) || (s.stage !== 'ready' && s.stage !== 'run')) return s;
  if (side !== null && side === s.lastSide) return s;
  return {
    ...s,
    stage: 'run',
    stageTime: s.stage === 'ready' ? 0 : s.stageTime,
    speed: Math.min(1, s.speed + CC.pressGain),
    lastSide: side ?? s.lastSide,
  };
}

/**
 * The prompt's press: jump from here. `tap`: a click or tap, which only
 * counts once the prompt has been up a moment (so mashing doesn't jump).
 */
export function jump(s: CoastalCliffState, via: 'key' | 'tap' = 'key'): CoastalCliffState {
  if (s.over || !playing(s.turns) || s.stage !== 'prompt') return s;
  if (via === 'tap' && s.stageTime < CC.tapLockSec) return s;
  const quality = takeoffQuality(s.x);
  return {
    ...s,
    stage: 'flight',
    stageTime: 0,
    takeoffX: s.x,
    quality,
    landX: reach(s.x, s.speed, quality) + s.wind,
  };
}

function landed(s: CoastalCliffState, landing: Landing): CoastalCliffState {
  const id = current(s.turns)!;
  return {
    ...s,
    stage: 'landed',
    stageTime: 0,
    landing,
    outcomes: { ...s.outcomes, [id]: landing },
  };
}

export function tick(s0: CoastalCliffState, dt: number): CoastalCliffState {
  if (s0.over) return s0;
  // Slowed down at the prompt: the world (and the tide) moves at `slowMo`.
  const slow = s0.stage === 'prompt' ? CC.slowMo : 1;
  const s: CoastalCliffState = {
    ...s0,
    time: s0.time + dt * slow,
    turns: tickTurns(s0.turns, dt),
  };
  if (!playing(s.turns)) return s;
  const t = s.stageTime + dt;
  const rng: RngState = [...s.rng];
  switch (s.stage) {
    case 'intro':
      return t >= CC.introSec + CC.panSec
        ? { ...startJumper(s, rng), rng }
        : { ...s, stageTime: t };
    case 'ready':
      return { ...s, stageTime: t };
    case 'run': {
      const x = s.x + paceAt(s.speed) * dt;
      const speed = Math.max(0, s.speed - CC.tiers[s.tier].drain * dt);
      if (x >= promptX()) return { ...s, stage: 'prompt', stageTime: 0, x, speed };
      return { ...s, stageTime: t, x, speed };
    }
    case 'prompt': {
      const x = s.x + paceAt(s.speed) * dt * slow;
      // Reached the rock without jumping: tripped.
      if (x >= CC.rockX)
        return landed({ ...s, x: CC.rockX, takeoffX: CC.rockX, landX: CC.rockX }, 'trip');
      return { ...s, stageTime: t, x };
    }
    case 'flight': {
      if (t < CC.flightSec) return { ...s, stageTime: t };
      const z = zoneAt(s, s.time);
      return landed(s, s.landX < z.from ? 'short' : s.landX > z.to ? 'over' : 'made');
    }
    case 'landed': {
      if (t < 1.4) return { ...s, stageTime: t };
      const turns = endTurn(s.turns, s.landing === 'made');
      const next = { ...s, turns };
      if (allDone(turns)) return { ...next, over: true };
      return { ...startJumper(next, rng), rng };
    }
  }
}

/** Made it: moves on. Short or tripped: goes back. Over the edge: fails, but stays (with a Fall). */
export function result(s: CoastalCliffState): MinigameResult {
  const order = s.turns.order;
  const passed = order.filter((id) => s.outcomes[id] === 'made');
  return {
    ...passingResult(order, s.tier, passed, {}),
    fell: order.filter((id) => s.outcomes[id] === 'over'),
  };
}
