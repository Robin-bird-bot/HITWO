/**
 * Shadow Puppets' rules (89-co-op-games.md, section 9; 97-co-op-changes.md,
 * section 6): each player picks a shape for each of their hands. All the
 * shadows fall on the same spot, over each other, and together they have to
 * make the shape on the tent wall. Any hands that make it count.
 */
import { BALANCE } from '../../../config/balance';
import { int, nextFloat, roll, seedRng, shuffle } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { HAND_SHAPES, sameShadow, shadowOf, type HandShape, type Part, type Turn } from './shapes';

const SP = BALANCE.coopGames.shadowPuppets;

/** Where a hand's middle goes: the wall's, or a little off it. */
export interface HandSpot {
  place: number;
  hand: number;
  x: number;
  y: number;
}
/** A shape to make: the hands the maker used, by place in line. Others can make it too. */
export interface Target {
  r: number;
  spots: readonly HandSpot[];
  parts: readonly Part[];
}
export interface Hand {
  shape: HandShape | null;
  turn: Turn;
}
export interface ShadowState {
  tier: Tier;
  players: number;
  /** The shapes to pick from. */
  shapes: readonly HandShape[];
  targets: readonly Target[];
  round: number;
  /** When this shape came up, and when it was made. */
  since: number;
  litAt: number | null;
  /** Each player's hands. */
  hands: readonly (readonly Hand[])[];
  time: number;
  left: number;
  total: number;
  end: { won: boolean; at: number } | null;
  over: boolean;
}
export type ShadowAct = { k: 'pick'; hand: number; shape: HandShape } | { k: 'turn'; hand: number };

/** The tent wall's middle, where the shapes are made. */
export const WALL = { x: 160, y: 88 };

/** How many hands each player has: two from Tier III, with [6] on the wall at most. */
export function handsFor(tier: Tier, players: number): number[] {
  const { hands } = SP.tiers[tier];
  const spare = Math.min(players * (hands - 1), SP.mostParts - players);
  return Array.from({ length: players }, (_, i) => (i < spare ? 2 : 1));
}
export const shadowSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  SP.tiers[tier].sec + (Number(settings['prep.extraSec']) || 0);
/** Has each hand a spot of its own, a little off the middle? */
export const ownSpots = (tier: Tier, players: number): boolean =>
  SP.tiers[tier].spots || handsFor(tier, players).reduce((n, k) => n + k, 0) >= SP.spotsFrom;
/** The hand shapes to pick from. */
export const shapesFor = (tier: Tier, players: number): readonly HandShape[] =>
  HAND_SHAPES.slice(
    0,
    Math.max(SP.tiers[tier].shapes, players >= SP.crowd.players ? SP.crowd.shapes : 0),
  );

const cell = (x: number, y: number): number => y * 1024 + x;
/** All the pixels these make together. */
export function wallOf(t: Target, parts: readonly (Part | null)[]): Set<number> {
  const out = new Set<number>();
  parts.forEach((p, i) => {
    if (!p) return;
    const at = t.spots[i]!;
    for (const q of shadowOf(p, t.r)) out.add(cell(at.x + q.x, at.y + q.y));
  });
  return out;
}
/** How many pixels are in one and not the other. */
export function differ(a: ReadonlySet<number>, b: ReadonlySet<number>): number {
  let both = 0;
  for (const k of a) if (b.has(k)) both++;
  return a.size + b.size - 2 * both;
}
/** A small wall to count on, about the middle: the maker tries hundreds of shapes. */
const GRID = 96;
const cover = new Uint8Array(GRID * GRID);
/** What each hand adds that no other covers, in pixels. */
export function showsOf(t: Target): number[] {
  cover.fill(0);
  const own = t.parts.map((p, i) => {
    const { x, y } = t.spots[i]!;
    const from = (y - WALL.y + GRID / 2) * GRID + (x - WALL.x + GRID / 2);
    return { from, pixels: shadowOf(p, t.r) };
  });
  for (const { from, pixels } of own) for (const q of pixels) cover[from + q.y * GRID + q.x]!++;
  return own.map(({ from, pixels }) => {
    let n = 0;
    for (const q of pixels) if (cover[from + q.y * GRID + q.x] === 1) n++;
    return n;
  });
}

function makeTarget(
  tier: Tier,
  hands: readonly number[],
  had: readonly ReadonlySet<number>[],
  rng: RngState,
): Target {
  const { turns } = SP.tiers[tier];
  const own = ownSpots(tier, hands.length);
  const r = own ? SP.r.spots : SP.r.middle;
  const owners = hands.flatMap((n, place) =>
    Array.from({ length: n }, (_, hand) => ({ place, hand })),
  );
  // Six hands seldom all show: it takes some looking.
  for (let tries = 0; tries < 6000; tries++) {
    const parts: Part[] = shuffle(rng, shapesFor(tier, hands.length))
      .slice(0, owners.length)
      .map((shape) => ({
        shape,
        turn: (turns && roll(rng, SP.turnChance) ? int(rng, 1, 3) : 0) as Turn,
      }));
    if (turns && parts.every((p) => sameShadow(p, { ...p, turn: 0 }))) continue;
    const target: Target = {
      r,
      parts,
      spots: owners.map((o) => {
        const [x, y] = own ? offBy(rng) : [0, 0];
        return { ...o, x: WALL.x + x, y: WALL.y + y };
      }),
    };
    if (showsOf(target).some((n) => n < SP.shows)) continue;
    // Not one they've already made.
    const wall = wallOf(target, parts);
    if (had.every((o) => differ(o, wall) > SP.shows)) return target;
  }
  throw new Error(`No shape for Tier ${tier} with ${hands.length}`);
}
/** A little way off the middle, any way round. */
function offBy(rng: RngState): [number, number] {
  const a = nextFloat(rng) * Math.PI * 2;
  const far = SP.off[0] + nextFloat(rng) * (SP.off[1] - SP.off[0]);
  return [Math.round(Math.cos(a) * far), Math.round(Math.sin(a) * far)];
}

export function newShadow(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): ShadowState {
  const T = SP.tiers[tier];
  const rng = seedRng(seed >>> 0);
  const hands = handsFor(tier, players);
  const targets: Target[] = [];
  const had: Set<number>[] = [];
  for (let k = 0; k < T.make; k++) {
    const t = makeTarget(tier, hands, had, rng);
    targets.push(t);
    had.push(wallOf(t, t.parts));
  }
  const sec = shadowSec(tier, settings);
  return {
    tier,
    players,
    shapes: shapesFor(tier, players),
    targets,
    round: 0,
    since: 0,
    litAt: null,
    hands: empty(hands),
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}
const empty = (hands: readonly number[]): Hand[][] =>
  hands.map((n) => Array.from({ length: n }, () => ({ shape: null, turn: 0 })));

export const passed = (s: ShadowState): boolean => !!s.end?.won;
export const targetNow = (s: ShadowState): Target => s.targets[s.round]!;
/** What each hand holds now, in the target's order. */
export const shownNow = (s: ShadowState): (Part | null)[] =>
  targetNow(s).spots.map(({ place, hand }) => {
    const h = s.hands[place]![hand]!;
    return h.shape ? { shape: h.shape, turn: h.turn } : null;
  });
/** Do their hands make the shape? Whichever hands they are, by the pixels (97, section 6). */
export const makesIt = (s: ShadowState): boolean => {
  const t = targetNow(s);
  return differ(wallOf(t, shownNow(s)), wallOf(t, t.parts)) <= SP.differs;
};
/** Every hand's up, and it isn't the shape. */
export const notYet = (s: ShadowState): boolean =>
  !s.end && s.litAt === null && s.hands.flat().every((h) => h.shape !== null);
/** Shapes made so far. */
export const madeSoFar = (s: ShadowState): number => s.round + (s.litAt === null ? 0 : 1);

function step(s: ShadowState, dt: number): ShadowState {
  if (s.over) return s;
  const time = s.time + dt;
  if (s.end)
    return { ...s, time, over: time >= s.end.at + (s.end.won ? SP.doneSec : SP.answerSec) };
  // The clock waits while a shape they've made glows.
  if (s.litAt !== null) {
    if (time < s.litAt + SP.glowSec) return { ...s, time };
    return {
      ...s,
      time,
      round: s.round + 1,
      since: time,
      litAt: null,
      hands: empty(s.hands.map((h) => h.length)),
    };
  }
  const left = Math.max(0, s.left - dt);
  return { ...s, time, left, end: left <= 0 ? { won: false, at: time } : null };
}

function act(s: ShadowState, a: ShadowAct, place: number): ShadowState {
  const hand = s.hands[place]?.[a.hand];
  if (s.end || s.litAt !== null || !hand) return s;
  let next: Hand;
  if (a.k === 'turn') {
    if (!SP.tiers[s.tier].turns) return s;
    next = { ...hand, turn: ((hand.turn + 1) % 4) as Turn };
  } else {
    if (!s.shapes.includes(a.shape) || hand.shape === a.shape) return s;
    next = { ...hand, shape: a.shape };
  }
  const now: ShadowState = {
    ...s,
    hands: s.hands.map((h, i) => (i === place ? h.map((o, k) => (k === a.hand ? next : o)) : h)),
  };
  if (!makesIt(now)) return now;
  const last = s.round === s.targets.length - 1;
  return { ...now, litAt: s.time, end: last ? { won: true, at: s.time } : null };
}

export const SHADOW_RULES: CoopRules<ShadowState, ShadowAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
