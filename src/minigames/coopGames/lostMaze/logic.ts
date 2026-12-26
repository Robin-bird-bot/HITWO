/**
 * Lost in the Maze (89-co-op-games.md, section 7), from Murky Maze in Mario
 * Party. Everyone starts at a gate of their own in a foggy hedge maze, and
 * has to meet before dark. Pure: every device plays the same garden, and
 * draws only what its own player can see of it.
 *
 * - A player sees a little way round them, and dimly the paths they've walked.
 * - A holler shows everyone else where it came from, through the hedges.
 * - Each hiker has things of their own to find first, in their color, and
 *   there's a pale one that's anyone's (97-co-op-changes.md, section 9). They
 *   glow through the fog on every screen. Meeting counts once everyone has theirs.
 * - Each player's screen is turned a different way (`turns.ts`).
 * - The gardener (Tier IV on) sends whoever he meets back to their gate.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat, seedRng } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import { numOr, prep } from '../../popups/common';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { isPath, nextTo } from '../grid';
import { placeNow, setOff, standing, type Mover, type OnFoot, type Spot, type Way } from '../walk';
import { makeFinds, type Find } from './finds';
import { makeGarden, type Garden } from './garden';
import { turnsFor, type Turn } from './turns';

const LM = BALANCE.coopGames.lostMaze;

export interface Lost extends OnFoot {
  /** Their last holler: where it came from, and when. */
  holler: { x: number; y: number; at: number } | null;
  /** The tiles by where they've walked, a row after a row: '1' for one that stays dimly on their screen. */
  walked: string;
}
export interface Gardener extends Mover {
  /** He stands still until then. */
  rest: number;
  /** Where he was, so he doesn't turn straight back. */
  was: Spot;
}
export interface LostState {
  tier: Tier;
  map: Garden;
  /** How each player's screen is turned, by place. */
  turns: readonly Turn[];
  walkers: readonly Lost[];
  finds: readonly Find[];
  /** They last met with things still to find: when. */
  early: number | null;
  gardener: Gardener | null;
  /** The last one the gardener sent back. */
  sent: { place: number; at: number } | null;
  rng: RngState;
  time: number;
  /** Time left, of `total` (s). */
  left: number;
  total: number;
  /** How it ended. The garden shows, without its fog, until `over`. */
  end: { won: boolean; at: number } | null;
  over: boolean;
}
export type LostAct = { k: 'go'; ways: readonly Way[] } | { k: 'holler' };

export const lostSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  numOr(settings, 'sec', LM.tiers[tier].sec) + prep(settings, 'prep.extraSec');

const open = (m: Garden) => (x: number, y: number) => isPath(m, x, y);
const setAt = <T>(all: readonly T[], i: number, v: T): T[] => all.map((x, k) => (k === i ? v : x));

/** The tiles round this one are walked now. */
function walkedTo(m: Garden, walked: string, p: Spot): string {
  let out = walked;
  for (let y = Math.max(0, p.y - 1); y <= Math.min(m.h - 1, p.y + 1); y++) {
    const from = y * m.w + Math.max(0, p.x - 1);
    const to = y * m.w + Math.min(m.w - 1, p.x + 1) + 1;
    out = out.slice(0, from) + '1'.repeat(to - from) + out.slice(to);
  }
  return out;
}

export function newLost(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): LostState {
  const map = makeGarden(tier, players, seed);
  const sec = lostSec(tier, settings);
  const none = '0'.repeat(map.w * map.h);
  // He starts by the fountain.
  const start = LM.tiers[tier].gardener ? { x: map.fountain.x, y: map.fountain.y - 1 } : null;
  const r = seedRng(seed ^ 0xf17d);
  const turns = turnsFor(players, r);
  return {
    tier,
    map,
    turns,
    finds: makeFinds(map, tier, r),
    early: null,
    walkers: map.gates.map((g) => ({
      ...standing(g),
      want: [],
      face: 2,
      holler: null,
      walked: walkedTo(map, none, g),
    })),
    gardener: start && { ...standing(start), rest: 0, was: start },
    sent: null,
    rng: seedRng(seed ^ 0x105f),
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}

export const passed = (s: LostState): boolean => !!s.end?.won;
/** Can this player see this spot (in tiles)? */
export function sees(s: LostState, place: number, p: Spot, tiles = LM.tiers[s.tier].sees): boolean {
  const me = placeNow(s.walkers[place]!);
  return (me.x - p.x) ** 2 + (me.y - p.y) ** 2 <= tiles ** 2;
}
/** How long until they can holler again (s, 0: now). */
export const hollerIn = (s: LostState, place: number): number => {
  const h = s.walkers[place]!.holler;
  return h ? Math.max(0, h.at + LM.hollerSec - s.time) : 0;
};

/** How many things this one has: a wild one counts as their own. */
export const foundBy = (s: Pick<LostState, 'finds'>, place: number): number =>
  s.finds.filter((f) => f.by === place).length;
/** How many each has to find. */
export const findsEach = (s: Pick<LostState, 'tier'>): number => LM.tiers[s.tier].finds;
/** How many this one still needs. */
export const needs = (s: Pick<LostState, 'finds' | 'tier'>, place: number): number =>
  Math.max(0, findsEach(s) - foundBy(s, place));
export const allFound = (s: LostState): boolean => s.walkers.every((_, i) => needs(s, i) === 0);
/** Can this one pick it up? Their own, or a wild one, while they still need something. */
export const canTake = (s: LostState, f: Find, place: number): boolean =>
  f.by === null && (f.of === null || f.of === place) && needs(s, place) > 0;
/** Is it still there to find? One nobody needs any more is gone. */
export const outThere = (s: LostState, f: Find): boolean =>
  s.walkers.some((_, i) => canTake(s, f, i));

/** Whoever's come to a tile takes what's there, if it's theirs to take. */
function takes(s: LostState, place: number): LostState {
  const w = s.walkers[place]!;
  const i = s.finds.findIndex((f) => f.x === w.x && f.y === w.y && canTake(s, f, place));
  if (i < 0) return s;
  return { ...s, finds: setAt(s.finds, i, { ...s.finds[i]!, by: place, at: s.time }) };
}

/** Is everyone within a tile of everyone else? */
export function together(s: Pick<LostState, 'walkers'>): boolean {
  const at = s.walkers.map(placeNow);
  const near = LM.metTiles + 1e-6;
  return at.every((a) =>
    at.every((b) => Math.abs(a.x - b.x) <= near && Math.abs(a.y - b.y) <= near),
  );
}

function moveGardener(s: LostState, dt: number): LostState {
  let g = s.gardener;
  if (!g) return s;
  let { rng } = s;
  if (g.t < 1) g = { ...g, t: Math.min(1, g.t + dt / LM.gardener.stepSec) };
  else if (g.rest > 0) g = { ...g, rest: Math.max(0, g.rest - dt) };
  else {
    const at = g;
    // He keeps away from the gates, so nobody's caught as they start.
    let could = nextTo(s.map, at.x, at.y).filter((p) =>
      s.map.gates.every((o) => Math.abs(o.x - p.x) + Math.abs(o.y - p.y) >= LM.gardener.gate),
    );
    if (could.length > 1) could = could.filter((p) => p.x !== at.was.x || p.y !== at.was.y);
    if (could.length) {
      rng = [...rng];
      const to = could[Math.floor(nextFloat(rng) * could.length)]!;
      g = { ...at, ...to, fx: at.x, fy: at.y, was: { x: at.x, y: at.y }, t: 0 };
    }
  }
  const next: LostState = { ...s, rng, gardener: g };
  if (g.rest > 0) return next;
  const here = placeNow(g);
  const i = s.walkers.findIndex((w) => {
    const p = placeNow(w);
    return Math.abs(p.x - here.x) + Math.abs(p.y - here.y) < LM.gardener.meets;
  });
  if (i < 0) return next;
  // Back at their gate, with everything they've walked still on their screen.
  const w = s.walkers[i]!;
  return {
    ...next,
    walkers: setAt(s.walkers, i, { ...w, ...standing(s.map.gates[i]!), face: 2 }),
    gardener: { ...g, rest: LM.gardener.restSec },
    sent: { place: i, at: s.time },
  };
}

function step(was: LostState, dt: number): LostState {
  if (was.over) return was;
  const time = was.time + dt;
  if (was.end)
    return { ...was, time, over: time >= was.end.at + (was.end.won ? LM.doneSec : LM.answerSec) };
  const left = Math.max(0, was.left - dt);
  const go = open(was.map);
  let s: LostState = { ...was, time, left };
  was.walkers.forEach((w, i) => {
    let next: Lost;
    if (w.t >= 1) next = setOff(w, go);
    else {
      const t = w.t + dt / LM.stepSec;
      if (t < 1) next = { ...w, t };
      else {
        s = takes(s, i);
        // Straight on to the next tile, so a long way takes just as long however it's counted.
        next = setOff({ ...w, t: 1, walked: walkedTo(was.map, w.walked, w) }, go, t - 1);
      }
    }
    s = { ...s, walkers: setAt(s.walkers, i, next) };
  });
  s = moveGardener(s, dt);
  if (together(s)) {
    if (allFound(s)) return { ...s, end: { won: true, at: time } };
    if (!together(was)) s = { ...s, early: time };
  }
  return left <= 0 ? { ...s, end: { won: false, at: time } } : s;
}

function act(s: LostState, a: LostAct, place: number): LostState {
  const w = s.walkers[place];
  if (!w || s.end) return s;
  if (a.k === 'holler') {
    if (hollerIn(s, place) > 0) return s;
    const { x, y } = placeNow(w);
    return { ...s, walkers: setAt(s.walkers, place, { ...w, holler: { x, y, at: s.time } }) };
  }
  if (a.ways.join() === w.want.join()) return s;
  // A quick tap still walks a tile: they set off at once.
  return {
    ...s,
    walkers: setAt(s.walkers, place, setOff({ ...w, want: [...a.ways] }, open(s.map))),
  };
}

export const LOST_RULES: CoopRules<LostState, LostAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
