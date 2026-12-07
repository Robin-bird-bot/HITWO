/**
 * Dodge's floor patches: the sand (52-gallery-dodge-biome-games-and-muffin.md,
 * section 2; spotted, smooth and in clumps since
 * 53-dec-7-fixes-games-and-dodge-weather.md, section 8), and snow's ice and
 * snow patches (53, section 9.3), which are placed and drawn the same way.
 *
 * - **The grid** is kept as fractions of the box: a cell is a column and a
 *   row, and where it is comes from the box as it is now, so the patches
 *   stretch with the box (the Sword Bear's shrink, the Woods Monster's).
 * - **Clumps** (53, section 8), seeded: a few seed cells, then each next cell
 *   is a free neighbour of a patch cell most of the time (else a new seed),
 *   until the count. Never a cell the sprite starts in (the box's middle,
 *   where four cells meet, so all four stay clear), and never a whole row or
 *   column (with the other patches counted in), so there's always a clear way
 *   across.
 * - **The look:** one smooth shape, no cell edges: the cells of a clump join,
 *   and a corner is rounded wherever both neighbours on that corner aren't
 *   patch (`patchPath`).
 * - **On a patch** the sprite's middle decides.
 * - **The demo bot** goes around slow patches when it can: the cheapest way
 *   through the grid (a patch cell costs several clear ones), cutting
 *   corners where the straight line misses them.
 *
 * A cell is a number: row × grid + column. Scene units.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { edges, type Box } from './geometry';
import type { Point } from './shapes';
import type { Tier } from './types';

const S = BALANCE.minigames.dodge.sand;

/** Cells across (and down). */
export const SAND_GRID: number = S.grid;

const colOf = (cell: number) => cell % SAND_GRID;
const rowOf = (cell: number) => Math.floor(cell / SAND_GRID);
const cellAt = (col: number, row: number) => row * SAND_GRID + col;
const inGrid = (n: number) => n >= 0 && n < SAND_GRID;
const ALL_CELLS = Array.from({ length: SAND_GRID * SAND_GRID }, (_, i) => i);

/** Where the sprite starts, as fractions of the box: its middle. */
export const START: Point = { x: 0.5, y: 0.5 };

/** The columns (or rows) a fraction of the box touches: one, or two on a line between them. */
function linesAt(f: number): number[] {
  const g = f * SAND_GRID;
  const near = Math.round(g);
  const out = Math.abs(g - near) < 1e-9 ? [near - 1, near] : [Math.floor(g)];
  return out.filter(inGrid);
}

/** Every cell a point (as fractions of the box) touches: up to four where cells meet. */
export function cellsTouching(f: Point): number[] {
  return linesAt(f.y).flatMap((row) => linesAt(f.x).map((col) => cellAt(col, row)));
}

/** The cells beside a cell (above, right, below and left), those in the grid. */
export function besideCells(cell: number): number[] {
  const col = colOf(cell);
  const row = rowOf(cell);
  return (
    [
      [col, row - 1],
      [col + 1, row],
      [col, row + 1],
      [col - 1, row],
    ] as const
  )
    .filter(([c, r]) => inGrid(c) && inGrid(r))
    .map(([c, r]) => cellAt(c, r));
}

/** Whether `cells` with `cell` added cover a whole row or a whole column. */
export function fillsLine(cells: ReadonlySet<number>, cell: number): boolean {
  const has = (c: number) => c === cell || cells.has(c);
  const line = Array.from({ length: SAND_GRID }, (_, i) => i);
  return (
    line.every((col) => has(cellAt(col, rowOf(cell)))) ||
    line.every((row) => has(cellAt(colOf(cell), row)))
  );
}

/**
 * Patches in clumps (53, section 8), seeded: `seeds` cells first, then each
 * next cell is a free neighbour of a patch cell `grow` of the time (else a
 * new seed), until there are `want`. Never a `blocked` cell or one of
 * `others` (the other patches), and never a whole row or column, the
 * others counted in. Fewer only if nothing is free.
 */
export function placeClumps(
  rng: RngState,
  want: number,
  seeds: number,
  blocked: ReadonlySet<number>,
  others: ReadonlySet<number> = new Set(),
  grow: number = S.grow,
): number[] {
  const cells = new Set<number>();
  const ok = (c: number) =>
    !blocked.has(c) &&
    !others.has(c) &&
    !cells.has(c) &&
    !fillsLine(new Set([...cells, ...others]), c);
  const seed = (): boolean => {
    const free = ALL_CELLS.filter(ok);
    if (!free.length) return false;
    cells.add(pick(rng, free));
    return true;
  };
  for (let i = 0; i < Math.min(seeds, want); i++) if (!seed()) break;
  while (cells.size < want) {
    if (cells.size && nextFloat(rng) < grow) {
      const edge = [...new Set([...cells].sort((a, b) => a - b).flatMap(besideCells))].filter(ok);
      if (edge.length) {
        cells.add(pick(rng, edge));
        continue;
      }
    }
    if (!seed()) break;
  }
  return [...cells].sort((a, b) => a - b);
}

/** The cells the sprite starts in (where four cells meet): no patch there. */
export const startCells = (start: Point = START): ReadonlySet<number> =>
  new Set(cellsTouching(start));

/**
 * The sand at the start: the tier's count in clumps, seeded, never a cell the
 * sprite starts in (`start`, as fractions of the box) and never a whole row
 * or column.
 */
export function placeSand(rng: RngState, tier: Tier, start: Point = START): number[] {
  return placeClumps(rng, S.cells[tier], S.seeds[tier], startCells(start));
}

/** A cell's rectangle in the box as it is now (top left, width and height). */
export function sandCellRect(
  box: Box,
  cell: number,
): { x: number; y: number; w: number; h: number } {
  const e = edges(box);
  const w = box.w / SAND_GRID;
  const h = box.h / SAND_GRID;
  return { x: e.left + colOf(cell) * w, y: e.top + rowOf(cell) * h, w, h };
}

/** The cell a point is in, in the box as it is now (a point outside goes to the nearest). */
export function cellOf(box: Box, p: Point): number {
  const e = edges(box);
  const line = (at: number, lo: number, size: number) =>
    size > 0 ? Math.min(SAND_GRID - 1, Math.max(0, Math.floor(((at - lo) / size) * SAND_GRID))) : 0;
  return cellAt(line(p.x, e.left, box.w), line(p.y, e.top, box.h));
}

/** Whether a point is on one of these cells (sand, ice or snow). */
export const onCellsAt = (box: Box, cells: readonly number[], p: Point): boolean =>
  cells.length > 0 && cells.includes(cellOf(box, p));

/** Whether a point is on sand. */
export const onSandAt = onCellsAt;

/**
 * Which corners of a cell are rounded (53, section 8): each where both
 * neighbours on that corner aren't in `cells` (the box's edge counts as
 * not). Top left, top right, bottom right, bottom left.
 */
export function roundCorners(
  cells: ReadonlySet<number>,
  cell: number,
): [boolean, boolean, boolean, boolean] {
  const col = colOf(cell);
  const row = rowOf(cell);
  const has = (c: number, r: number) => inGrid(c) && inGrid(r) && cells.has(cellAt(c, r));
  const up = has(col, row - 1);
  const right = has(col + 1, row);
  const down = has(col, row + 1);
  const left = has(col - 1, row);
  return [!up && !left, !up && !right, !down && !right, !down && !left];
}

/** A hair (scene units) each cell reaches into a neighbour, so joined cells show no seam. */
const SEAM = 0.05;

/**
 * The patches as one smooth shape (53, section 8): an SVG path in scene
 * units, in the box as it is now. Each cell is a rectangle, its corners
 * rounded by `round` of a cell where `roundCorners` says, all wound the same
 * way, so filled together they make one shape with no inner edges.
 */
export function patchPath(box: Box, cells: readonly number[], round: number = S.round): string {
  const set = new Set(cells);
  const n = (v: number) => String(Math.round(v * 100) / 100);
  return cells
    .map((cell) => {
      const r = sandCellRect(box, cell);
      const rad = round * Math.min(r.w, r.h);
      const [tl, tr, br, bl] = roundCorners(set, cell).map((on) => (on ? rad : 0)) as [
        number,
        number,
        number,
        number,
      ];
      const col = colOf(cell);
      const row = rowOf(cell);
      const near = (c: number, rr: number) =>
        inGrid(c) && inGrid(rr) && set.has(cellAt(c, rr)) ? SEAM : 0;
      const x0 = r.x - near(col - 1, row);
      const x1 = r.x + r.w + near(col + 1, row);
      const y0 = r.y - near(col, row - 1);
      const y1 = r.y + r.h + near(col, row + 1);
      const to = (x: number, y: number, a: number) =>
        a > 0 ? `A${n(a)} ${n(a)} 0 0 1 ${n(x)} ${n(y)}` : `L${n(x)} ${n(y)}`;
      return [
        `M${n(x0 + tl)} ${n(y0)}`,
        `L${n(x1 - tr)} ${n(y0)}`,
        to(x1, y0 + tr, tr),
        `L${n(x1)} ${n(y1 - br)}`,
        to(x1 - br, y1, br),
        `L${n(x0 + bl)} ${n(y1)}`,
        to(x0, y1 - bl, bl),
        `L${n(x0)} ${n(y0 + tl)}`,
        to(x0 + tl, y0, tl),
        'Z',
      ].join('');
    })
    .join('');
}

/** A cell's middle, in the box as it is now. */
function middle(box: Box, cell: number): Point {
  const r = sandCellRect(box, cell);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/**
 * The cheapest way from cell `a` to cell `b` through the grid: steps to the
 * 8 cells around, sand costing ×`botPath` as much (more than it slows, so
 * the demo goes around), and no corner cut past sand. The cells in order,
 * `a` and `b` included.
 */
function cheapestPath(box: Box, sand: ReadonlySet<number>, a: number, b: number): number[] {
  const n = SAND_GRID * SAND_GRID;
  const cost = Array.from({ length: n }, () => Infinity);
  const prev = Array.from({ length: n }, () => -1);
  const done = new Set<number>();
  const cw = box.w / SAND_GRID;
  const ch = box.h / SAND_GRID;
  cost[a] = 0;
  while (done.size < n) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done.has(i) && (u < 0 || cost[i]! < cost[u]!)) u = i;
    if (u < 0 || u === b || !Number.isFinite(cost[u]!)) break;
    done.add(u);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = colOf(u) + dc;
        const r = rowOf(u) + dr;
        if ((!dc && !dr) || !inGrid(c) || !inGrid(r)) continue;
        // A diagonal step only where neither cell beside it is sand.
        if (dc && dr && (sand.has(cellAt(c, rowOf(u))) || sand.has(cellAt(colOf(u), r)))) continue;
        const v = cellAt(c, r);
        const step = Math.hypot(dc * cw, dr * ch) * (sand.has(v) ? S.botPath : 1);
        if (cost[u]! + step < cost[v]!) {
          cost[v] = cost[u]! + step;
          prev[v] = u;
        }
      }
    }
  }
  const path = [b];
  while (path[0] !== a && prev[path[0]!]! >= 0) path.unshift(prev[path[0]!]!);
  return path[0] === a ? path : [a, b];
}

/**
 * Where the demo bot heads next on its way from `from` to `to`: straight
 * there if the line misses the slow cells (the cells it starts and ends in
 * don't count), or else the farthest cell along the cheapest way that it
 * can see in a straight line.
 */
export function sandWaypoint(box: Box, sand: readonly number[], from: Point, to: Point): Point {
  if (!sand.length) return to;
  const set = new Set(sand);
  const a = cellOf(box, from);
  const b = cellOf(box, to);
  const clear = (p: Point, q: Point) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y)));
    for (let i = 0; i <= steps; i++) {
      const c = cellOf(box, {
        x: p.x + ((q.x - p.x) * i) / steps,
        y: p.y + ((q.y - p.y) * i) / steps,
      });
      if (c !== a && c !== b && set.has(c)) return false;
    }
    return true;
  };
  if (a === b || clear(from, to)) return to;
  const path = cheapestPath(box, set, a, b);
  for (let i = path.length - 1; i >= 1; i--) {
    const m = middle(box, path[i]!);
    if (clear(from, m)) return m;
  }
  return middle(box, path[1] ?? b);
}
