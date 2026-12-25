/**
 * Trail Crew (89-co-op-games.md, section 5), from Crops 'n' Robbers and
 * Logjam. A storm buried the trail: the crew clears every block before time
 * runs out, and there are more tools than hikers. Pure: every device plays
 * the same arena.
 *
 * - Everyone always holds one tool. SWAP trades it with the one on a stump
 *   beside them; USE works on the block they face.
 * - A log falls to the axe. From Tier IV one chopped from its side rolls a
 *   tile away instead, while there's room behind it.
 * - A rock takes the pickaxe, with more hits at higher tiers. A puddle takes
 *   two scoops of the bucket.
 * - A critter runs from the whistle. Off its spot it's cleared, but it still
 *   can't be walked through. At Tier V it comes back after a while.
 * - A gate tied in a hiker's color opens for them, whatever they hold, and
 *   stays open.
 */
import { BALANCE } from '../../../config/balance';
import { numOr, prep } from '../../popups/common';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import {
  samePlace,
  setOff,
  standing,
  toward,
  type Mover,
  type OnFoot,
  type Spot,
  type Way,
} from '../walk';
import { layoutFor, readLayout, type Arena, type Layer } from './layouts';

const TC = BALANCE.coopGames.trailCrew;

export type CrewTool = 'axe' | 'pickaxe' | 'bucket' | 'whistle';
/** What each place in line starts with. */
export const TOOLS: readonly CrewTool[] = ['axe', 'pickaxe', 'bucket', 'whistle'];
/** What clears each thing. */
export const CLEARS: Readonly<Record<Exclude<Layer, 'gate'>, CrewTool>> = {
  log: 'axe',
  rock: 'pickaxe',
  puddle: 'bucket',
  critter: 'whistle',
};
const WAYS: readonly Way[] = [0, 1, 2, 3];
export const behind = (way: Way): Way => ((way + 2) % 4) as Way;

export interface Block extends Mover {
  /** What's there, the top first: a rock in a puddle is `['puddle', 'rock']`. Empty: cleared. */
  layers: readonly Layer[];
  /** Hits on the top one so far. */
  hits: number;
  /** A log lying left to right. */
  across: boolean;
  /** A gate: whose it is (their place). */
  owner: number | null;
  /** Its own spot. A critter off it is cleared. */
  home: Spot;
  /** A critter on the run: which way, and how many tiles so far. */
  runs: Way | null;
  ran: number;
  /** A critter off its spot: since when. */
  off: number | null;
  /** When something last happened to it (a hit, a roll, cleared). */
  at: number;
}
export interface Stump extends Spot {
  tool: CrewTool;
}
export interface CrewHiker extends OnFoot {
  tool: CrewTool;
  /** A button pressed: it's done as soon as they stand still. */
  press: { k: 'use' | 'swap'; at: number } | null;
  /** When they last swung their tool. */
  swung: number;
}
export interface CrewState {
  tier: Tier;
  /** The arena's rows: `#` is brush. */
  rows: readonly string[];
  w: number;
  h: number;
  hikers: readonly CrewHiker[];
  blocks: readonly Block[];
  stumps: readonly Stump[];
  /** The last one who tried a block they can't clear. */
  cant: { place: number; block: number; at: number } | null;
  time: number;
  /** Time left, of `total` (s). */
  left: number;
  total: number;
  end: { won: boolean; at: number } | null;
  over: boolean;
}
export type CrewAct = { k: 'go'; ways: readonly Way[] } | { k: 'use' } | { k: 'swap' };

/** The clock: the tier's own, and Prepare's seconds on top. */
export const crewSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  numOr(settings, 'sec', TC.tiers[tier].sec) + prep(settings, 'prep.extraSec');

export const newCrew = (
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): CrewState =>
  crewIn(readLayout(layoutFor(tier, players, seed), players), tier, crewSec(tier, settings));

/** A game in this arena. */
export function crewIn(a: Arena, tier: Tier, sec: number): CrewState {
  return {
    tier,
    rows: a.rows,
    w: a.rows[0]!.length,
    h: a.rows.length,
    hikers: a.starts.map((p, i) => ({
      ...standing(p),
      want: [],
      face: 2,
      tool: TOOLS[i]!,
      press: null,
      swung: -9,
    })),
    blocks: a.blocks.map((b) => ({
      ...standing(b),
      layers: b.layers,
      hits: 0,
      across: b.across,
      owner: b.owner,
      home: { x: b.x, y: b.y },
      runs: null,
      ran: 0,
      off: null,
      at: -9,
    })),
    stumps: a.stumps,
    cant: null,
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}

export const passed = (s: CrewState): boolean => !!s.end?.won;
/** Out of the way: gone, or a critter off its spot. */
export const isClear = (b: Block): boolean =>
  !b.layers.length || (b.layers[0] === 'critter' && !samePlace(b, b.home));
export const blocksLeft = (s: CrewState): number => s.blocks.filter((b) => !isClear(b)).length;
/** How many hits the top of a block takes. */
export const hitsFor = (tier: Tier, layer: Layer): number =>
  layer === 'rock' ? TC.tiers[tier].rockHits : layer === 'puddle' ? TC.scoops : 1;
/** The tools a block still needs, in order. */
export const toolsFor = (b: Block): CrewTool[] =>
  b.layers.flatMap((l) => (l === 'gate' ? [] : [CLEARS[l]]));

export const isBrush = (s: Pick<CrewState, 'rows'>, x: number, y: number): boolean =>
  (s.rows[y]?.[x] ?? '#') === '#';
export const blockAt = (s: Pick<CrewState, 'blocks'>, p: Spot): number =>
  s.blocks.findIndex((b) => b.layers.length > 0 && samePlace(b, p));
export const stumpAt = (s: Pick<CrewState, 'stumps'>, p: Spot): number =>
  s.stumps.findIndex((o) => samePlace(o, p));
/** Can a hiker walk here? */
export const isOpen = (
  s: Pick<CrewState, 'rows' | 'blocks' | 'stumps'>,
  x: number,
  y: number,
): boolean => !isBrush(s, x, y) && blockAt(s, { x, y }) < 0 && stumpAt(s, { x, y }) < 0;
/** Is there room for a log or a critter? Not where someone stands. */
const isFree = (s: CrewState, p: Spot): boolean =>
  isOpen(s, p.x, p.y) &&
  !s.hikers.some((h) => samePlace(h, p) || (h.t < 1 && h.fx === p.x && h.fy === p.y));
const isUnder = (s: CrewState, p: Spot): boolean => s.hikers.some((h) => samePlace(h, p));
/** Part of a room, not a way one tile wide. */
export const inRoom = (s: Pick<CrewState, 'rows'>, p: Spot): boolean =>
  [-1, 0].some((dx) =>
    [-1, 0].some((dy) =>
      [0, 1].every((x) => [0, 1].every((y) => !isBrush(s, p.x + dx + x, p.y + dy + y))),
    ),
  );

/** The stump this hiker can swap at: the one they face, else one beside them (-1: none). */
export function stumpBy(s: CrewState, place: number): number {
  const h = s.hikers[place]!;
  const faced = stumpAt(s, toward(h, h.face));
  if (faced >= 0) return faced;
  return s.stumps.findIndex((o) => Math.abs(o.x - h.x) + Math.abs(o.y - h.y) === 1);
}

const setAt = <T>(all: readonly T[], i: number, v: T): T[] => all.map((x, k) => (k === i ? v : x));
const withHiker = (s: CrewState, i: number, h: CrewHiker): CrewState => ({
  ...s,
  hikers: setAt(s.hikers, i, h),
});
const withBlock = (s: CrewState, i: number, b: Block): CrewState => ({
  ...s,
  blocks: setAt(s.blocks, i, b),
});

/** Would a chop facing this way roll the log, not cut it? From its side, with room behind it. */
export const wouldRoll = (s: CrewState, b: Block, face: Way): boolean =>
  TC.tiers[s.tier].rolls &&
  b.layers.length === 1 &&
  b.layers[0] === 'log' &&
  b.across === (face % 2 === 0) &&
  isFree(s, toward(b, face));

/** What this hiker's tool does to the block they face: the block after it, or null when it can't. */
export function worked(s: CrewState, place: number, block: number): Block | null {
  const h = s.hikers[place]!;
  const b = s.blocks[block]!;
  const top = b.layers[0]!;
  const at = s.time;
  const off = (): Block => ({ ...b, layers: b.layers.slice(1), hits: 0, at });
  if (top === 'gate') return b.owner === place ? off() : null;
  if (h.tool !== CLEARS[top]) return null;
  if (top === 'critter') {
    if (b.runs !== null || b.t < 1) return null;
    // Cornered, it darts past them instead, so it's never stuck in the way for good.
    const runs = isFree(s, toward(b, h.face)) ? h.face : behind(h.face);
    return { ...b, runs, ran: 0, off: at, at };
  }
  if (wouldRoll(s, b, h.face)) return { ...b, fx: b.x, fy: b.y, ...toward(b, h.face), t: 0, at };
  const hits = b.hits + 1;
  return hits >= hitsFor(s.tier, top) ? off() : { ...b, hits, at };
}

/** What they pressed, once they stand still and can swing again. */
function pressed(s: CrewState, i: number): CrewState {
  const h = s.hikers[i]!;
  if (!h.press) return s;
  if (s.time - h.press.at > TC.keepSec) return withHiker(s, i, { ...h, press: null });
  if (h.t < 1) return s;
  if (h.press.k === 'swap') {
    const at = stumpBy(s, i);
    if (at < 0) return withHiker(s, i, { ...h, press: null });
    const o = s.stumps[at]!;
    const next = withHiker(s, i, { ...h, press: null, tool: o.tool });
    return { ...next, stumps: setAt(s.stumps, at, { ...o, tool: h.tool }) };
  }
  if (s.time - h.swung < TC.swingSec) return s;
  const next = withHiker(s, i, { ...h, press: null, swung: s.time });
  const at = blockAt(s, toward(h, h.face));
  if (at < 0) return next;
  const b = worked(s, i, at);
  return b ? withBlock(next, at, b) : { ...next, cant: { place: i, block: at, at: s.time } };
}

function act(s: CrewState, a: CrewAct, place: number): CrewState {
  const h = s.hikers[place];
  if (!h || s.end) return s;
  if (a.k === 'go') {
    if (a.ways.join() === h.want.join()) return s;
    // A quick tap still walks a tile: they set off at once.
    const next = setOff({ ...h, want: [...a.ways] }, (x, y) => isOpen(s, x, y));
    return withHiker(s, place, next);
  }
  return pressed(withHiker(s, place, { ...h, press: { k: a.k, at: s.time } }), place);
}

const won = (s: CrewState): CrewState =>
  !s.end && blocksLeft(s) === 0 ? { ...s, end: { won: true, at: s.time }, over: true } : s;

/**
 * Where a running critter goes next, or null where it stops. In a room it
 * goes straight on to the far side. In a corridor it follows the turns, and
 * stops where the way splits or ends.
 */
export function runsTo(s: CrewState, b: Block): Way | null {
  const way = b.runs!;
  const ahead = toward(b, way);
  // Off its spot, right past whoever cornered it.
  if (b.ran === 0) return isOpen(s, ahead.x, ahead.y) ? way : null;
  // It never stops on top of them, if there's room beyond.
  if (inRoom(s, b) || (b.ran === 1 && isUnder(s, b))) return isFree(s, ahead) ? way : null;
  const on = WAYS.filter((d) => {
    const p = toward(b, d);
    return d !== behind(way) && !isBrush(s, p.x, p.y);
  });
  return on.length === 1 && isFree(s, toward(b, on[0]!)) ? on[0]! : null;
}

function moveBlock(s: CrewState, i: number, dt: number): CrewState {
  let b = s.blocks[i]!;
  if (!b.layers.length || (b.t >= 1 && b.off === null)) return s;
  if (b.t < 1) {
    b = { ...b, t: Math.min(1, b.t + dt / (b.off === null ? TC.rollSec : TC.critterStepSec)) };
    if (b.t < 1) return withBlock(s, i, b);
  }
  if (b.off === null) return withBlock(s, i, b);
  const to = (way: Way, was: Block): Block => ({
    ...was,
    fx: was.x,
    fy: was.y,
    ...toward(was, way),
    t: 0,
  });
  if (b.runs !== null) {
    const way = runsTo(s, b);
    const next = way === null ? { ...b, runs: null } : { ...to(way, b), runs: way, ran: b.ran + 1 };
    return withBlock(s, i, next);
  }
  const back = TC.tiers[s.tier].critterBackSec;
  if (samePlace(b, b.home)) b = { ...b, off: null };
  else if (back && s.time - b.off! >= back) {
    const way = homeward(s, b);
    if (way !== null) b = to(way, b);
  }
  return b === s.blocks[i] ? s : withBlock(s, i, b);
}

/** A critter's first step home, the shortest way, or null while something's in it. */
function homeward(s: CrewState, b: Block): Way | null {
  if (!isFree(s, b.home)) return null;
  const seen = new Set([b.home.y * s.w + b.home.x]);
  const queue: Spot[] = [b.home];
  for (const p of queue)
    for (const d of WAYS) {
      const n = toward(p, d);
      if (samePlace(n, b)) return behind(d);
      const k = n.y * s.w + n.x;
      if (seen.has(k) || !isFree(s, n)) continue;
      seen.add(k);
      queue.push(n);
    }
  return null;
}

function step(was: CrewState, dt: number): CrewState {
  if (was.over) return was;
  const time = was.time + dt;
  if (was.end) return { ...was, time, over: time >= was.end.at + TC.answerSec };
  let s: CrewState = { ...was, time, left: Math.max(0, was.left - dt) };
  for (let i = 0; i < s.hikers.length && !s.end; i++) {
    const h = s.hikers[i]!;
    let along = 0;
    if (h.t < 1) {
      const t = h.t + dt / TC.stepSec;
      s = withHiker(s, i, { ...h, t: Math.min(1, t) });
      if (t < 1) continue;
      along = t - 1;
    }
    s = pressed(s, i);
    const next = setOff(s.hikers[i]!, (x, y) => isOpen(s, x, y), along);
    if (next !== s.hikers[i]) s = withHiker(s, i, next);
  }
  for (let i = 0; i < s.blocks.length && !s.end; i++) s = moveBlock(s, i, dt);
  s = won(s);
  return !s.end && s.left <= 0 ? { ...s, end: { won: false, at: time } } : s;
}

export const CREW_RULES: CoopRules<CrewState, CrewAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
