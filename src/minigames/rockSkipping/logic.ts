/**
 * Rock Skipping (docs/design/47-opportunities-and-new-challenges.md,
 * section 8.5): an easier Incoming Bike!. Wyatt: "press the right key at
 * the right time to properly skip it… you have to get a certain amount of
 * skips over all the hikers to win."
 *
 * - **Each hiker throws one stone,** in line order.
 * - **Each skip** shows a key in a ring that closes in. Press it before the
 *   ring closes and the stone skips on; the next ring is a little quicker.
 *   The wrong key, or too late, and the stone sinks.
 * - **The keys:** the arrows; from Tier III, A, S, D and F too. One key at a
 *   time. On a phone (60-phone-controls.md, section 8.5) each ring shows an
 *   arrow, and a swipe that way skips: the arrows only, at every tier.
 * - **The party's skips** count toward the target ([4–8] per hiker by tier).
 *   Reaching it ends the game: everyone passes. Falling short when every
 *   stone is down: everyone fails.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { pick, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const RK = BALANCE.minigames.rockSkipping;

export const ARROW_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const;
export const LETTER_KEYS = ['a', 's', 'd', 'f'] as const;

export type Stage = 'throw' | 'ring' | 'hop' | 'sunk';

export interface RockSkippingState {
  tier: Tier;
  turns: Turns;
  keys: readonly string[];
  target: number;
  total: number;
  /** This hiker's stone. */
  skips: number;
  stage: Stage;
  stageTime: number;
  ringSec: number;
  key: string;
  /** What happened at each skip, for the screen: where, and when. */
  splashes: { at: number; skip: number; sunk?: true }[];
  time: number;
  over: boolean;
  rng: RngState;
}

export function newRockSkipping(
  options: {
    tier: Tier;
    perHiker?: number;
    /** A phone: swipes, so the four arrows only (set by the screen). */
    swipes?: boolean;
  },
  order: readonly string[],
  seed: number,
): RockSkippingState {
  const t = RK.tiers[options.tier];
  return {
    tier: options.tier,
    turns: newTurns(order),
    keys: t.letters && !options.swipes ? [...ARROW_KEYS, ...LETTER_KEYS] : [...ARROW_KEYS],
    target: (options.perHiker ?? t.perHiker) * order.length,
    total: 0,
    skips: 0,
    stage: 'throw',
    stageTime: 0,
    ringSec: t.ringSec,
    key: ARROW_KEYS[0],
    splashes: [],
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
}

function nextRing(s: RockSkippingState, rng: RngState, ringSec: number): RockSkippingState {
  // Never the same key twice in a row.
  const key = pick(
    rng,
    s.keys.filter((k) => k !== s.key),
  );
  return { ...s, stage: 'ring', stageTime: 0, ringSec, key };
}

/** Everyone's done (or the target's reached): the end, with everyone passing or failing together. */
function finish(s: RockSkippingState): RockSkippingState {
  const passed = s.total >= s.target;
  const done = Object.fromEntries(s.turns.order.map((id) => [id, passed]));
  return { ...s, over: true, turns: { ...s.turns, at: s.turns.order.length, done, handoff: 0 } };
}

function sink(s: RockSkippingState): RockSkippingState {
  return {
    ...s,
    stage: 'sunk',
    stageTime: 0,
    splashes: [...s.splashes, { at: s.time, skip: s.skips, sunk: true }],
  };
}

/** A key press (lower case for letters), or a phone's swipe as its arrow. */
export function press(s: RockSkippingState, key: string): RockSkippingState {
  if (s.over || !playing(s.turns) || s.stage !== 'ring') return s;
  if (key !== s.key) return sink(s);
  const skips = s.skips + 1;
  const total = s.total + 1;
  const out: RockSkippingState = {
    ...s,
    skips,
    total,
    stage: 'hop',
    stageTime: 0,
    splashes: [...s.splashes, { at: s.time, skip: skips }],
  };
  return total >= s.target ? finish(out) : out;
}

export function tick(s0: RockSkippingState, dt: number): RockSkippingState {
  if (s0.over) return s0;
  const s: RockSkippingState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const t = s.stageTime + dt;
  const rng: RngState = [...s.rng];
  switch (s.stage) {
    case 'throw':
      return t >= RK.throwSec
        ? { ...nextRing(s, rng, RK.tiers[s.tier].ringSec), rng }
        : { ...s, stageTime: t };
    case 'ring':
      return t >= s.ringSec ? sink(s) : { ...s, stageTime: t };
    case 'hop':
      if (t < RK.hopSec) return { ...s, stageTime: t };
      // The far shore: the stone's done its best.
      if (s.skips >= RK.maxSkips) return sink(s);
      return { ...nextRing(s, rng, Math.max(RK.fastestSec, s.ringSec * RK.quicker)), rng };
    case 'sunk': {
      if (t < 1) return { ...s, stageTime: t };
      const turns = endTurn(s.turns, true);
      if (allDone(turns)) return finish({ ...s, turns });
      return { ...s, turns, skips: 0, stage: 'throw', stageTime: 0, splashes: [] };
    }
  }
}

/** Everyone passes or fails together; those who fail lose [1] energy. */
export const result = (s: RockSkippingState): MinigameResult =>
  quickResult(s.turns.order, () => s.total >= s.target);
