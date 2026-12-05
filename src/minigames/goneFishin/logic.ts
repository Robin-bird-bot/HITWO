/**
 * Gone Fishin’ (docs/design/47-opportunities-and-new-challenges.md, section
 * 6.5): fishing drinks out of an ice tub. An opportunity.
 *
 * - One hiker at a time, in line order, with the tier's casts each.
 * - **Cast:** hold to swing the power meter and let go; the bobber lands.
 * - **The bite:** after [1–4 s] the bobber dips; press within [0.6 s] to
 *   hook it. From Tier II, some nibbles wiggle it first: pressing on a
 *   nibble scares the drink off and wastes the cast. Missing the bite
 *   wastes it too.
 * - **The reel:** a tension bar with a green zone that drifts. Hold to
 *   raise the marker, let go to lower it. Keep it in the green while the
 *   catch bar fills. Too high too long and the line snaps; too low too long
 *   and it slips off.
 * - **The catch:** a Citro (+2 Energy), a Diet Citro (+1 Energy, +1
 *   Morale), a Big Citro (Energized for a day), a Trail Mix, or an old boot.
 *
 * Pure and seeded. The screen sends press and release.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng, weightedPick } from '../../engine/rng';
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

const CT = BALANCE.minigames.goneFishin;

export type Catch = 'citro' | 'diet' | 'big' | 'trailMix' | 'boot';
export type Stage = 'aim' | 'wait' | 'bite' | 'reel' | 'after';
export type Ending = 'caught' | 'scared' | 'missed' | 'snapped' | 'slipped';

export interface GoneFishinState {
  tier: Tier;
  turns: Turns;
  casts: number;
  castsLeft: number;
  stage: Stage;
  stageTime: number;
  /** Aim: the button is held, and since when. */
  holding: boolean;
  heldAt: number;
  /** Where the bobber landed (0 near to 1 far). */
  power: number;
  /** Wait: when the bite comes (stage time), and the nibbles before it. */
  biteAt: number;
  nibbles: number[];
  /** Reel: the marker, the zone's middle, the catch bar, and time spent too high or too low. */
  marker: number;
  zone: number;
  zoneSize: number;
  zonePhase: number;
  fill: number;
  high: number;
  low: number;
  /** How the last cast ended, and what it caught. */
  ending: Ending | null;
  caught: Catch | null;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** What a catch gives. */
export function catchPrize(c: Catch): Prize {
  switch (c) {
    case 'citro':
      return { kind: 'stat', stat: 'energy', n: CT.citroEnergy };
    case 'diet':
      return { kind: 'stat', stat: 'energy', n: CT.dietEnergy };
    case 'big':
      return {
        kind: 'condition',
        condition: { id: 'energized', length: CT.bigDays, unit: 'days' },
        label: 'ENERGIZED',
      };
    case 'trailMix':
      return { kind: 'item', item: 'trailMix' };
    case 'boot':
      return { kind: 'nothing' };
  }
}

export const CATCH_NAMES: Readonly<Record<Catch, string>> = {
  citro: 'A CITRO! +2 ENERGY',
  diet: 'A DIET CITRO! +1 ENERGY, +1 MORALE',
  big: 'A BIG CITRO! ENERGIZED',
  trailMix: 'A TRAIL MIX!',
  boot: 'AN OLD BOOT…',
};

function startCast(s: GoneFishinState): GoneFishinState {
  return { ...s, stage: 'aim', stageTime: 0, holding: false, ending: null, caught: null };
}

function startTurn(s: GoneFishinState): GoneFishinState {
  return startCast({ ...s, castsLeft: s.casts });
}

export function newGoneFishin(
  options: { tier: Tier; casts?: number },
  order: readonly string[],
  seed: number,
): GoneFishinState {
  const t = CT.tiers[options.tier];
  const casts = options.casts ?? t.casts;
  return startTurn({
    tier: options.tier,
    turns: newTurns(order),
    casts,
    castsLeft: casts,
    stage: 'aim',
    stageTime: 0,
    holding: false,
    heldAt: 0,
    power: 0,
    biteAt: 0,
    nibbles: [],
    marker: 0.4,
    zone: 0.5,
    zoneSize: t.zone,
    zonePhase: 0,
    fill: 0,
    high: 0,
    low: 0,
    ending: null,
    caught: null,
    wins: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  });
}

/** The power meter while held: up and down over `powerSec`. */
export const powerAt = (s: GoneFishinState): number => {
  const k = ((s.time - s.heldAt) / CT.powerSec) % 2;
  return k < 1 ? k : 2 - k;
};

/** Whether the bobber is wiggling for a nibble now. */
export const nibbling = (s: GoneFishinState): boolean =>
  s.stage === 'wait' && s.nibbles.some((n) => s.stageTime >= n && s.stageTime < n + CT.nibbleSec);

function endCast(s: GoneFishinState, ending: Ending, rng: RngState): GoneFishinState {
  let caught: Catch | null = null;
  let wins = s.wins;
  if (ending === 'caught') {
    caught = weightedPick<Catch>(rng, [
      { item: 'citro', weight: CT.catches.citro },
      { item: 'diet', weight: CT.catches.diet },
      { item: 'big', weight: CT.catches.big[s.tier] },
      { item: 'trailMix', weight: CT.catches.trailMix },
      { item: 'boot', weight: CT.catches.boot },
    ]);
    const id = current(s.turns)!;
    let w = addPrize(wins[id] ?? {}, catchPrize(caught));
    if (caught === 'diet') w = addPrize(w, { kind: 'stat', stat: 'morale', n: CT.dietMorale });
    wins = { ...wins, [id]: w };
  }
  return {
    ...s,
    rng,
    wins,
    stage: 'after',
    stageTime: 0,
    ending,
    caught,
    castsLeft: s.castsLeft - 1,
    holding: false,
  };
}

/** Press (mouse down, finger down, Space down). */
export function press(s: GoneFishinState): GoneFishinState {
  if (s.over || !playing(s.turns)) return s;
  const rng: RngState = [...s.rng];
  switch (s.stage) {
    case 'aim':
      return s.holding ? s : { ...s, holding: true, heldAt: s.time };
    case 'wait':
      return endCast(s, 'scared', rng);
    case 'bite': {
      const t = CT.tiers[s.tier];
      return {
        ...s,
        stage: 'reel',
        stageTime: 0,
        holding: true,
        marker: 0.45,
        zone: 0.5,
        zoneSize: t.zone,
        zonePhase: nextFloat(rng) * Math.PI * 2,
        fill: 0,
        high: 0,
        low: 0,
        rng,
      };
    }
    case 'reel':
      return { ...s, holding: true };
    default:
      return s;
  }
}

/** Release. */
export function release(s: GoneFishinState): GoneFishinState {
  if (s.over || !playing(s.turns)) return s;
  if (s.stage === 'aim' && s.holding) {
    const rng: RngState = [...s.rng];
    const t = CT.tiers[s.tier];
    const wait = CT.biteWaitSec[0] + nextFloat(rng) * (CT.biteWaitSec[1] - CT.biteWaitSec[0]);
    const count = Math.floor(nextFloat(rng) * (t.nibbles + 1));
    const nibbles = Array.from(
      { length: count },
      (_, k) => ((k + 0.5) / (count + 0.5)) * (wait - CT.nibbleSec) * 0.9,
    );
    return {
      ...s,
      rng,
      holding: false,
      power: powerAt(s),
      stage: 'wait',
      stageTime: 0,
      biteAt: wait,
      nibbles,
    };
  }
  return s.stage === 'reel' ? { ...s, holding: false } : s;
}

export function tick(s0: GoneFishinState, dt: number): GoneFishinState {
  if (s0.over) return s0;
  let s: GoneFishinState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const st = s.stageTime + dt;
  s = { ...s, stageTime: st };
  const rng: RngState = [...s.rng];
  if (s.stage === 'wait' && st >= s.biteAt) return { ...s, stage: 'bite', stageTime: 0 };
  if (s.stage === 'bite' && st >= CT.biteSec) return endCast(s, 'missed', rng);
  if (s.stage === 'reel') {
    const t = CT.tiers[s.tier];
    const marker = Math.max(0, Math.min(1, s.marker + (s.holding ? CT.rise : -CT.fall) * dt));
    const half = s.zoneSize / 2;
    const zone =
      half + ((Math.sin(st * t.zoneSpeed * Math.PI * 2 + s.zonePhase) + 1) / 2) * (1 - 2 * half);
    const above = marker > zone + half;
    const below = marker < zone - half;
    const high = above ? s.high + dt : 0;
    const low = below ? s.low + dt : 0;
    const fill = !above && !below ? s.fill + dt / t.fillSec : s.fill;
    const next = { ...s, marker, zone, high, low, fill };
    if (high >= CT.highSec) return endCast(next, 'snapped', rng);
    if (low >= CT.lowSec) return endCast(next, 'slipped', rng);
    if (fill >= 1) return endCast(next, 'caught', rng);
    return next;
  }
  if (s.stage === 'after' && st >= 1.4) {
    if (s.castsLeft > 0) return startCast(s);
    const turns = endTurn(s.turns, true);
    if (allDone(turns)) return { ...s, turns, over: true };
    return startTurn({ ...s, turns });
  }
  return s;
}

export const result = (s: GoneFishinState): MinigameResult => winsResult(s.turns.order, s.wins);
