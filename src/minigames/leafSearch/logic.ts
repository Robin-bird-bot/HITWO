/**
 * Leaf Search, and its Beach Glass skin (52-gallery-dodge-biome-games-and-muffin.md,
 * section 4.1; big leaves and stones, 53-dec-7-fixes-games-and-dodge-weather.md,
 * section 16): a challenge, Autumn Hardwoods only (Beach Glass: the Oregon
 * Coast).
 *
 * - **One board, one clock:** the whole party plays together. Each hiker's
 *   thing (a mitten, or a piece of sea glass, 3× its old size) is hidden in
 *   their color under big overlapping leaves (almonds, some nibbled, and
 *   maples, lying any way round) or big stones.
 * - **Dragging:** press on the topmost leaf or stone under the pointer, drag
 *   it, and let go to drop it. Things on top have to move first. A quick tap
 *   flicks it a short way, for phones.
 * - **Found** once [60] % of it is uncovered: it hops up, its hiker's pip
 *   lights in the found strip, and it stays uncovered (drawn on top). The
 *   piece in hand still covers what's under it until it's moved away.
 * - **By tier:** the clock, the leaves or stones, decoys from Tier III (gray gloves,
 *   plain glass: they don't count) and falling cover from Tier IV (a leaf
 *   drifts down near a thing still hidden; a wave shifts a few stones).
 * - **Pass and fail, per hiker:** when time runs out, each hiker whose
 *   thing is still hidden fails. Finding every hiker's ends it early.
 * - **Online** (88-minigames-online.md, section 6): everyone sweeps the same
 *   pile at once, a piece in each player's hand (`hands`, not `held`). A
 *   piece in someone's hand can't be taken, and anyone can find anything.
 *
 * The cover lies in piles, and every thing is under one, with as many
 * piles again that hide nothing (Claude's call: so a pile doesn't give its
 * thing away). Pure and seeded. Scene units (320 × 240); a piece's (x, y)
 * is its top-left, in whole units.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, pick, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passFailResult } from '../lineup';
import { seatsIn } from '../online';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';
import {
  bigLeafRows,
  rowsHave,
  rowsSize,
  THING_SCALE,
  thingRows,
  type BigLeafKind,
} from './shapes';

const LS = BALANCE.minigames.leafSearch;

export type Skin = 'leaves' | 'beachGlass';
export type CoverKind = BigLeafKind | 'stone';

/** A leaf or a stone. */
export interface Cover {
  id: number;
  kind: CoverKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Its green (leaves 4–7, stones 2–5). */
  shade: number;
  /** Which way round a leaf lies (of `leaf.turns`); 0 for a stone. */
  turn: number;
  flip: boolean;
  /** When it fell in (falling cover), for its drift; −1 for the board's own. */
  born: number;
}

/** A hiker's thing (a mitten, or sea glass), or a decoy (`owner` null). */
export interface Thing {
  owner: string | null;
  x: number;
  y: number;
  /** Which sea glass shape. */
  shape: number;
  flip: boolean;
  /** When it was found (hikers' things only). */
  foundAt: number | null;
  /** Online: whose hand uncovered it (their seat). A wave can too: then nobody's. */
  foundBy?: number;
}

/** The piece in hand: where on it it was grabbed, and since when. */
export interface Held {
  id: number;
  dx: number;
  dy: number;
  at: number;
  from: { x: number; y: number };
  /** The farthest the pointer has moved since the press. */
  moved: number;
}

export interface LeafSearchState {
  tier: Tier;
  skin: Skin;
  order: readonly string[];
  /** The clock's length, and what's left of it. */
  sec: number;
  timeLeft: number;
  time: number;
  /** Back to front: the last is on top. */
  cover: Cover[];
  things: Thing[];
  held: Held | null;
  /** Online: the players in it (their seats), and the piece in each one's hand. */
  seats?: number[];
  hands?: Record<number, Held>;
  nextId: number;
  /** Falling cover: seconds between, and when the next comes (null: none). */
  fallEvery: number;
  nextFall: number | null;
  /** The last leaf that fell, or the last wave (for the screen). */
  lastFall: number | null;
  /** The last thing found (for the words and the chime). */
  lastFound: { owner: string; at: number } | null;
  over: boolean;
  rng: RngState;
}

export interface LeafSearchOptions {
  tier: Tier;
  skin?: Skin;
  /** The testing tab's overrides (Auto when missing). */
  sec?: number;
  cover?: number;
  decoys?: number;
  /** Falling cover: Auto follows the tier; On at Tiers I–III uses Tier IV's. */
  falling?: 'auto' | 'on' | 'off';
  /** Prepare: seconds added, and leaves (stones) fewer. */
  extraSec?: number;
  fewer?: number;
  /** Online: each hiker's player's seat. */
  seats?: Readonly<Record<string, number>>;
}

/** The tier's falling cover, or the override's. */
export function fallEveryFor(tier: Tier, falling: LeafSearchOptions['falling'] = 'auto'): number {
  const own = LS.tiers[tier].fallEvery;
  if (falling === 'off') return 0;
  if (falling === 'on') return own > 0 ? own : LS.tiers[4].fallEvery;
  return own;
}

/** The tier's leaves, or (Beach Glass) stones. */
export const tierCover = (tier: Tier, skin: Skin = 'leaves'): number =>
  skin === 'beachGlass' ? LS.tiers[tier].stones : LS.tiers[tier].leaves;

/** How many leaves (stones) a board starts with, after Prepare. */
export const coverFor = (tier: Tier, skin: Skin, cover?: number, fewer = 0): number =>
  Math.max(LS.minCover, (cover ?? tierCover(tier, skin)) - Math.max(0, fewer));

// ── Shapes and what covers what ───────────────────────────────────────────

/** Whether a cover piece has the point (scene units), pixel for pixel as it's drawn. */
export function coverHas(c: Cover, px: number, py: number): boolean {
  const lx = Math.floor(px - c.x);
  const ly = Math.floor(py - c.y);
  if (lx < 0 || ly < 0 || lx >= c.w || ly >= c.h) return false;
  if (c.kind === 'stone') {
    // pixelEllipse's test: the ellipse that fills the w × h box.
    const i = (lx - (c.w - 1) / 2) / (c.w / 2);
    const j = (ly - (c.h - 1) / 2) / (c.h / 2);
    return i * i + j * j <= 1;
  }
  return rowsHave(bigLeafRows(c.kind, c.turn), lx, ly);
}

/** A thing's rows and size. */
export const rowsOf = (s: Pick<LeafSearchState, 'skin'>, t: Thing) =>
  thingRows(s.skin, t.shape, t.owner === null);

export function thingSize(s: Pick<LeafSearchState, 'skin'>, t: Thing): { w: number; h: number } {
  return rowsSize(rowsOf(s, t), THING_SCALE);
}

/** The middle of each of a thing's pixels: where it's tested for cover. */
export function samplesOf(s: Pick<LeafSearchState, 'skin'>, t: Thing): { x: number; y: number }[] {
  const rows = rowsOf(s, t);
  const out: { x: number; y: number }[] = [];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (rowsHave(rows, i, j, t.flip))
        out.push({
          x: t.x + i * THING_SCALE + THING_SCALE / 2,
          y: t.y + j * THING_SCALE + THING_SCALE / 2,
        });
    }
  });
  return out;
}

/**
 * The middle of every scene unit a thing is drawn on (each of its pixels is
 * `THING_SCALE` units square): the board starts with all of them covered,
 * so not even a corner peeks out.
 */
export function unitsOf(s: Pick<LeafSearchState, 'skin'>, t: Thing): { x: number; y: number }[] {
  const rows = rowsOf(s, t);
  const out: { x: number; y: number }[] = [];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (!rowsHave(rows, i, j, t.flip)) continue;
      for (let b = 0; b < THING_SCALE; b++)
        for (let a = 0; a < THING_SCALE; a++)
          out.push({ x: t.x + i * THING_SCALE + a + 0.5, y: t.y + j * THING_SCALE + b + 0.5 });
    }
  });
  return out;
}

/** A thing's middle. */
export function middleOf(s: Pick<LeafSearchState, 'skin'>, t: Thing): { x: number; y: number } {
  const { w, h } = thingSize(s, t);
  return { x: t.x + w / 2, y: t.y + h / 2 };
}

/** Whether a point is under any cover (the piece in hand too, where it is now). */
function covered(cover: readonly Cover[], x: number, y: number): boolean {
  for (const c of cover) if (coverHas(c, x, y)) return true;
  return false;
}

/** The share of a thing that shows (0–1). */
export function shownShare(s: LeafSearchState, t: Thing): number {
  const pts = samplesOf(s, t);
  const shown = pts.filter((p) => !covered(s.cover, p.x, p.y)).length;
  return pts.length ? shown / pts.length : 1;
}

/** The hiker's thing. */
export const thingOf = (s: LeafSearchState, owner: string): Thing | undefined =>
  s.things.find((t) => t.owner === owner);

export const isFound = (s: LeafSearchState, owner: string): boolean =>
  (thingOf(s, owner)?.foundAt ?? null) !== null;

/** Whether a found thing (drawn on top) has the point: the pointer can't reach under it. */
function foundAtPoint(s: LeafSearchState, x: number, y: number): boolean {
  return s.things.some((t) => {
    if (t.foundAt === null) return false;
    const rows = rowsOf(s, t);
    return rowsHave(
      rows,
      Math.floor((x - t.x) / THING_SCALE),
      Math.floor((y - t.y) / THING_SCALE),
      t.flip,
    );
  });
}

/** The topmost leaf or stone under the point (none under a found thing). */
export function pieceAt(s: LeafSearchState, x: number, y: number): Cover | undefined {
  if (foundAtPoint(s, x, y)) return undefined;
  for (let k = s.cover.length - 1; k >= 0; k--) {
    const c = s.cover[k]!;
    if (coverHas(c, x, y)) return c;
  }
  return undefined;
}

// ── The board ─────────────────────────────────────────────────────────────

/** A piece's top-left with its middle at (cx, cy), kept on the board. */
function placed(w: number, h: number, cx: number, cy: number): { x: number; y: number } {
  const f = LS.field;
  const mx = Math.max(f.left, Math.min(f.right, cx));
  const my = Math.max(f.top, Math.min(f.bottom, cy));
  return { x: Math.round(mx - w / 2), y: Math.round(my - h / 2) };
}

/** A big leaf's kind, by the weights in `leaf.kinds`. */
function leafKind(rng: RngState): BigLeafKind {
  const K = LS.leaf.kinds;
  const all = K.almond + K.nibbled + K.maple;
  const r = nextFloat(rng) * all;
  return r < K.almond ? 'almond' : r < K.almond + K.nibbled ? 'nibbled' : 'maple';
}

function newPiece(
  skin: Skin,
  rng: RngState,
  id: number,
  cx: number,
  cy: number,
  born: number,
): Cover {
  if (skin === 'beachGlass') {
    const w = int(rng, LS.stone.w[0], LS.stone.w[1]);
    const h = int(rng, LS.stone.h[0], LS.stone.h[1]);
    const shade = int(rng, 2, 5);
    return { id, kind: 'stone', ...placed(w, h, cx, cy), w, h, shade, turn: 0, flip: false, born };
  }
  const kind = leafKind(rng);
  const turn = int(rng, 0, LS.leaf.turns - 1);
  const { w, h } = rowsSize(bigLeafRows(kind, turn), 1);
  const shade = int(rng, 4, 7);
  return { id, kind, ...placed(w, h, cx, cy), w, h, shade, turn, flip: false, born };
}

/** Spots at least `gap` apart in the things' area (closer when there's no room). */
function spots(
  rng: RngState,
  n: number,
  taken: readonly { x: number; y: number }[] = [],
): { x: number; y: number }[] {
  const a = LS.things;
  const out: { x: number; y: number }[] = [];
  let gap = a.spacing;
  while (out.length < n) {
    let found: { x: number; y: number } | null = null;
    for (let tries = 0; tries < 200 && !found; tries++) {
      const p = {
        x: a.left + nextFloat(rng) * (a.right - a.left),
        y: a.top + nextFloat(rng) * (a.bottom - a.top),
      };
      if ([...taken, ...out].every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= gap)) found = p;
    }
    if (found) out.push(found);
    else gap *= 0.8;
  }
  return out;
}

export function newLeafSearch(
  opts: LeafSearchOptions,
  order: readonly string[],
  seed: number,
): LeafSearchState {
  const rng = seedRng(seed);
  const skin: Skin = opts.skin ?? 'leaves';
  const tier = opts.tier;
  const T = LS.tiers[tier];
  const sec = (opts.sec ?? T.sec) + Math.max(0, opts.extraSec ?? 0);
  const n = coverFor(tier, skin, opts.cover, opts.fewer);
  const decoys = Math.max(0, opts.decoys ?? T.decoys);
  const fallEvery = fallEveryFor(tier, opts.falling);

  // The things: each hiker's, then the decoys, spread out.
  const owners: (string | null)[] = [...order, ...Array.from({ length: decoys }, () => null)];
  const middles = spots(rng, owners.length);
  const things: Thing[] = owners.map((owner, k) => {
    const shape = int(rng, 0, 1);
    const flip = nextFloat(rng) < 0.5;
    const { w, h } = rowsSize(thingRows(skin, shape, owner === null), THING_SCALE);
    const m = middles[k]!;
    return {
      owner,
      x: Math.round(m.x - w / 2),
      y: Math.round(m.y - h / 2),
      shape,
      flip,
      foundAt: null,
    };
  });

  // The piles: one on each thing, and the rest hide nothing.
  const piles = Math.max(things.length, Math.floor(n / LS.pile.size));
  const empty = spots(rng, piles - things.length, middles);
  const share = Math.floor(n / piles);
  const cover: Cover[] = [];
  let id = 0;
  let left = n;
  const add = (cx: number, cy: number) => {
    cover.push(newPiece(skin, rng, id++, cx, cy, -1));
    left -= 1;
  };
  const scatter = (m: { x: number; y: number }) =>
    add(
      m.x + (nextFloat(rng) * 2 - 1) * LS.pile.spread,
      m.y + (nextFloat(rng) * 2 - 1) * LS.pile.spread,
    );
  const board = { skin } as const;
  // First over every spot of each thing that still shows, until it's all covered…
  const laid = things.map((t) => {
    let k = 0;
    for (; k < LS.pile.tries && left > 0; k++) {
      const open = unitsOf(board, t).filter((p) => !covered(cover, p.x, p.y));
      if (open.length === 0) break;
      const p = pick(rng, open);
      add(
        p.x + (nextFloat(rng) * 2 - 1) * LS.pile.jitter,
        p.y + (nextFloat(rng) * 2 - 1) * LS.pile.jitter,
      );
    }
    return k;
  });
  // …then each of their piles as big as any other.
  things.forEach((t, k) => {
    for (let l = laid[k]!; l < share && left > 0; l++) scatter(middleOf(board, t));
  });
  // The rest, shared between the empty piles (or the things' piles when there are none).
  const rest = empty.length ? empty : things.map((t) => middleOf(board, t));
  for (let k = 0; left > 0 && rest.length > 0; k++) scatter(rest[k % rest.length]!);

  // Anything that shows from the start (the testing tab's least cover) counts at once.
  return checkFound({
    tier,
    skin,
    order,
    sec,
    timeLeft: sec,
    time: 0,
    cover: shuffle(rng, cover),
    things,
    held: null,
    ...(opts.seats ? { seats: seatsIn(opts.seats), hands: {} } : {}),
    nextId: id,
    fallEvery,
    nextFall: fallEvery > 0 ? fallEvery : null,
    lastFall: null,
    lastFound: null,
    over: false,
    rng,
  });
}

/** The piece in a player's hand. */
export const handOf = (s: LeafSearchState, seat = 0): Held | null =>
  s.hands ? (s.hands[seat] ?? null) : s.held;

/** Every piece in hand. */
export const handsOf = (s: LeafSearchState): Held[] =>
  s.hands ? Object.values(s.hands) : s.held ? [s.held] : [];

/** Puts a piece in a player's hand, or takes it out. */
function withHand(s: LeafSearchState, seat: number, held: Held | null): LeafSearchState {
  if (!s.hands) return { ...s, held };
  const hands = { ...s.hands };
  if (held) hands[seat] = held;
  else delete hands[seat];
  return { ...s, hands };
}

/** The game's over: every hand is empty. */
const letGo = (s: LeafSearchState): Partial<LeafSearchState> =>
  s.hands ? { hands: {} } : { held: null };

/**
 * Any hiker's thing that shows enough now counts as found; all found ends it.
 * `by`: whose hand it was.
 */
function checkFound(s: LeafSearchState, by?: number): LeafSearchState {
  let lastFound = s.lastFound;
  let changed = false;
  const things = s.things.map((t) => {
    if (t.owner === null || t.foundAt !== null) return t;
    if (shownShare(s, t) < LS.foundShare) return t;
    changed = true;
    lastFound = { owner: t.owner, at: s.time };
    return { ...t, foundAt: s.time, ...(s.hands && by !== undefined ? { foundBy: by } : {}) };
  });
  if (!changed) return s;
  const over = things.every((t) => t.owner === null || t.foundAt !== null);
  return { ...s, things, lastFound, over, ...(over ? letGo(s) : {}) };
}

/**
 * Press on the topmost piece under the pointer: it comes up into the hand.
 * It still covers what's under it, so nothing is found until it moves.
 */
export function grab(s: LeafSearchState, x: number, y: number, seat = 0): LeafSearchState {
  if (s.over || handOf(s, seat)) return s;
  const c = pieceAt(s, x, y);
  if (!c || handsOf(s).some((h) => h.id === c.id)) return s;
  const cover = [...s.cover.filter((p) => p.id !== c.id), c];
  const held = { id: c.id, dx: x - c.x, dy: y - c.y, at: s.time, from: { x, y }, moved: 0 };
  return withHand({ ...s, cover }, seat, held);
}

/** The piece in hand, where the pointer is: only moved, with nothing found yet. */
export function carried(s: LeafSearchState, x: number, y: number, seat = 0): LeafSearchState {
  const h = handOf(s, seat);
  if (s.over || !h) return s;
  const c = s.cover.find((p) => p.id === h.id);
  if (!c) return s;
  const at = placed(c.w, c.h, x - h.dx + c.w / 2, y - h.dy + c.h / 2);
  const moved = Math.max(h.moved, Math.hypot(x - h.from.x, y - h.from.y));
  const still = at.x === c.x && at.y === c.y;
  if (still && moved === h.moved) return s;
  const cover = still ? s.cover : s.cover.map((p) => (p.id === c.id ? { ...p, ...at } : p));
  return withHand({ ...s, cover }, seat, { ...h, moved });
}

/** Move the piece in hand with the pointer: what it uncovers counts at once. */
export function drag(s: LeafSearchState, x: number, y: number, seat = 0): LeafSearchState {
  const out = carried(s, x, y, seat);
  return out.cover === s.cover ? out : checkFound(out, seat);
}

/** Let go: it drops where it is, or a quick tap flicks it away from the finger. */
export function release(s: LeafSearchState, x: number, y: number, seat = 0): LeafSearchState {
  const h = handOf(s, seat);
  if (!h) return s;
  const c = s.cover.find((p) => p.id === h.id);
  if (s.over || !c) return withHand(s, seat, null);
  const tap = s.time - h.at <= LS.tapSec && h.moved < LS.tapMove;
  if (!tap) return checkFound(withHand(s, seat, null), seat);
  const rng = [...s.rng] as RngState;
  const mx = c.x + c.w / 2;
  const my = c.y + c.h / 2;
  let dx = mx - x;
  let dy = my - y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) {
    const a = nextFloat(rng) * Math.PI * 2;
    dx = Math.cos(a);
    dy = Math.sin(a);
  } else {
    dx /= len;
    dy /= len;
  }
  const at = placed(c.w, c.h, mx + dx * LS.flick, my + dy * LS.flick);
  const cover = s.cover.map((p) => (p.id === c.id ? { ...p, ...at } : p));
  return checkFound(withHand({ ...s, cover, rng }, seat, null), seat);
}

/** Falling cover: a leaf drifts down near a thing still hidden, or a wave shifts stones. */
function fall(s: LeafSearchState): LeafSearchState {
  const rng = [...s.rng] as RngState;
  const inHand = new Set(handsOf(s).map((h) => h.id));
  if (s.skin === 'beachGlass') {
    const loose = s.cover.filter((c) => !inHand.has(c.id));
    const moved = new Map<number, { x: number; y: number }>();
    for (const c of shuffle(rng, loose).slice(0, LS.wave.stones)) {
      const d = LS.wave.dist;
      moved.set(
        c.id,
        placed(
          c.w,
          c.h,
          c.x + c.w / 2 + (nextFloat(rng) * 2 - 1) * d,
          c.y + c.h / 2 + (nextFloat(rng) * 2 - 1) * d,
        ),
      );
    }
    const cover = s.cover.map((c) => (moved.has(c.id) ? { ...c, ...moved.get(c.id)! } : c));
    return checkFound({ ...s, cover, lastFall: s.time, rng });
  }
  const hidden = s.things.filter((t) => t.owner !== null && t.foundAt === null);
  const f = LS.field;
  const m = hidden.length
    ? middleOf(s, pick(rng, hidden))
    : { x: (f.left + f.right) / 2, y: (f.top + f.bottom) / 2 };
  const leaf = newPiece(
    s.skin,
    rng,
    s.nextId,
    m.x + (nextFloat(rng) * 2 - 1) * LS.fallNear,
    m.y + (nextFloat(rng) * 2 - 1) * LS.fallNear,
    s.time,
  );
  // It lands on top, under any piece in hand.
  const cover = [
    ...s.cover.filter((c) => !inHand.has(c.id)),
    leaf,
    ...s.cover.filter((c) => inHand.has(c.id)),
  ];
  return { ...s, cover, nextId: s.nextId + 1, lastFall: s.time, rng };
}

/** The clock, and the falling cover. */
export function tick(s: LeafSearchState, dt: number): LeafSearchState {
  if (s.over) return s;
  let out: LeafSearchState = { ...s, time: s.time + dt, timeLeft: s.timeLeft - dt };
  if (out.nextFall !== null && out.time >= out.nextFall) {
    out = fall({ ...out, nextFall: out.nextFall + out.fallEvery });
  }
  if (out.timeLeft <= 0) return { ...out, timeLeft: 0, ...letGo(out), over: true };
  return out;
}

/**
 * What a player does: press, move, or move and let go. `id`: online, the piece
 * they're moving, so a late move never moves the next one.
 */
export interface LeafSearchMove {
  kind: 'grab' | 'move' | 'drop';
  x: number;
  y: number;
  id?: number;
}

/** A move, as the screen does it. */
export function applyMove(s: LeafSearchState, m: LeafSearchMove, seat = 0): LeafSearchState {
  if (s.seats && !s.seats.includes(seat)) return s;
  if (m.kind === 'grab') return grab(s, m.x, m.y, seat);
  if (m.id !== undefined && handOf(s, seat)?.id !== m.id) return s;
  if (m.kind === 'move') return drag(s, m.x, m.y, seat);
  return release(drag(s, m.x, m.y, seat), m.x, m.y, seat);
}

export const LEAF_SEARCH_RULES: SharedRules<LeafSearchState, LeafSearchMove> = {
  sec: 1 / 60,
  step: tick,
  act: applyMove,
  over: (s) => s.over,
};

/** Each hiker whose thing was found passes; the rest fail. */
export const result = (s: LeafSearchState): MinigameResult =>
  passFailResult(s.order, (id) => isFound(s, id));
