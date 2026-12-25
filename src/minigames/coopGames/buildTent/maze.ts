/**
 * Build-a-Tent's hedge maze (89-co-op-games.md, section 4.3), from Wyatt's
 * prototype (`docs/mockups/dec24/coop-prototype/src/tent.js`). Pure, and the
 * same on every device: camp in the middle, the tent's pieces at dead ends
 * out at the edges, and gates whose buttons everyone can reach.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat, seedRng, shuffle } from '../../../engine/rng';
import type { Tier } from '../../types';

const BT = BALANCE.coopGames.buildTent;

export const PIECES = [
  'groundcloth',
  'poles',
  'tarp',
  'stakes',
  'mallet',
  'rope',
  'rainfly',
] as const;
export type Piece = (typeof PIECES)[number];
/** Past the seventh (Tier V with 3 or 4 players), more of the ones a tent can use more of. */
const MORE_PIECES: readonly Piece[] = ['stakes', 'poles'];

export interface Spot {
  x: number;
  y: number;
}
/** Shut unless someone stands on its button (`bx`, `by`). `color` is its place in the colors. */
export interface Gate extends Spot {
  bx: number;
  by: number;
  color: number;
}
export interface TentMap {
  w: number;
  h: number;
  /** Rows of '#' (hedge) and '.' (path). */
  rows: readonly string[];
  /** The middle of camp, a 5 × 5 clearing. */
  camp: Spot;
  pieces: readonly (Spot & { kind: Piece })[];
  gates: readonly Gate[];
  raccoon: Spot | null;
  /** How long each player walks, sharing it out and never looking (s). */
  walk: number;
}

const WAYS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
/** Camp's reach from its middle, in tiles. */
const CAMP = 2;

export const isPath = (m: Pick<TentMap, 'rows'>, x: number, y: number): boolean =>
  m.rows[y]?.[x] === '.';
export const inCamp = (m: Pick<TentMap, 'camp'>, x: number, y: number): boolean =>
  Math.abs(x - m.camp.x) <= CAMP && Math.abs(y - m.camp.y) <= CAMP;
export const nextTo = (m: Pick<TentMap, 'rows'>, x: number, y: number): Spot[] =>
  WAYS.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).filter((p) => isPath(m, p.x, p.y));

/** Steps from the nearest of `from` to every tile (-1: no way there). */
export function distances(
  m: Pick<TentMap, 'rows' | 'w' | 'h'>,
  from: readonly Spot[],
  shut: (x: number, y: number) => boolean = () => false,
): number[][] {
  const dist = Array.from({ length: m.h }, () => Array<number>(m.w).fill(-1));
  const queue = [...from];
  for (const p of queue) dist[p.y]![p.x] = 0;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!;
    for (const n of nextTo(m, p.x, p.y)) {
      if (dist[n.y]![n.x]! >= 0 || shut(n.x, n.y)) continue;
      dist[n.y]![n.x] = dist[p.y]![p.x]! + 1;
      queue.push(n);
    }
  }
  return dist;
}

/** Every tile of camp. */
const campTiles = (camp: Spot): Spot[] => {
  const out: Spot[] = [];
  for (let y = camp.y - CAMP; y <= camp.y + CAMP; y++)
    for (let x = camp.x - CAMP; x <= camp.x + CAMP; x++) out.push({ x, y });
  return out;
};

const same = (a: Spot, b: Spot) => a.x === b.x && a.y === b.y;

/** A way from a tile back to camp (camp left out), by the steps from camp in `dist`. */
export function wayToCamp(m: Pick<TentMap, 'rows' | 'camp'>, dist: number[][], from: Spot): Spot[] {
  const out: Spot[] = [];
  let at: Spot | undefined = from;
  while (at && !inCamp(m, at.x, at.y)) {
    out.push(at);
    const d: number = dist[at.y]![at.x]!;
    at = nextTo(m, at.x, at.y).find((n) => dist[n.y]![n.x] === d - 1);
  }
  return out;
}

/** Steps from camp with every gate shut, and with only each one open. */
export interface Reach {
  shut: number[][];
  open: readonly number[][][];
}
export function reachOf(m: Pick<TentMap, 'rows' | 'w' | 'h' | 'camp' | 'gates'>): Reach {
  const tiles = campTiles(m.camp);
  const but = (g: Gate | null) =>
    distances(m, tiles, (x, y) => m.gates.some((o) => o !== g && o.x === x && o.y === y));
  return { shut: but(null), open: m.gates.map(but) };
}
/** The gate that has to be open to get to a tile: its place, or -1 when none does. */
export const gateFor = (r: Reach, p: Spot): number =>
  r.shut[p.y]![p.x]! >= 0 ? -1 : r.open.findIndex((d) => d[p.y]![p.x]! >= 0);

export const pieceCount = (tier: Tier, players: number): number =>
  BT.tiers[tier].pieces + BT.more.pieces * (players - 2);

/** One maze from one seed. It may take more walking than the tier's. */
export function tryMaze(tier: Tier, players: number, seed: number): TentMap {
  const t = BT.tiers[tier];
  const r = seedRng(seed);
  const cols = t.cols + (players > 2 ? BT.more.cells : 0);
  const rowsN = t.rows + (players > 2 ? BT.more.cells : 0);
  const w = 2 * cols + 1;
  const h = 2 * rowsN + 1;
  const open = Array.from({ length: h }, () => Array<boolean>(w).fill(false));
  const cx = Math.floor(cols / 2);
  const cy = Math.floor(rowsN / 2);

  // ── Grown out from the middle: every hedge is cut once, so there's one way anywhere ──
  const stack: Spot[] = [{ x: cx, y: cy }];
  open[2 * cy + 1]![2 * cx + 1] = true;
  while (stack.length) {
    const { x, y } = stack[stack.length - 1]!;
    const way = shuffle(r, WAYS).find(([dx, dy]) => {
      const [nx, ny] = [x + dx, y + dy];
      return nx >= 0 && ny >= 0 && nx < cols && ny < rowsN && !open[2 * ny + 1]![2 * nx + 1];
    });
    if (!way) {
      stack.pop();
      continue;
    }
    const [dx, dy] = way;
    open[2 * y + 1 + dy]![2 * x + 1 + dx] = true;
    open[2 * (y + dy) + 1]![2 * (x + dx) + 1] = true;
    stack.push({ x: x + dx, y: y + dy });
  }
  const camp = { x: 2 * cx + 1, y: 2 * cy + 1 };
  for (const p of campTiles(camp)) open[p.y]![p.x] = true;
  const m = { w, h, camp, rows: open.map((row) => row.map((o) => (o ? '.' : '#')).join('')) };

  const dist = distances(m, campTiles(camp));
  const paths: Spot[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (isPath(m, x, y) && !inCamp(m, x, y)) paths.push({ x, y });
  // How far in from the outside (0: the outermost path).
  const edge = (p: Spot) => Math.min(3, p.x - 1, p.y - 1, w - 2 - p.x, h - 2 - p.y);
  const far = (p: Spot) => dist[p.y]![p.x]!;
  const ends = paths
    .filter((p) => nextTo(m, p.x, p.y).length === 1)
    .sort((a, b) => edge(a) - edge(b) || far(b) - far(a));

  // ── The pieces: dead ends out at the edges, far from camp and spread out ──
  const count = pieceCount(tier, players);
  const spots: Spot[] = [];
  const spread = (w + h) / 7;
  for (let near = 1; spots.length < count && near > 0; near -= 0.2) {
    const least = (spread * near) ** 2;
    for (const p of ends) {
      if (spots.length >= count) break;
      if (spots.every((q) => !same(p, q) && (p.x - q.x) ** 2 + (p.y - q.y) ** 2 >= least))
        spots.push(p);
    }
  }
  const kinds = [...PIECES, ...MORE_PIECES];
  const pieces = spots.map((p, i) => ({ ...p, kind: kinds[i]! }));

  // Too much walking or too little, whatever the gates do: it won't be used.
  const trips = pieces.reduce((a, p) => a + 2 * far(p), 0) * BT.stepSec;
  if (t.gates && (trips / players > t.walk[1] || trips / (players - 1) < t.walk[0]))
    return { ...m, pieces, gates: [], raccoon: null, walk: trips / players };

  // ── The gates: each about halfway out on the way to a piece, which it really
  // shuts in (camp joins up paths, so there can be another way round). No piece
  // is ever behind two ──
  const gates: Gate[] = [];
  const shut = (x: number, y: number) => gates.some((g) => g.x === x && g.y === y);
  const byFar = [...pieces].sort((a, b) => far(b) - far(a));
  for (const p of byFar) {
    if (gates.length >= t.gates) break;
    if (gateFor(reachOf({ ...m, gates }), p) >= 0) continue;
    const way = wayToCamp(m, dist, p);
    const half = way.length * 0.45;
    const at = way
      .filter((q, k) => k >= 2 && k <= way.length - 3 && nextTo(m, q.x, q.y).length === 2)
      .sort((a, b) => Math.abs(way.indexOf(a) - half) - Math.abs(way.indexOf(b) - half))
      .find((q) => {
        if (shut(q.x, q.y)) return false;
        const then = reachOf({ ...m, gates: [...gates, { ...q, bx: -1, by: -1, color: 0 }] });
        return (
          gateFor(then, p) === gates.length &&
          pieces.every((o) => then.shut[o.y]![o.x]! >= 0 || gateFor(then, o) >= 0)
        );
      });
    if (at) gates.push({ ...at, bx: -1, by: -1, color: gates.length });
  }
  // Their buttons: where everyone can go with every gate shut, about [9] tiles from the gate.
  const free = distances(m, campTiles(camp), shut);
  for (const g of gates) {
    const away = distances(m, [g]);
    const off = (p: Spot) => away[p.y]![p.x]!;
    const could = paths
      .filter(
        (p) =>
          free[p.y]![p.x]! >= 0 &&
          !pieces.some((o) => same(o, p)) &&
          !gates.some((o) => o.bx === p.x && o.by === p.y),
      )
      .map((p) => ({ ...p, end: nextTo(m, p.x, p.y).length === 1 }))
      .sort(
        (a, b) =>
          Number(b.end) - Number(a.end) ||
          Math.abs(off(a) - BT.buttonAway) - Math.abs(off(b) - BT.buttonAway),
      );
    const at = could.find((p) => off(p) >= BT.buttonLeast) ?? could[0]!;
    g.bx = at.x;
    g.by = at.y;
  }

  let raccoon: Spot | null = null;
  if (t.raccoon) {
    const could = ends.filter((p) => free[p.y]![p.x]! >= 0 && !pieces.some((o) => same(o, p)));
    if (could.length) raccoon = { ...could[Math.floor(nextFloat(r) * could.length)]! };
  }
  // Every piece's trip there and back, shared out. One player holds the button
  // while the others fetch what's behind a gate.
  const reach = reachOf({ ...m, gates });
  let walk = 0;
  for (const p of pieces) {
    const g = gateFor(reach, p);
    const steps = (g < 0 ? reach.shut : reach.open[g]!)[p.y]![p.x]!;
    walk += (2 * steps * BT.stepSec) / (g < 0 ? players : players - 1);
  }
  return { ...m, pieces, gates, raccoon, walk };
}

/** How far a maze's walking is outside its tier's range (0: in it). One short of a gate is far off. */
export function offRange(tier: Tier, m: TentMap): number {
  const { walk, gates } = BT.tiers[tier];
  return Math.max(0, walk[0] - m.walk, m.walk - walk[1]) + (gates - m.gates.length) * 100;
}

/** The maze for a seed: one whose walking suits the tier, or the nearest of them. */
export function makeMaze(tier: Tier, players: number, seed: number): TentMap {
  let best = tryMaze(tier, players, seed);
  for (let k = 1; k < BT.tries && offRange(tier, best) > 0; k++) {
    const m = tryMaze(tier, players, seed + k * 7919);
    if (offRange(tier, m) < offRange(tier, best)) best = m;
  }
  return best;
}

/** Time for a maze: its walking, with room to look, and more for each gate. */
export function mazeSec(tier: Tier, m: { walk: number; gates: readonly unknown[] }): number {
  const { dark } = BT.tiers[tier];
  const sec =
    m.walk * (dark ? BT.lookTimesDark : BT.lookTimes) + BT.baseSec + m.gates.length * BT.gateSec;
  return Math.max(BT.leastSec, Math.round(sec / 5) * 5);
}

/** About how long a tier gives: a maze in the middle of its walking (the pop-up's bar, before there's a maze). */
export const usualSec = (tier: Tier): number => {
  const { walk, gates } = BT.tiers[tier];
  return mazeSec(tier, { walk: (walk[0] + walk[1]) / 2, gates: Array.from({ length: gates }) });
};
