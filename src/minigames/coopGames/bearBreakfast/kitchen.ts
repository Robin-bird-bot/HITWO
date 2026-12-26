/**
 * Bear Breakfast's kitchen (docs/design/98-new-games.md, section 7.1), built
 * by hand from the mock-up's: one for two players and one for three or four,
 * with another table, stump and fire. Pure.
 *
 * | | |
 * | --- | --- |
 * | `#` `.` `~` | brush, ground, the creek |
 * | `b` `t` | where a bear sits, and its picnic table |
 * | `=` | the log counter |
 * | `F` `B` `H` `D` `E` `A` | crates: fish, berries, honey, bread, eggs, batter |
 * | `S` `W` | a stump, the washing spot |
 * | `C` `c` | a fire with its pan (two by two), and the second one |
 * | `T` `R` `X` | the plating table, the rack of clean plates, the scrap bucket |
 * | `1`–`4` | where each place in line starts |
 */
import { STEP, type Spot, type Way } from '../walk';
import type { Raw } from './food';

const TWO: readonly string[] = [
  '####################',
  '#..................#',
  '#..b......b.....b..#',
  '#.ttt....ttt...ttt.#',
  '##================##',
  '#.......#......#...#',
  '#FBD.1..#..S...#.~~#',
  '#HEA........S....W~#',
  '#.......#......#.~~#',
  '###..####....###.###',
  '#.......2CC........#',
  '#..TTTT..CCX..RR...#',
  '#..................#',
  '#..................#',
  '####################',
];
const MORE: readonly string[] = [
  '####################',
  '#..................#',
  '#.b...b....b...b...#',
  '#ttt.ttt..ttt.ttt..#',
  '##================##',
  '#....4..#......#...#',
  '#FBD.1..#..S..S#.~~#',
  '#HEA........S....W~#',
  '#.......#......#.~~#',
  '###..####....###.###',
  '#......2CC..cc.3...#',
  '#.TTTT..CCX.cc..RR.#',
  '#..................#',
  '#..................#',
  '####################',
];

const CRATES: Readonly<Record<string, Raw>> = {
  F: 'fish',
  B: 'berries',
  H: 'honey',
  D: 'bread',
  E: 'egg',
  A: 'batter',
};

export type StationKind =
  'crate' | 'counter' | 'table' | 'stump' | 'pan' | 'wash' | 'rack' | 'bucket';
/** Somewhere to put things, take them or work: what a hiker faces. */
export interface Station {
  kind: StationKind;
  /** Its tiles: the fire has four and the rack two. */
  tiles: readonly Spot[];
  /** A crate's food. */
  holds: Raw | null;
}

export interface Kitchen {
  rows: readonly string[];
  w: number;
  h: number;
  stations: readonly Station[];
  /** By tile (`y * w + x`): its station, or −1. */
  at: readonly number[];
  /** Can a hiker stand here? */
  open: readonly boolean[];
  /** Where each place in line starts. */
  starts: readonly Spot[];
  /** Where the bears sit. */
  seats: readonly Spot[];
}

const KINDS: Readonly<Record<string, StationKind>> = {
  '=': 'counter',
  S: 'stump',
  W: 'wash',
  C: 'pan',
  c: 'pan',
  T: 'table',
  R: 'rack',
  X: 'bucket',
  ...Object.fromEntries(Object.keys(CRATES).map((ch) => [ch, 'crate'])),
};
/** These are one thing, however many tiles they take. */
const WHOLE: ReadonlySet<string> = new Set(['C', 'c', 'R']);

/** The counter's row: the bears are past it. */
export const COUNTER_Y = 4;

function read(rows: readonly string[]): Kitchen {
  const [w, h] = [rows[0]!.length, rows.length];
  const stations: { kind: StationKind; tiles: Spot[]; holds: Raw | null }[] = [];
  const whole = new Map<string, number>();
  const at = Array<number>(w * h).fill(-1);
  const open = Array<boolean>(w * h).fill(false);
  const starts: Spot[] = [];
  const seats: Spot[] = [];
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const k = y * w + x;
      if (ch === 'b') seats.push({ x, y });
      if (+ch) starts[+ch - 1] = { x, y };
      if (y > COUNTER_Y && (ch === '.' || +ch)) open[k] = true;
      const kind = KINDS[ch];
      if (!kind) return;
      const known = whole.get(ch);
      if (known !== undefined) stations[known]!.tiles.push({ x, y });
      else stations.push({ kind, tiles: [{ x, y }], holds: CRATES[ch] ?? null });
      at[k] = known ?? stations.length - 1;
      if (WHOLE.has(ch)) whole.set(ch, at[k]!);
    }),
  );
  return { rows, w, h, stations, at, open, starts, seats };
}

const [two, more] = [read(TWO), read(MORE)];
/** The kitchen for this many players. */
export const kitchenFor = (players: number): Kitchen => (players > 2 ? more : two);

export const stationAt = (k: Kitchen, p: Spot): number => k.at[p.y * k.w + p.x] ?? -1;
export const isOpen = (k: Kitchen, x: number, y: number): boolean =>
  x >= 0 && x < k.w && !!k.open[y * k.w + x];
/** The stations of a kind, by index. */
export const allOf = (k: Kitchen, kind: StationKind): number[] =>
  k.stations.flatMap((s, i) => (s.kind === kind ? [i] : []));
/** The counter's tiles someone can stand at: where the serving spot can be. */
export const serveSpots = (k: Kitchen): number[] =>
  allOf(k, 'counter').filter((i) => {
    const { x, y } = k.stations[i]!.tiles[0]!;
    return isOpen(k, x, y + 1);
  });

const WAYS: readonly Way[] = [0, 1, 2, 3];
/** Steps from every tile to stand beside this station (−1: no way there). */
const known = new WeakMap<Kitchen, Map<number, Int16Array>>();
export function stepsTo(k: Kitchen, station: number): Int16Array {
  let all = known.get(k);
  if (!all) known.set(k, (all = new Map()));
  const had = all.get(station);
  if (had) return had;
  const dist = new Int16Array(k.w * k.h).fill(-1);
  const queue: Spot[] = [];
  const see = (x: number, y: number, d: number) => {
    if (!isOpen(k, x, y) || dist[y * k.w + x]! >= 0) return;
    dist[y * k.w + x] = d;
    queue.push({ x, y });
  };
  for (const t of k.stations[station]!.tiles)
    for (const [dx, dy] of STEP) see(t.x + dx, t.y + dy, 0);
  for (const p of queue)
    for (const [dx, dy] of STEP) see(p.x + dx, p.y + dy, dist[p.y * k.w + p.x]! + 1);
  all.set(station, dist);
  return dist;
}
/** Which way to go from here to stand beside it, or to turn to it once there. */
export function wayTo(k: Kitchen, from: Spot, station: number): Way | null {
  const dist = stepsTo(k, station);
  const here = dist[from.y * k.w + from.x]!;
  if (here < 0) return null;
  for (const way of WAYS) {
    const p = { x: from.x + STEP[way]![0], y: from.y + STEP[way]![1] };
    if (
      here === 0
        ? stationAt(k, p) === station
        : isOpen(k, p.x, p.y) && dist[p.y * k.w + p.x] === here - 1
    )
      return way;
  }
  return null;
}
