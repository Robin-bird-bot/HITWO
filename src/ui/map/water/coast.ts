/**
 * The Oregon Coast's waves (55-medium-fixes-caps-and-the-shop.md, section 1),
 * built from the coast the player sees.
 *
 * - **The sea mask:** the painted sea's own outline (the ocean pond the land
 *   painter fills, `lakePoly`), rasterized on a grid of about 4 px. Rivers,
 *   creeks and ponds painted on the land are fresh water, not sea; tree crowns
 *   and stamps painted over the sea are land.
 * - **The field:** the distance from the shore over the water (and into the
 *   land, for the wet sand), exact (Felzenszwalb and Huttenlocher's transform).
 * - **The surf:** lines of that field from the foam out to the surf's reach,
 *   so each wave front bends with the coast, into coves and round headlands.
 * - **The wet sand:** the land within reach of the sea.
 * - **Wavelets:** small dashes on the open sea beyond the surf.
 *
 * Pure: a mask in, lines and points out. Nothing here draws; `paint.ts` does.
 */
import { BALANCE } from '../../../config/balance';
import { MAP_STYLE, u } from '../../../config/mapStyle';
import { lakePoly, riverWidthAt, WATER_LAYERS } from '../illustrated/land/shapes';
import type { Point } from '../mapLayout';

const C = BALANCE.ui.coastWaves;
const TAU = Math.PI * 2;

/** What a sea mask cell is. */
export const SEA_KIND = { land: 0, sea: 1, fresh: 2 } as const;

/** The painted land's sea, on a grid: cell (gx, gy)'s centre is at x0 + (gx + ½)·cell. */
export interface SeaMask {
  x0: number;
  y0: number;
  cell: number;
  w: number;
  h: number;
  /** `SEA_KIND` per cell. */
  kind: Uint8Array;
}

/** What the sea mask needs from the painted land (a `LandModel` and its stamps). */
export interface PaintedWater {
  x0: number;
  y0: number;
  width: number;
  height: number;
  ponds: readonly { cx: number; cy: number; rx: number; ry: number; ocean?: boolean }[];
  river: readonly Point[];
  creeks: readonly (readonly Point[])[];
  crowns: readonly { x: number; y: number; r: number }[];
  stamps?: readonly { x: number; y: number; w: number; h: number }[];
}

/** A line of the field, in world pixels, with its box (for skipping what's out of view). */
export interface CoastLine {
  pts: Float32Array;
  box: { x0: number; y0: number; x1: number; y1: number };
}

export interface Wavelet {
  x: number;
  y: number;
  /** Its own clock (0–1) and speed factor. */
  ph: number;
  s: number;
  /** Its length, in world pixels. */
  len: number;
}

export interface CoastBand {
  x0: number;
  y0: number;
  cell: number;
  w: number;
  h: number;
  /** Distance from the shore per cell centre, in world pixels: + on the sea, − off it. */
  field: Float32Array;
  /** The surf's lines, `step` apart: `levels[k]` is the field's line at `base + k·step`. */
  levels: CoastLine[][];
  base: number;
  step: number;
  /** The foam line at the water's edge (the first level, broken at river mouths). */
  foam: CoastLine[];
  /** Wet sand: land cells within reach of the sea, by index into the band's grid. */
  sand: Int32Array;
  /** And how far each is from the water, in world pixels. */
  sandDist: Float32Array;
  /** The wet sand's box in cells (inclusive start, exclusive end). */
  sandBox: { gx0: number; gy0: number; gx1: number; gy1: number };
  wavelets: Wavelet[];
  /** Open sea (beyond the surf), in world px². */
  openArea: number;
}

// ── The sea mask ─────────────────────────────────────────────────────────────

/** Fills a polygon's cells (by their centres) with `value`, row by row. */
function fillPoly(mask: SeaMask, poly: readonly Point[], value: number): void {
  const { x0, y0, cell, w, h, kind } = mask;
  const xs: number[] = [];
  for (let gy = 0; gy < h; gy++) {
    const y = y0 + (gy + 0.5) * cell;
    xs.length = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i]!;
      const b = poly[j]!;
      if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil((xs[k]! - x0) / cell - 0.5));
      const to = Math.min(w - 1, Math.floor((xs[k + 1]! - x0) / cell - 0.5));
      for (let gx = from; gx <= to; gx++) kind[gy * w + gx] = value;
    }
  }
}

/** Sets the cells whose centres are within `r` of segment a–b to `value`, where `when` allows. */
function fillCapsule(
  mask: SeaMask,
  a: Point,
  b: Point,
  r: number,
  value: number,
  when: (k: number) => boolean,
): void {
  const { x0, y0, cell, w, h, kind } = mask;
  const gx0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r - x0) / cell));
  const gx1 = Math.min(w - 1, Math.ceil((Math.max(a.x, b.x) + r - x0) / cell));
  const gy0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - r - y0) / cell));
  const gy1 = Math.min(h - 1, Math.ceil((Math.max(a.y, b.y) + r - y0) / cell));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const px = x0 + (gx + 0.5) * cell;
      const py = y0 + (gy + 0.5) * cell;
      const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
      const ex = a.x + t * dx - px;
      const ey = a.y + t * dy - py;
      const i = gy * w + gx;
      if (ex * ex + ey * ey <= r * r && when(kind[i]!)) kind[i] = value;
    }
  }
}

/**
 * The painted sea on a `cellPx` grid over the land: the ocean pond's outline
 * as the painter fills it, with the land's fresh water marked, and the trees
 * and stamps painted over the water taken out. Undefined without an ocean.
 */
export function seaMask(land: PaintedWater, cellPx: number = C.maskPx): SeaMask | undefined {
  const ocean = land.ponds.find((p) => p.ocean);
  if (!ocean) return undefined;
  const w = Math.max(1, Math.ceil(land.width / cellPx));
  const h = Math.max(1, Math.ceil(land.height / cellPx));
  const mask: SeaMask = {
    x0: land.x0,
    y0: land.y0,
    cell: cellPx,
    w,
    h,
    kind: new Uint8Array(w * h),
  };
  const any = () => true;
  // Fresh water: the river (wider downstream), the creeks and the ponds, as wide as their shallows.
  const L = WATER_LAYERS.shallows;
  const R = land.river;
  for (let i = 0; i + 1 < R.length; i++) {
    fillCapsule(mask, R[i]!, R[i + 1]!, (u(L.river) * riverWidthAt(i, R.length)) / 2, 2, any);
  }
  for (const k of land.creeks) {
    for (let i = 0; i + 1 < k.length; i++)
      fillCapsule(mask, k[i]!, k[i + 1]!, u(L.creek) / 2, 2, any);
  }
  for (const p of land.ponds) if (!p.ocean) fillPoly(mask, lakePoly(p), SEA_KIND.fresh);
  // The sea is painted over them.
  fillPoly(mask, lakePoly(ocean), SEA_KIND.sea);
  // Trees and stamps are painted over the water: land.
  const wet = (k: number) => k !== SEA_KIND.land;
  for (const c of land.crowns) {
    const at = { x: c.x, y: c.y };
    fillCapsule(mask, at, at, c.r * 1.05, SEA_KIND.land, wet);
  }
  for (const s of land.stamps ?? []) {
    const r = Math.max(s.w, s.h) / 2;
    const at = { x: s.x, y: s.y - s.h / 2 };
    fillCapsule(mask, at, at, r, SEA_KIND.land, wet);
  }
  return mask;
}

// ── The field ────────────────────────────────────────────────────────────────

const FAR = 1e20;

/** One row or column of the squared distance transform (f in, d out). */
function dt1(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let p = v[k]!;
    let s = (f[q]! + q * q - (f[p]! + p * p)) / (2 * q - 2 * p);
    while (s <= z[k]!) {
      k--;
      p = v[k]!;
      s = (f[q]! + q * q - (f[p]! + p * p)) / (2 * q - 2 * p);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1]! < q) k++;
    const p = v[k]!;
    d[q] = (q - p) * (q - p) + f[p]!;
  }
}

/**
 * The exact distance, in cells, from every cell to the nearest source cell
 * (`FAR` with none), by Felzenszwalb and Huttenlocher's transform.
 */
export function distanceField(source: (i: number) => boolean, w: number, h: number): Float64Array {
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const g = new Float64Array(w * h);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = source(y * w + x) ? 0 : FAR;
    dt1(f, h, d, v, z);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y]!;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x]!;
    dt1(f, w, d, v, z);
    for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]!);
  }
  return g;
}

/** The field at a world point (bilinear between cell centres); far below zero off the grid. */
export function fieldAt(
  band: Pick<CoastBand, 'x0' | 'y0' | 'cell' | 'w' | 'h' | 'field'>,
  x: number,
  y: number,
): number {
  const fx = (x - band.x0) / band.cell - 0.5;
  const fy = (y - band.y0) / band.cell - 0.5;
  if (fx < -0.5 || fy < -0.5 || fx > band.w - 0.5 || fy > band.h - 0.5) return -FAR;
  const gx = Math.max(0, Math.min(band.w - 2, Math.floor(fx)));
  const gy = Math.max(0, Math.min(band.h - 2, Math.floor(fy)));
  const tx = Math.max(0, Math.min(1, fx - gx));
  const ty = Math.max(0, Math.min(1, fy - gy));
  const F = band.field;
  const i = gy * band.w + gx;
  const r = band.w > 1 ? 1 : 0;
  const dn = band.h > 1 ? band.w : 0;
  const top = F[i]! * (1 - tx) + F[i + r]! * tx;
  const bot = F[i + dn]! * (1 - tx) + F[i + dn + r]! * tx;
  return top * (1 - ty) + bot * ty;
}

// ── Lines of the field (marching squares) ────────────────────────────────────

/** Rounds a line once (Chaikin), keeping its ends. */
function chaikin(p: number[]): number[] {
  if (p.length < 6) return p;
  const out = [p[0]!, p[1]!];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [x1, y1, x2, y2] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
    out.push(
      0.75 * x1 + 0.25 * x2,
      0.75 * y1 + 0.25 * y2,
      0.25 * x1 + 0.75 * x2,
      0.25 * y1 + 0.75 * y2,
    );
  }
  out.push(p[p.length - 2]!, p[p.length - 1]!);
  return out;
}

/**
 * The field's lines at each level: marching squares over the given squares
 * (by their top-left corner), crossings placed between corners, chained into
 * polylines and rounded once.
 */
function linesAt(
  band: Pick<CoastBand, 'x0' | 'y0' | 'cell' | 'w' | 'h' | 'field'>,
  squares: Int32Array,
  levels: readonly number[],
): CoastLine[][] {
  const { x0, y0, cell, w, field: F } = band;
  // Each edge joins at most two segments: its slots, reset after each level.
  const slotA = new Int32Array(2 * w * band.h).fill(-1);
  const slotB = new Int32Array(2 * w * band.h).fill(-1);
  const out: CoastLine[][] = [];
  const segE: number[] = [];
  const touched: number[] = [];
  for (const level of levels) {
    segE.length = 0;
    touched.length = 0;
    const H = (x: number, y: number) => 2 * (y * w + x);
    const V = (x: number, y: number) => 2 * (y * w + x) + 1;
    const add = (e1: number, e2: number) => {
      const s = segE.length / 2;
      segE.push(e1, e2);
      for (const e of [e1, e2]) {
        if (slotA[e] === -1) {
          slotA[e] = s;
          touched.push(e);
        } else slotB[e] = s;
      }
    };
    for (let k = 0; k < squares.length; k++) {
      const i = squares[k]!;
      const x = i % w;
      const y = (i / w) | 0;
      const a = F[i]! >= level;
      const b = F[i + 1]! >= level;
      const c = F[i + w + 1]! >= level;
      const d = F[i + w]! >= level;
      const kase = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
      if (kase === 0 || kase === 15) continue;
      const T = H(x, y);
      const R = V(x + 1, y);
      const B = H(x, y + 1);
      const L = V(x, y);
      switch (kase) {
        case 1:
        case 14:
          add(L, B);
          break;
        case 2:
        case 13:
          add(B, R);
          break;
        case 3:
        case 12:
          add(L, R);
          break;
        case 4:
        case 11:
          add(T, R);
          break;
        case 6:
        case 9:
          add(T, B);
          break;
        case 7:
        case 8:
          add(L, T);
          break;
        case 5:
          add(L, T);
          add(B, R);
          break;
        case 10:
          add(T, R);
          add(L, B);
          break;
      }
    }
    // Where the line crosses an edge, between its two corners.
    const point = (e: number, into: number[]) => {
      const vert = e & 1;
      const i = e >> 1;
      const gx = i % w;
      const gy = (i / w) | 0;
      const j = vert ? i + w : i + 1;
      const f0 = F[i]!;
      const f1 = F[j]!;
      const t = f1 === f0 ? 0.5 : Math.max(0, Math.min(1, (level - f0) / (f1 - f0)));
      into.push(x0 + (gx + 0.5 + (vert ? 0 : t)) * cell, y0 + (gy + 0.5 + (vert ? t : 0)) * cell);
    };
    const used = new Uint8Array(segE.length / 2);
    const lines: CoastLine[] = [];
    for (let s = 0; s < used.length; s++) {
      if (used[s]) continue;
      used[s] = 1;
      // Grow from the end, then from the start (kept apart and joined after).
      const fwd = [segE[2 * s]!, segE[2 * s + 1]!];
      const back: number[] = [];
      for (const fromEnd of [true, false]) {
        for (;;) {
          const tip = fromEnd ? fwd[fwd.length - 1]! : (back[back.length - 1] ?? fwd[0]!);
          const a = slotA[tip]!;
          const b = slotB[tip]!;
          const next = a >= 0 && !used[a] ? a : b >= 0 && !used[b] ? b : -1;
          if (next < 0) break;
          used[next] = 1;
          const e1 = segE[2 * next]!;
          const other = e1 === tip ? segE[2 * next + 1]! : e1;
          (fromEnd ? fwd : back).push(other);
        }
      }
      const chain = back.reverse().concat(fwd);
      if (chain.length < 4) continue;
      const raw: number[] = [];
      for (const e of chain) point(e, raw);
      lines.push(lineOf(chaikin(raw)));
    }
    for (const e of touched) {
      slotA[e] = -1;
      slotB[e] = -1;
    }
    out.push(lines);
  }
  return out;
}

function lineOf(p: readonly number[]): CoastLine {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < p.length; i += 2) {
    box.x0 = Math.min(box.x0, p[i]!);
    box.x1 = Math.max(box.x1, p[i]!);
    box.y0 = Math.min(box.y0, p[i + 1]!);
    box.y1 = Math.max(box.y1, p[i + 1]!);
  }
  return { pts: Float32Array.from(p), box };
}

/** Splits lines where they pass beside fresh water (a river's mouth has no foam). */
function breakAtFresh(mask: SeaMask, lines: readonly CoastLine[]): CoastLine[] {
  const { x0, y0, cell, w, h, kind } = mask;
  const fresh = (x: number, y: number) => {
    const gx = Math.floor((x - x0) / cell);
    const gy = Math.floor((y - y0) / cell);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = gx + dx;
        const cy = gy + dy;
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
        if (kind[cy * w + cx] === SEA_KIND.fresh) return true;
      }
    }
    return false;
  };
  const out: CoastLine[] = [];
  for (const line of lines) {
    let run: number[] = [];
    const flush = () => {
      if (run.length >= 6) out.push(lineOf(run));
      run = [];
    };
    const p = line.pts;
    for (let i = 0; i < p.length; i += 2) {
      if (fresh(p[i]!, p[i + 1]!)) flush();
      else run.push(p[i]!, p[i + 1]!);
    }
    flush();
  }
  return out;
}

// ── The band ─────────────────────────────────────────────────────────────────

/**
 * The coast's band from a sea mask: the field, the surf's lines, the foam,
 * the wet sand and the wavelets (placed with `rnd`, so a section always looks
 * the same).
 */
export function buildCoast(mask: SeaMask, rnd: () => number): CoastBand {
  const { w, h, cell, kind } = mask;
  const n = w * h;
  const isSea = (i: number) => kind[i] === SEA_KIND.sea;
  const toLand = distanceField((i) => !isSea(i), w, h);
  const toSea = distanceField(isSea, w, h);
  const field = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // Half a cell: the shore runs between a sea cell's centre and a land cell's.
    field[i] = isSea(i)
      ? (Math.min(toLand[i]!, 1e6) - 0.5) * cell
      : -(Math.min(toSea[i]!, 1e6) - 0.5) * cell;
  }
  const base = C.foam.atPx;
  const step = C.levelStepPx;
  const reach = C.reachPx;
  const levels: number[] = [];
  for (let d = base; d <= reach + 1e-6; d += step) levels.push(d);
  // Only the squares the surf's lines can cross.
  const squares: number[] = [];
  for (let y = 0; y + 1 < h; y++) {
    for (let x = 0; x + 1 < w; x++) {
      const i = y * w + x;
      const a = field[i]!;
      const b = field[i + 1]!;
      const c = field[i + w + 1]!;
      const d = field[i + w]!;
      if (Math.max(a, b, c, d) >= base && Math.min(a, b, c, d) <= reach + step) squares.push(i);
    }
  }
  const band0 = { x0: mask.x0, y0: mask.y0, cell, w, h, field };
  const lines = linesAt(band0, Int32Array.from(squares), levels);

  // Wet sand: land (not fresh water) within reach of the sea.
  const sand: number[] = [];
  const sandDist: number[] = [];
  const box = { gx0: w, gy0: h, gx1: 0, gy1: 0 };
  for (let i = 0; i < n; i++) {
    if (kind[i] !== SEA_KIND.land) continue;
    const dist = -field[i]!;
    if (dist > C.wet.reachPx) continue;
    sand.push(i);
    sandDist.push(Math.max(0, dist));
    const gx = i % w;
    const gy = (i / w) | 0;
    box.gx0 = Math.min(box.gx0, gx);
    box.gy0 = Math.min(box.gy0, gy);
    box.gx1 = Math.max(box.gx1, gx + 1);
    box.gy1 = Math.max(box.gy1, gy + 1);
  }

  // Wavelets on the open sea, beyond the surf.
  const open: number[] = [];
  for (let i = 0; i < n; i++) if (isSea(i) && field[i]! >= reach) open.push(i);
  const openArea = open.length * cell * cell;
  const count = open.length ? Math.round(openArea / C.waveletArea) : 0;
  const wavelets: Wavelet[] = [];
  const [lo, hi] = C.length;
  for (let k = 0; k < count; k++) {
    const i = open[Math.floor(rnd() * open.length)]!;
    wavelets.push({
      x: mask.x0 + ((i % w) + rnd()) * cell,
      y: mask.y0 + (((i / w) | 0) + rnd()) * cell,
      ph: rnd(),
      s: 0.75 + rnd() * 0.5,
      len: lo + rnd() * (hi - lo),
    });
  }

  return {
    ...band0,
    levels: lines,
    base,
    step,
    foam: breakAtFresh(mask, lines[0] ?? []),
    sand: Int32Array.from(sand),
    sandDist: Float32Array.from(sandDist),
    sandBox: box,
    wavelets,
    openArea,
  };
}

/**
 * A sea mask from a land grid's ocean cells, sampled at `cellPx` (where the
 * painted land's own mask isn't to hand).
 */
export function seaFromGrid(
  grid: { gw: number; gh: number; x0: number; y0: number; width: number; height: number },
  ocean: (i: number) => boolean,
  cellPx: number = C.maskPx,
): SeaMask {
  const w = Math.max(1, Math.ceil(grid.width / cellPx));
  const h = Math.max(1, Math.ceil(grid.height / cellPx));
  const g = grid.width / grid.gw;
  const kind = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = Math.min(grid.gw - 1, Math.floor(((x + 0.5) * cellPx) / g));
      const gy = Math.min(grid.gh - 1, Math.floor(((y + 0.5) * cellPx) / g));
      if (ocean(gy * grid.gw + gx)) kind[y * w + x] = SEA_KIND.sea;
    }
  }
  return { x0: grid.x0, y0: grid.y0, cell: cellPx, w, h, kind };
}

// ── One frame ────────────────────────────────────────────────────────────────

export interface CoastFrame {
  /** Seconds since the layer started. */
  t: number;
  /** Light: half the wavelets. */
  light: boolean;
  /** Wind weather: the wavelets drift faster. */
  wind: boolean;
  /** The view in world pixels. */
  view: { x0: number; y0: number; x1: number; y1: number };
}

/** A line to stroke: its polylines, width and color. */
export interface CoastStroke {
  lines: readonly CoastLine[];
  width: number;
  rgb: readonly [number, number, number];
  alpha: number;
}

/** A wavelet to stroke: a small arc from (x0, y0) to (x1, y1) over (cx, cy). */
export interface WaveletArc {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  alpha: number;
}

const frac = (v: number) => v - Math.floor(v);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** How far through the time between two landings we are (0 just as one lands). */
export function sinceLanding(t: number): number {
  return frac((t * C.fronts) / C.periodSec);
}

/** Each wave front now: how far from the shore, and its soft line's and crest's strength. */
export function surfFronts(t: number): { d: number; p: number; soft: number; crest: number }[] {
  const out = [];
  for (let f = 0; f < C.fronts; f++) {
    const p = frac(t / C.periodSec + f / C.fronts);
    const d = C.foam.atPx + (C.reachPx - C.foam.atPx) * (1 - p);
    const k = Math.min(clamp01(p / C.fadeIn), clamp01((1 - p) / C.fadeOut));
    out.push({
      d,
      p,
      soft: k * C.soft.alpha,
      crest: k * (C.crest.far + (C.crest.near - C.crest.far) * p),
    });
  }
  return out;
}

/** The wet sand now: how far in it reaches, and how dark it is. */
export function wetSand(t: number): { reach: number; alpha: number } {
  const q = sinceLanding(t);
  return { reach: C.wet.reachPx * (1 - 0.6 * q), alpha: C.wet.alpha * (1 - 0.7 * q) };
}

/** A wavelet now: where it is and how strong, or undefined where it isn't drawn. */
export function waveletNow(
  band: CoastBand,
  wv: Wavelet,
  t: number,
  wind: boolean,
): WaveletArc | undefined {
  const F = C.fade;
  const speed = C.drift.px * wv.s * (wind ? MAP_STYLE.water.ripples.wind : 1);
  const q = frac((t * speed) / C.drift.runPx + wv.ph);
  const x = wv.x + (q - 0.5) * C.drift.runPx;
  const y = wv.y + Math.sin((t * TAU) / C.bob.sec + wv.ph * TAU) * C.bob.px;
  const half = wv.len / 2;
  // Its middle and both ends on open sea, past the surf.
  const d = Math.min(fieldAt(band, x, y), fieldAt(band, x - half, y), fieldAt(band, x + half, y));
  const past = d - C.reachPx;
  if (past <= 0) return undefined;
  const alpha =
    Math.sin(Math.PI * q) *
    clamp01(past / F.inPx) *
    (F.near + (F.far - F.near) * clamp01(past / F.outPx));
  if (alpha < 0.02) return undefined;
  return { x0: x - half, y0: y, cx: x, cy: y - wv.len * 0.28, x1: x + half, y1: y, alpha };
}

const SOFT: [number, number, number] = [226, 244, 244];
const CREST: [number, number, number] = [250, 253, 252];
const FOAM: [number, number, number] = [255, 255, 255];

/**
 * What to stroke this frame (the wet sand aside): the fronts' soft lines and
 * crests, the foam, and the wavelets. A line narrows as it nears the shore, so
 * it never reaches past the water's edge.
 */
export function coastStrokes(
  band: CoastBand,
  frame: CoastFrame,
): { strokes: CoastStroke[]; wavelets: WaveletArc[] } {
  const strokes: CoastStroke[] = [];
  const levelOf = (d: number) =>
    band.levels[
      Math.max(0, Math.min(band.levels.length - 1, Math.round((d - band.base) / band.step)))
    ] ?? [];
  const room = (d: number) => 2 * (d - band.base) + C.foam.width;
  for (const f of surfFronts(frame.t)) {
    const lines = levelOf(f.d);
    if (!lines.length) continue;
    const soft = Math.min(C.soft.width, room(f.d));
    if (f.soft > 0.01 && soft > 0.4) strokes.push({ lines, width: soft, rgb: SOFT, alpha: f.soft });
    const crest = Math.min(C.crest.width, room(f.d));
    if (f.crest > 0.01 && crest > 0.4)
      strokes.push({ lines, width: crest, rgb: CREST, alpha: f.crest });
  }
  const q = sinceLanding(frame.t);
  const [a0, a1] = C.foam.alpha;
  strokes.push({
    lines: band.foam,
    width: C.foam.width,
    rgb: FOAM,
    alpha: a0 + (a1 - a0) * (1 - q) * (1 - q),
  });
  const every = frame.light ? Math.round(1 / C.light) : 1;
  const wavelets: WaveletArc[] = [];
  const v = frame.view;
  band.wavelets.forEach((wv, k) => {
    if (k % every) return;
    const pad = C.drift.runPx + wv.len;
    if (wv.x < v.x0 - pad || wv.x > v.x1 + pad || wv.y < v.y0 - pad || wv.y > v.y1 + pad) return;
    const arc = waveletNow(band, wv, frame.t, frame.wind);
    if (arc) wavelets.push(arc);
  });
  return { strokes, wavelets };
}
