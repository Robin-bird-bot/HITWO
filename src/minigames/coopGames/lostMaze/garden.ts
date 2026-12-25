/**
 * Lost in the Maze's garden (89-co-op-games.md, section 7), made from the
 * seed: a hedge maze with the fountain in the middle, a gate at each corner,
 * and landmarks spread over it. Pure, and the same on every device.
 */
import { BALANCE } from '../../../config/balance';
import { int, seedRng, shuffle } from '../../../engine/rng';
import type { Tier } from '../../types';
import { asRows, distances, growMaze, isPath, nextTo, type Grid } from '../grid';
import { STEP, type Spot } from '../walk';

const LM = BALANCE.coopGames.lostMaze;

export type MarkKind = 'bench' | 'statue' | 'sundial' | 'lamp';
export interface Garden extends Grid {
  /** The fountain's tile. It's in the way; the path goes all round it. */
  fountain: Spot;
  /** Two benches, the statue, the sundial and the lamp, on the path. */
  marks: readonly (Spot & { kind: MarkKind })[];
  /** Where each player starts, by place: a gate in the maze's edge. */
  gates: readonly Spot[];
}

const MARKS: readonly MarkKind[] = ['bench', 'statue', 'sundial', 'bench', 'lamp'];

/** The four corners' gates, each on a side of its own. */
const cornerGates = (w: number, h: number): Spot[] => [
  { x: 1, y: h - 1 },
  { x: w - 2, y: 0 },
  { x: 0, y: 1 },
  { x: w - 1, y: h - 2 },
];
/** The orders players take them in: the first two are always across from each other. */
const ORDERS = [
  [0, 1, 2, 3],
  [1, 0, 3, 2],
  [2, 3, 0, 1],
  [3, 2, 1, 0],
] as const;

function tryGarden(tier: Tier, players: number, seed: number): Garden {
  const { cells, loops } = LM.tiers[tier];
  const r = seedRng(seed);
  const from = { x: int(r, 0, cells - 1), y: int(r, 0, cells - 1) };
  const open = growMaze(r, cells, cells, from);
  const size = 2 * cells + 1;
  const mid = cells;
  for (let y = mid - 1; y <= mid + 1; y++)
    for (let x = mid - 1; x <= mid + 1; x++) open[y]![x] = x !== mid || y !== mid;

  // Another way round here and there: a dead end is cut through to the next path.
  const ends: Spot[] = [];
  const ways = (x: number, y: number) => STEP.filter(([dx, dy]) => open[y + dy]?.[x + dx]);
  for (let y = 1; y < size; y += 2)
    for (let x = 1; x < size; x += 2)
      if (open[y]![x] && ways(x, y).length === 1) ends.push({ x, y });
  let cuts = 0;
  for (const p of shuffle(r, ends)) {
    if (cuts >= loops) break;
    const way = shuffle(r, STEP).find(([dx, dy]) => {
      const [x, y] = [p.x + 2 * dx, p.y + 2 * dy];
      return !open[p.y + dy]![p.x + dx] && x > 0 && y > 0 && x < size && y < size && open[y]?.[x];
    });
    if (!way) continue;
    open[p.y + way[1]]![p.x + way[0]] = true;
    cuts++;
  }

  const corners = cornerGates(size, size);
  const gates = ORDERS[int(r, 0, ORDERS.length - 1)]!.slice(0, players).map((k) => corners[k]!);
  for (const g of gates) open[g.y]![g.x] = true;
  const m: Grid = { w: size, h: size, rows: asRows(open) };

  // One landmark in each quarter, and the lamp: at dead ends when there are some, never by a gate.
  const marks: (Spot & { kind: MarkKind })[] = [];
  const far = (p: Spot, q: Spot) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
  const free = shuffle(
    r,
    m.rows.flatMap((row, y) => [...row].map((_, x) => ({ x, y }))),
  ).filter((p) => p.x % 2 === 1 && p.y % 2 === 1 && isPath(m, p.x, p.y));
  const quarter = (p: Spot) => (p.x > mid ? 1 : 0) + (p.y > mid ? 2 : 0);
  const quarters = shuffle(r, [0, 1, 2, 3]);
  MARKS.forEach((kind, i) => {
    const could = free.filter(
      (p) =>
        (i > 3 || quarter(p) === quarters[i]) &&
        far(p, { x: mid, y: mid }) > 3 &&
        gates.every((g) => far(p, g) > 3) &&
        marks.every((o) => far(p, o) > 3),
    );
    const at = could.find((p) => nextTo(m, p.x, p.y).length === 1) ?? could[0];
    if (at) marks.push({ ...at, kind });
  });
  return { ...m, fountain: { x: mid, y: mid }, marks, gates };
}

/** How far apart the two players furthest from each other start, in steps. */
export const stepsApart = (m: Garden): number =>
  Math.max(
    ...m.gates.map((g) => {
      const dist = distances(m, [g]);
      return Math.max(...m.gates.map((o) => dist[o.y]![o.x]!));
    }),
  );

/** A garden whose players start about as far apart as the tier says. */
export function makeGarden(tier: Tier, players: number, seed: number): Garden {
  const [least, most] = LM.tiers[tier].apart;
  let best: Garden | null = null;
  let off = Infinity;
  for (let k = 0; k < 40 && off > 0; k++) {
    const m = tryGarden(tier, players, seed + k * 7919);
    if (m.marks.length < MARKS.length) continue;
    const steps = stepsApart(m);
    const by = Math.max(0, least - steps, steps - most);
    if (by < off) [best, off] = [m, by];
  }
  return best ?? tryGarden(tier, players, seed);
}
