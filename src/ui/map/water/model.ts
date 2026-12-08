/**
 * Water that moves (43-phase-12f.md, section 7): what the water layer needs,
 * worked out once from a section's land grid (its water cells).
 *
 * - **Bodies:** each lake, pond and the ocean, with its cells.
 * - **Distance from the shore,** in cells, for every water cell: the ocean's
 *   waves roll in over it, and a lake tile far from the shore gets a kayak.
 * - **Shorelines:** the edge of the water as smooth lines (marching squares),
 *   for the dashed lapping line.
 * - **Glints and ripples,** placed on open water, seeded so a section always
 *   looks the same.
 * - **The ocean's band** (the Oregon Coast; 55-medium-fixes-caps-and-the-shop.md,
 *   section 1): built from the painted sea's own mask (`coast.ts`), not these
 *   cells, so the surf follows the coast the player sees.
 *
 * Pure: nothing here draws.
 */
import { MAP_STYLE, u } from '../../../config/mapStyle';
import { nextFloat, seedRng } from '../../../engine/rng';
import { LAND } from '../illustrated/land/model';
import { buildCoast, seaFromGrid, type CoastBand, type SeaMask } from './coast';

export interface WaterGrid {
  gw: number;
  gh: number;
  /** Land type per cell (`LAND`). */
  type: Uint8Array;
  /**
   * The lakes, ponds and ocean, per cell. Only these move: rivers and creeks
   * run through every River tile, and a hiker there doesn't stand in a lake.
   * Left out, every water cell counts.
   */
  lake?: Uint8Array;
  /** The land's top left and size, in world pixels. */
  x0: number;
  y0: number;
  width: number;
  height: number;
}

export interface Glint {
  x: number;
  y: number;
  /** Its own clock: a phase, and a speed and size factor. */
  ph: number;
  s: number;
}

export interface Ripple {
  x: number;
  y: number;
  ph: number;
  /** Its length, in world pixels. */
  len: number;
  /** The body it drifts across (it wraps inside its box). */
  body: number;
}

export interface WaterBody {
  cells: number;
  ocean: boolean;
  /** Its box, in world pixels. */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface Shore {
  pts: number[];
  body: number;
  box: { x0: number; y0: number; x1: number; y1: number };
}

export interface WaterModel {
  x0: number;
  y0: number;
  cell: number;
  gw: number;
  gh: number;
  /** Which body each cell is in (−1: land). */
  body: Int32Array;
  /** Cells from the shore, per water cell (0 next to land; −1 on land). */
  dist: Int16Array;
  bodies: WaterBody[];
  glints: Glint[];
  ripples: Ripple[];
  /** Shorelines as flat [x, y, x, y, …] world-pixel lists, with their body and box. */
  shores: Shore[];
  /** The Oregon Coast's surf, foam, wet sand and wavelets. */
  ocean?: CoastBand;
  /** Still water (the Marshland's murky ponds): fewer glints and ripples, no lapping. */
  still: boolean;
}

const N = MAP_STYLE.water;

/**
 * Builds the water from a land grid. `ocean`: the palette has an ocean (the
 * Oregon Coast), and it's the body touching the land's west edge. `sea`: the
 * painted sea's mask, for the ocean's band (without it, the band comes from
 * the grid's ocean cells). `still`: the Marshland's ponds.
 */
export function buildWater(
  grid: WaterGrid,
  {
    seed,
    ocean = false,
    still = false,
    sea,
  }: { seed: number; ocean?: boolean; still?: boolean; sea?: SeaMask },
): WaterModel {
  const { gw, gh, type } = grid;
  const cell = grid.width / gw;
  const n = gw * gh;
  const lake = grid.lake;
  const isWater = (i: number) => type[i] === LAND.water && (!lake || lake[i] === 1);
  const rng = seedRng(seed);
  const rnd = () => nextFloat(rng);
  const cx = (gx: number) => grid.x0 + (gx + 0.5) * cell;
  const cy = (gy: number) => grid.y0 + (gy + 0.5) * cell;

  // ── Bodies: connected water (4 neighbours) ──
  const body = new Int32Array(n).fill(-1);
  const bodies: WaterBody[] = [];
  const queue = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (!isWater(start) || body[start]! >= 0) continue;
    const id = bodies.length;
    const b: WaterBody = {
      cells: 0,
      ocean: false,
      minX: Infinity,
      maxX: -Infinity,
      minY: Infinity,
      maxY: -Infinity,
    };
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    body[start] = id;
    let west = false;
    while (head < tail) {
      const i = queue[head++]!;
      const gx = i % gw;
      const gy = (i / gw) | 0;
      b.cells += 1;
      if (gx === 0) west = true;
      b.minX = Math.min(b.minX, cx(gx));
      b.maxX = Math.max(b.maxX, cx(gx));
      b.minY = Math.min(b.minY, cy(gy));
      b.maxY = Math.max(b.maxY, cy(gy));
      for (const j of [gx > 0 ? i - 1 : -1, gx < gw - 1 ? i + 1 : -1, i - gw, i + gw]) {
        if (j < 0 || j >= n || body[j]! >= 0 || !isWater(j)) continue;
        body[j] = id;
        queue[tail++] = j;
      }
    }
    b.ocean = ocean && west;
    bodies.push(b);
  }

  // ── Distance from the shore, in cells (water only) ──
  const dist = new Int16Array(n).fill(-1);
  {
    let head = 0;
    let tail = 0;
    for (let i = 0; i < n; i++) {
      if (!isWater(i)) continue;
      const gx = i % gw;
      const touches =
        (gx > 0 && !isWater(i - 1)) ||
        (gx < gw - 1 && !isWater(i + 1)) ||
        (i >= gw && !isWater(i - gw)) ||
        (i + gw < n && !isWater(i + gw));
      if (touches) {
        dist[i] = 0;
        queue[tail++] = i;
      }
    }
    while (head < tail) {
      const i = queue[head++]!;
      const gx = i % gw;
      for (const j of [gx > 0 ? i - 1 : -1, gx < gw - 1 ? i + 1 : -1, i - gw, i + gw]) {
        if (j < 0 || j >= n || !isWater(j) || dist[j]! >= 0) continue;
        dist[j] = dist[i]! + 1;
        queue[tail++] = j;
      }
    }
  }

  // ── Glints and ripples: by each body's size, on open water ──
  const amount = still ? N.stillShare : 1;
  const glints: Glint[] = [];
  const ripples: Ripple[] = [];
  const cellArea = (cell / u(1)) ** 2;
  const open = (i: number) => (dist[i] ?? -1) >= N.openCells;
  bodies.forEach((b, id) => {
    if (b.ocean) return; // The ocean has its own wavelets in its band.
    const share = (b.cells * cellArea) / N.refLakeArea;
    const g = Math.min(N.glints.max, Math.round(N.glints.perLake * share * amount));
    const r = Math.min(N.ripples.max, Math.round(N.ripples.perLake * share * amount));
    const pickCell = () => {
      for (let k = 0; k < 40; k++) {
        const gx = Math.floor(
          ((b.minX - grid.x0) / cell + rnd() * ((b.maxX - b.minX) / cell + 1)) | 0,
        );
        const gy = Math.floor(
          ((b.minY - grid.y0) / cell + rnd() * ((b.maxY - b.minY) / cell + 1)) | 0,
        );
        const i = gy * gw + gx;
        if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && body[i] === id && open(i))
          return { gx, gy };
      }
      return undefined;
    };
    for (let k = 0; k < g; k++) {
      const c = pickCell();
      if (c)
        glints.push({ x: cx(c.gx), y: cy(c.gy), ph: rnd() * Math.PI * 2, s: 0.6 + rnd() * 0.8 });
    }
    for (let k = 0; k < r; k++) {
      const c = pickCell();
      if (!c) continue;
      const [a, z] = N.ripples.length;
      ripples.push({
        x: cx(c.gx),
        y: cy(c.gy),
        ph: rnd() * Math.PI * 2,
        len: u(a + rnd() * (z - a)),
        body: id,
      });
    }
  });

  return {
    x0: grid.x0,
    y0: grid.y0,
    cell,
    gw,
    gh,
    body,
    dist,
    bodies,
    glints,
    ripples,
    shores: still ? [] : shorelines(grid, body),
    ...(ocean && (sea || bodies.some((b) => b.ocean))
      ? {
          ocean: buildCoast(sea ?? seaFromGrid(grid, (i) => bodies[body[i]!]?.ocean === true), rnd),
        }
      : {}),
    still,
  };
}

/**
 * The water's edge as smooth lines (marching squares over the cell centres,
 * chained, then rounded once), each with the body it borders.
 */
export function shorelines(grid: WaterGrid, body: Int32Array): Shore[] {
  const { gw, gh, type, lake } = grid;
  const cell = grid.width / gw;
  const w = (gx: number, gy: number) => {
    const i = gy * gw + gx;
    return type[i] === LAND.water && (!lake || lake[i] === 1);
  };
  // Edge midpoints of square (x, y), in doubled cell-centre coordinates (integers).
  const T = (x: number, y: number) => [2 * x + 1, 2 * y] as const;
  const R = (x: number, y: number) => [2 * x + 2, 2 * y + 1] as const;
  const B = (x: number, y: number) => [2 * x + 1, 2 * y + 2] as const;
  const L = (x: number, y: number) => [2 * x, 2 * y + 1] as const;
  type P = readonly [number, number];
  const segs: [P, P, number][] = [];
  for (let y = 0; y < gh - 1; y++) {
    for (let x = 0; x < gw - 1; x++) {
      const k =
        (w(x, y) ? 8 : 0) |
        (w(x + 1, y) ? 4 : 0) |
        (w(x + 1, y + 1) ? 2 : 0) |
        (w(x, y + 1) ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const id = Math.max(
        body[y * gw + x]!,
        body[y * gw + x + 1]!,
        body[(y + 1) * gw + x + 1]!,
        body[(y + 1) * gw + x]!,
      );
      const add = (a: P, b: P) => segs.push([a, b, id]);
      switch (k) {
        case 1:
        case 14:
          add(L(x, y), B(x, y));
          break;
        case 2:
        case 13:
          add(B(x, y), R(x, y));
          break;
        case 3:
        case 12:
          add(L(x, y), R(x, y));
          break;
        case 4:
        case 11:
          add(T(x, y), R(x, y));
          break;
        case 6:
        case 9:
          add(T(x, y), B(x, y));
          break;
        case 7:
        case 8:
          add(L(x, y), T(x, y));
          break;
        case 5:
          add(L(x, y), T(x, y));
          add(B(x, y), R(x, y));
          break;
        case 10:
          add(T(x, y), R(x, y));
          add(L(x, y), B(x, y));
          break;
      }
    }
  }
  // Chain the segments into lines.
  const key = (p: P) => p[0] * 100003 + p[1];
  const at = new Map<number, number[]>();
  segs.forEach(([a, b], i) => {
    for (const p of [a, b]) {
      const k = key(p);
      const list = at.get(k);
      if (list) list.push(i);
      else at.set(k, [i]);
    }
  });
  const used = new Uint8Array(segs.length);
  const toWorld = (p: P) => [grid.x0 + (p[0] / 2 + 0.5) * cell, grid.y0 + (p[1] / 2 + 0.5) * cell];
  const lines: Shore[] = [];
  for (let s = 0; s < segs.length; s++) {
    if (used[s]) continue;
    used[s] = 1;
    const [a, b, id] = segs[s]!;
    const chain: P[] = [a, b];
    // Grow from the end, then from the start.
    for (const fromEnd of [true, false]) {
      for (;;) {
        const tip = fromEnd ? chain[chain.length - 1]! : chain[0]!;
        const next = (at.get(key(tip)) ?? []).find((i) => !used[i]);
        if (next === undefined) break;
        used[next] = 1;
        const [p, q] = segs[next]!;
        const other = key(p) === key(tip) ? q : p;
        if (fromEnd) chain.push(other);
        else chain.unshift(other);
      }
    }
    if (chain.length < N.shore.minPoints) continue;
    // Round it once (Chaikin), so the dashes follow a smooth shore.
    const raw = chain.map(toWorld);
    const smooth: number[] = [];
    for (let i = 0; i < raw.length - 1; i++) {
      const [x1, y1] = raw[i]!;
      const [x2, y2] = raw[i + 1]!;
      smooth.push(0.75 * x1! + 0.25 * x2!, 0.75 * y1! + 0.25 * y2!);
      smooth.push(0.25 * x1! + 0.75 * x2!, 0.25 * y1! + 0.75 * y2!);
    }
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (let i = 0; i < smooth.length; i += 2) {
      box.x0 = Math.min(box.x0, smooth[i]!);
      box.x1 = Math.max(box.x1, smooth[i]!);
      box.y0 = Math.min(box.y0, smooth[i + 1]!);
      box.y1 = Math.max(box.y1, smooth[i + 1]!);
    }
    lines.push({ pts: smooth, body: id, box });
  }
  return lines;
}

/**
 * A tile on the water (section 7): its centre is a water cell. Far from the
 * shore its hikers ride in a kayak; nearer it they stand waist-deep.
 */
export function waterRide(
  model: Pick<WaterModel, 'x0' | 'y0' | 'cell' | 'gw' | 'gh' | 'dist'>,
  center: { x: number; y: number },
): 'kayak' | 'wade' | undefined {
  const gx = Math.floor((center.x - model.x0) / model.cell);
  const gy = Math.floor((center.y - model.y0) / model.cell);
  if (gx < 0 || gy < 0 || gx >= model.gw || gy >= model.gh) return undefined;
  const d = model.dist[gy * model.gw + gx] ?? -1;
  if (d < 0) return undefined;
  // Cells to prototype units: how far from the shore the centre is.
  const units = ((d + 0.5) * model.cell) / u(1);
  return units > N.kayakFromShore ? 'kayak' : 'wade';
}
