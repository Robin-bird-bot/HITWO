/**
 * Coastal Cliff (docs/design/47-opportunities-and-new-challenges.md,
 * section 8.6): Sneaker Wave becomes a running jump onto a goal zone at
 * the cliff's edge. A passing challenge, Oregon Coast only.
 *
 * - **The opening:** the screen shows the cliff's edge and the goal zone,
 *   then pans back to the hikers.
 * - **One hiker at a time:** a power meter sweeps up and down; press to
 *   jump with that power. From Tier III a crosswind (the flag) pushes the
 *   jump; at Tier V the tide slides the zone back and forth.
 * - **Two ways to fail** (Wyatt): short of the zone, the hiker goes back;
 *   past it, over the edge, they stay on the tile with a Fall (`fell`).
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

export type Stage = 'intro' | 'meter' | 'run' | 'flight' | 'landed';
export type Landing = 'made' | 'short' | 'over';

export interface CoastalCliffState {
  tier: Tier;
  turns: Turns;
  zone: number;
  stage: Stage;
  stageTime: number;
  /** This hiker's wind (world units the landing moves), and the meter's start. */
  wind: number;
  meterAt: number;
  power: number;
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

/** The power meter now (0–1): up and down over the tier's sweep. */
export function meterAt(s: CoastalCliffState): number {
  const k = ((s.time - s.meterAt) / CC.tiers[s.tier].meterSec) % 2;
  return k < 1 ? k : 2 - k;
}

/** Where a jump with this power lands (before the wind). */
export const reach = (power: number): number =>
  CC.launchX + CC.jump[0] + power * (CC.jump[1] - CC.jump[0]);

function startJumper(s: CoastalCliffState, rng: RngState): CoastalCliffState {
  const w = CC.tiers[s.tier].wind;
  return {
    ...s,
    stage: 'meter',
    stageTime: 0,
    meterAt: s.time,
    wind: (nextFloat(rng) * 2 - 1) * w,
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
    meterAt: 0,
    power: 0,
    landX: 0,
    landing: null,
    outcomes: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
}

/** Press: jump with the meter's power now. */
export function jump(s: CoastalCliffState): CoastalCliffState {
  if (s.over || !playing(s.turns) || s.stage !== 'meter') return s;
  const power = meterAt(s);
  return { ...s, stage: 'run', stageTime: 0, power, landX: reach(power) + s.wind };
}

export function tick(s0: CoastalCliffState, dt: number): CoastalCliffState {
  if (s0.over) return s0;
  const s: CoastalCliffState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const t = s.stageTime + dt;
  const rng: RngState = [...s.rng];
  switch (s.stage) {
    case 'intro':
      return t >= CC.introSec + CC.panSec
        ? { ...startJumper(s, rng), rng }
        : { ...s, stageTime: t };
    case 'meter':
      return { ...s, stageTime: t };
    case 'run':
      return t >= CC.runSec ? { ...s, stage: 'flight', stageTime: 0 } : { ...s, stageTime: t };
    case 'flight': {
      if (t < CC.flightSec) return { ...s, stageTime: t };
      const z = zoneAt(s, s.time);
      const landing: Landing = s.landX < z.from ? 'short' : s.landX > z.to ? 'over' : 'made';
      const id = current(s.turns)!;
      return {
        ...s,
        stage: 'landed',
        stageTime: 0,
        landing,
        outcomes: { ...s.outcomes, [id]: landing },
      };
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

/** Made it: moves on. Short: goes back. Over the edge: fails, but stays (with a Fall). */
export function result(s: CoastalCliffState): MinigameResult {
  const order = s.turns.order;
  const passed = order.filter((id) => s.outcomes[id] === 'made');
  return {
    ...passingResult(order, s.tier, passed, {}),
    fell: order.filter((id) => s.outcomes[id] === 'over'),
  };
}
