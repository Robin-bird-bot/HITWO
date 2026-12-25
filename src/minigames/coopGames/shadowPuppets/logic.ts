/**
 * Shadow Puppets' rules (89-co-op-games.md, section 9): each player picks a
 * shape for each of their hands, and together the shadows have to make the
 * shape on the tent wall. Each hand has its own part of the wall.
 */
import { BALANCE } from '../../../config/balance';
import { int, roll, seedRng, shuffle } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { HAND_SHAPES, sameShadow, shadowOf, type HandShape, type Part, type Turn } from './shapes';

const SP = BALANCE.coopGames.shadowPuppets;

/** One hand's part of the wall. */
export interface HandSpot {
  place: number;
  hand: number;
  x: number;
  y: number;
}
/** A shape to make: its parts, left to right, and whose hand makes each. */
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
export const WALL = { x: 160, y: 103 };

/** How many hands each player has: two from Tier III, with [6] on the wall at most. */
export function handsFor(tier: Tier, players: number): number[] {
  const { hands } = SP.tiers[tier];
  const spare = Math.min(players * (hands - 1), SP.mostParts - players);
  return Array.from({ length: players }, (_, i) => (i < spare ? 2 : 1));
}
export const shadowSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  SP.tiers[tier].sec + (Number(settings['prep.extraSec']) || 0);
/** Where each stands at the wall (they swap at Tier V). */
export const shadowJobs = (players: number): string[] =>
  [
    ['LEFT', 'RIGHT'],
    ['LEFT', 'MIDDLE', 'RIGHT'],
    ['FAR LEFT', 'LEFT', 'RIGHT', 'FAR RIGHT'],
  ][players - 2] ?? [];
/** The players left to right at this shape. */
export const lineAt = (t: Target): number[] => [...new Set(t.spots.map((s) => s.place))];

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
/** Would any one hand held another way show, by [60] pixels at least? */
function allShow(t: Target, ways: readonly Part[]): boolean {
  // How many hands cover each pixel, in a grid round the whole shape.
  const cover = new Uint8Array(1024 * 240);
  const at = (i: number) => (q: { x: number; y: number }) =>
    cell(t.spots[i]!.x + q.x, t.spots[i]!.y + q.y);
  const own = t.parts.map((p, i) => shadowOf(p, t.r).map(at(i)));
  for (const cells of own) for (const k of cells) cover[k]!++;
  return t.parts.every((p, i) => {
    // Only what no other hand covers can show.
    const mine = new Set(own[i]!.filter((k) => cover[k] === 1));
    const free = (k: number) => cover[k] === 0 || mine.has(k);
    return ways.every((way) => {
      if (sameShadow(way, p)) return true;
      let both = 0;
      let all = 0;
      const spot = at(i);
      for (const q of shadowOf(way, t.r)) {
        const k = spot(q);
        if (!free(k)) continue;
        all++;
        if (mine.has(k)) both++;
      }
      return all + mine.size - 2 * both >= SP.shows;
    });
  });
}

/** Every way one hand could be held at this tier. */
function waysAt(tier: Tier): Part[] {
  const { shapes, turns } = SP.tiers[tier];
  return HAND_SHAPES.slice(0, shapes).flatMap((shape) =>
    (turns ? ([0, 1, 2, 3] as const) : ([0] as const)).map((turn) => ({ shape, turn })),
  );
}

function makeTarget(tier: Tier, line: readonly number[], hands: readonly number[], rng: RngState) {
  const T = SP.tiers[tier];
  const count = hands.reduce((n, k) => n + k, 0);
  const size = count > SP.bigUpTo ? 'small' : 'big';
  const [r, upDown] = [SP.r[size], SP.upDown[size]];
  const ways = waysAt(tier);
  for (let tries = 0; tries < 400; tries++) {
    const parts: Part[] = shuffle(rng, HAND_SHAPES.slice(0, T.shapes))
      .slice(0, count)
      .map((shape) => ({
        shape,
        turn: (T.turns && roll(rng, SP.turnChance) ? int(rng, 1, 3) : 0) as Turn,
      }));
    if (T.turns && parts.every((p) => sameShadow(p, { ...p, turn: 0 }))) continue;

    // Left to right, each as near to the one before as the tier wants.
    const ys = parts.map(() => WALL.y + int(rng, -upDown, upDown));
    const xs = [0];
    const into = T.gap === 'overlap' ? int(rng, SP.into[0], SP.into[1]) : 0;
    for (let i = 1; i < count; i++) {
      if (T.gap === 'apart') {
        xs.push(xs[i - 1]! + 2 * r + SP.apart);
        continue;
      }
      const was = new Set(shadowOf(parts[i - 1]!, r).map((q) => cell(500 + q.x, ys[i - 1]! + q.y)));
      const mine = shadowOf(parts[i]!, r);
      let dx = 2 * r;
      while (dx > 0 && !mine.some((q) => was.has(cell(500 + dx + q.x, ys[i]! + q.y)))) dx--;
      xs.push(xs[i - 1]! + Math.max(SP.leastApart, dx - into));
    }
    const mid = Math.round((xs[0]! + xs[count - 1]!) / 2);
    const owners = line.flatMap((place) =>
      Array.from({ length: hands[place]! }, (_, hand) => ({ place, hand })),
    );
    const target: Target = {
      r,
      parts,
      spots: owners.map((o, i) => ({ ...o, x: WALL.x + xs[i]! - mid, y: ys[i]! })),
    };
    if (allShow(target, ways)) return target;
  }
  throw new Error(`No shape for Tier ${tier}`);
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
  let line = Array.from({ length: players }, (_, i) => i);
  for (let k = 0; k < T.make; k++) {
    if (T.swap && k) {
      const was = line.join();
      while (line.join() === was) line = shuffle(rng, line);
    }
    targets.push(makeTarget(tier, line, hands, rng));
  }
  const sec = shadowSec(tier, settings);
  return {
    tier,
    players,
    shapes: HAND_SHAPES.slice(0, T.shapes),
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
/** What each part of the wall shows now, left to right. */
export const shownNow = (s: ShadowState): (Part | null)[] =>
  targetNow(s).spots.map(({ place, hand }) => {
    const h = s.hands[place]![hand]!;
    return h.shape ? { shape: h.shape, turn: h.turn } : null;
  });
/** Which parts are right. */
export const rightNow = (s: ShadowState): boolean[] => {
  const { parts } = targetNow(s);
  return shownNow(s).map((p, i) => !!p && sameShadow(p, parts[i]!));
};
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
  if (!rightNow(now).every(Boolean)) return now;
  const last = s.round === s.targets.length - 1;
  return { ...now, litAt: s.time, end: last ? { won: true, at: s.time } : null };
}

export const SHADOW_RULES: CoopRules<ShadowState, ShadowAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
