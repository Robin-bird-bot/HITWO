/**
 * The Oregon Coast's waves (55-medium-fixes-caps-and-the-shop.md, sections 1
 * and 23): the band is built from the painted sea, its surf bends with the
 * coast, and nothing is drawn off the water.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { u } from '../../../config/mapStyle';
import { createGame } from '../../../engine';
import { fixtureHiker } from '../../../engine/test/fixtures';
import { mapGeometry } from '../illustrated/geometry';
import { buildFeatures } from '../illustrated/land/features';
import { landInput, namesFor } from '../illustrated/land/input';
import type { MaskGrid } from '../illustrated/land/mask';
import { buildLand } from '../illustrated/land/model';
import { lakePoly, WATER_LAYERS } from '../illustrated/land/shapes';
import type { Point } from '../mapLayout';
import {
  buildCoast,
  coastStrokes,
  distanceField,
  fieldAt,
  SEA_KIND,
  seaMask,
  surfFronts,
  waveletNow,
  wetSand,
  type CoastBand,
  type CoastFrame,
  type SeaMask,
} from './coast';
import { samples } from '../../../test/slow';
import { buildWater } from './model';
import { CoastPainter, paintWater, RevealSource } from './paint';

vi.setConfig({ testTimeout: 60_000 });

const C = BALANCE.ui.coastWaves;
const CELL = 4;

/** A seeded stand-in for the model's random numbers. */
function rndOf(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * A test coast, 220 × 160 cells of 4 px: sea to the west of a straight shore
 * at x = 130 cells, with a round cove (radius 22 cells, centred on the shore
 * at row 80) reaching east into the land, and a headland (radius 12 cells,
 * at row 30) poking west into the sea.
 */
const SHORE = 130;
const COVE = { row: 80, r: 22 };
const HEAD = { row: 30, r: 12 };
function shoreAt(row: number): number {
  let x = SHORE;
  const dc = Math.abs(row + 0.5 - COVE.row);
  if (dc < COVE.r) x += Math.sqrt(COVE.r ** 2 - dc ** 2);
  const dh = Math.abs(row + 0.5 - HEAD.row);
  if (dh < HEAD.r) x -= Math.sqrt(HEAD.r ** 2 - dh ** 2);
  return x;
}
function testCoast(): SeaMask {
  const w = 220;
  const h = 160;
  const kind = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sx = shoreAt(y);
    for (let x = 0; x < w; x++) if (x + 0.5 < sx) kind[y * w + x] = SEA_KIND.sea;
  }
  return { x0: 0, y0: 0, cell: CELL, w, h, kind };
}

const frameAt = (t: number, extra: Partial<CoastFrame> = {}): CoastFrame => ({
  t,
  light: false,
  wind: false,
  view: { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 },
  ...extra,
});

/** How far into the test coast's land a world point is (0 on its water), to a quarter pixel. */
function landDepth(x: number, y: number): number {
  const wet = (px: number, py: number) => px < shoreAt(py / CELL - 0.5) * CELL;
  for (let r = 0; r <= 8; r += 0.25) {
    for (let a = 0; a < 32; a++) {
      const ang = (a / 32) * Math.PI * 2;
      if (wet(x + Math.cos(ang) * r, y + Math.sin(ang) * r)) return r;
    }
  }
  return Infinity;
}

/** Is a world point on the mask's rectangle (or within `pad` of it)? */
const onMap = (m: SeaMask, x: number, y: number, pad = 0) =>
  x >= m.x0 - pad &&
  y >= m.y0 - pad &&
  x <= m.x0 + m.w * m.cell + pad &&
  y <= m.y0 + m.h * m.cell + pad;

/** The cell a world point is in, by its kind. */
const kindAt = (m: SeaMask, x: number, y: number) => {
  const gx = Math.floor((x - m.x0) / m.cell);
  const gy = Math.floor((y - m.y0) / m.cell);
  if (gx < 0 || gy < 0 || gx >= m.w || gy >= m.h) return -1;
  return m.kind[gy * m.w + gx];
};

/**
 * Every pixel a frame's strokes cover, sampled along each line and across its
 * width: where each sample falls (the band's field and the mask's cell).
 */
function footprint(band: CoastBand, t: number, extra: Partial<CoastFrame> = {}) {
  const out: { x: number; y: number; field: number }[] = [];
  const { strokes, wavelets } = coastStrokes(band, frameAt(t, extra));
  const across = (x: number, y: number, half: number) => {
    for (let a = 0; a < 8; a++) {
      const dx = Math.cos((a / 8) * Math.PI * 2) * half;
      const dy = Math.sin((a / 8) * Math.PI * 2) * half;
      out.push({ x: x + dx, y: y + dy, field: fieldAt(band, x + dx, y + dy) });
    }
    out.push({ x, y, field: fieldAt(band, x, y) });
  };
  for (const s of strokes) {
    for (const line of s.lines) {
      const p = line.pts;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const steps = Math.max(1, Math.ceil(Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!)));
        for (let k = 0; k <= steps; k++) {
          const x = p[i]! + ((p[i + 2]! - p[i]!) * k) / steps;
          const y = p[i + 1]! + ((p[i + 3]! - p[i + 1]!) * k) / steps;
          across(x, y, s.width / 2);
        }
      }
    }
  }
  for (const a of wavelets) {
    for (let k = 0; k <= 8; k++) {
      const q = k / 8;
      // The quadratic curve from (x0, y0) over (cx, cy) to (x1, y1).
      const x = (1 - q) ** 2 * a.x0 + 2 * (1 - q) * q * a.cx + q * q * a.x1;
      const y = (1 - q) ** 2 * a.y0 + 2 * (1 - q) * q * a.cy + q * q * a.y1;
      across(x, y, C.waveletWidth / 2);
    }
  }
  return { points: out, strokes, wavelets };
}

describe('the distance from the shore', () => {
  it('is exact: straight across, and on the diagonal', () => {
    const w = 9;
    const h = 9;
    const d = distanceField((i) => i === 4 * w + 4, w, h);
    expect(d[4 * w + 4]).toBe(0);
    expect(d[4 * w + 8]).toBe(4);
    expect(d[0]).toBeCloseTo(Math.hypot(4, 4), 6);
    expect(d[1 * w + 6]).toBeCloseTo(Math.hypot(2, 3), 6);
  });

  it('is + on the sea and − on the land, crossing zero at the shore', () => {
    const m = testCoast();
    const band = buildCoast(m, rndOf(1));
    const row = 140;
    const y = (row + 0.5) * CELL;
    const shoreX = SHORE * CELL;
    expect(fieldAt(band, shoreX - 40, y)).toBeCloseTo(40, 0);
    expect(fieldAt(band, shoreX + 20, y)).toBeCloseTo(-20, 0);
    expect(Math.abs(fieldAt(band, shoreX, y))).toBeLessThan(1);
  });
});

describe('the surf follows the coast (section 1)', () => {
  it('a front bends into the cove and round the headland', () => {
    const band = buildCoast(testCoast(), rndOf(1));
    const d = 40;
    const k = Math.round((d - band.base) / band.step);
    const level = band.base + k * band.step;
    const lines = band.levels[k]!;
    expect(lines.length).toBeGreaterThan(0);
    // Where the line crosses a row (its eastmost point within half a cell of it).
    const xAt = (row: number) => {
      const y = (row + 0.5) * CELL;
      let best = -Infinity;
      for (const l of lines) {
        for (let i = 0; i < l.pts.length; i += 2) {
          if (Math.abs(l.pts[i + 1]! - y) <= CELL / 2) best = Math.max(best, l.pts[i]!);
        }
      }
      return best;
    };
    const straight = SHORE * CELL - level;
    // The straight shore: the line runs `level` out from it.
    expect(Math.abs(xAt(140) - straight)).toBeLessThan(CELL);
    expect(Math.abs(xAt(55) - straight)).toBeLessThan(CELL);
    // Into the cove: as far out from the cove's back as from the straight shore.
    expect(xAt(COVE.row)).toBeGreaterThan(straight + (COVE.r * CELL) / 2);
    expect(Math.abs(xAt(COVE.row) - ((SHORE + COVE.r) * CELL - level))).toBeLessThan(CELL);
    // Round the headland: pushed out to sea.
    expect(xAt(HEAD.row)).toBeLessThan(straight - (HEAD.r * CELL) / 2);
    // Every point of it is `level` from the shore.
    for (const l of lines) {
      for (let i = 0; i < l.pts.length; i += 2) {
        expect(Math.abs(fieldAt(band, l.pts[i]!, l.pts[i + 1]!) - level)).toBeLessThan(1);
      }
    }
  });

  it('the fronts roll in: each from the reach to the shore, brightening, one landing every period / fronts', () => {
    expect(C.fronts).toBe(3);
    const at = (t: number) => surfFronts(t);
    expect(at(0)).toHaveLength(3);
    // One front, followed over a period, only comes closer until it lands.
    const dt = C.periodSec / 40;
    let last = at(dt)[0]!;
    for (let k = 2; k < 38; k++) {
      const now = at(k * dt)[0]!;
      expect(now.d).toBeLessThan(last.d);
      last = now;
    }
    // Brighter nearer the shore (away from the fades).
    const far = at(C.periodSec * 0.3)[0]!;
    const near = at(C.periodSec * 0.8)[0]!;
    expect(near.crest).toBeGreaterThan(far.crest);
    // The fronts are evenly spread.
    const ds = at(1).map((f) => f.d);
    const gaps = ds.map(
      (d, i) => (d - ds[(i + 1) % 3]! + 3 * (C.reachPx - C.foam.atPx)) % (C.reachPx - C.foam.atPx),
    );
    for (const g of gaps) expect(g).toBeCloseTo((C.reachPx - C.foam.atPx) / 3, 3);
  });

  it('the sand is wettest just as a wave lands, then dries', () => {
    const landing = wetSand(0);
    const later = wetSand((C.periodSec / C.fronts) * 0.8);
    expect(landing.alpha).toBeCloseTo(C.wet.alpha, 6);
    expect(landing.reach).toBeCloseTo(C.wet.reachPx, 6);
    expect(later.alpha).toBeLessThan(landing.alpha);
    expect(later.reach).toBeLessThan(landing.reach);
  });
});

describe('wave pixels only on water (section 1)', () => {
  it('the surf, the foam and the wavelets cover only the sea, all through a period', () => {
    const m = testCoast();
    const band = buildCoast(m, rndOf(5));
    let drawn = 0;
    let worst = 0;
    // Every 0.37 s through a period and a half with SLOW_TESTS; 6 of those times by default.
    const times: number[] = [];
    for (let t = 0; t < C.periodSec * 1.5; t += 0.37) times.push(t);
    for (const t of samples(times, 6)) {
      for (const extra of [{}, { wind: true }]) {
        const { points, wavelets } = footprint(band, t, extra);
        drawn += points.length;
        for (const p of points) {
          // At the map's edge a line's round end may reach past it, where the paint has faded out.
          if (!onMap(m, p.x, p.y)) {
            expect(onMap(m, p.x, p.y, C.soft.width / 2)).toBe(true);
            continue;
          }
          expect(p.field, `${p.x},${p.y} at ${t}`).toBeGreaterThan(0);
          // On the test coast's own water (the mask's cells are only its steps).
          worst = Math.max(worst, landDepth(p.x, p.y));
        }
        // Wavelets stay beyond the surf.
        for (const a of wavelets) expect(fieldAt(band, a.cx, a.y0)).toBeGreaterThan(C.reachPx);
      }
    }
    expect(drawn).toBeGreaterThan(1000);
    // Nothing past the test coast's own shore, beyond the mask's steps (a quarter of a cell).
    expect(worst).toBeLessThanOrEqual(CELL / 4);
  });

  it('the wet sand lies on the land beside the sea, never on the water', () => {
    const m = testCoast();
    const band = buildCoast(m, rndOf(5));
    expect(band.sand.length).toBeGreaterThan(0);
    for (let k = 0; k < band.sand.length; k++) {
      const i = band.sand[k]!;
      expect(m.kind[i]).toBe(SEA_KIND.land);
      expect(band.sandDist[k]).toBeLessThanOrEqual(C.wet.reachPx);
    }
  });

  it('no foam where a river meets the sea, and no wet sand on the river', () => {
    const m = testCoast();
    // A river running east from the shore at rows 120–123.
    for (let y = 120; y < 124; y++) {
      for (let x = 0; x < m.w; x++) {
        const i = y * m.w + x;
        if (m.kind[i] === SEA_KIND.land) m.kind[i] = SEA_KIND.fresh;
      }
    }
    const band = buildCoast(m, rndOf(5));
    for (const line of band.foam) {
      for (let i = 0; i < line.pts.length; i += 2) {
        const row = line.pts[i + 1]! / CELL;
        expect(row < 120 || row >= 124).toBe(true);
      }
    }
    for (let k = 0; k < band.sand.length; k++) expect(m.kind[band.sand[k]!]).toBe(SEA_KIND.land);
  });

  it('wavelets: about 1 per 7000 px² of open sea, half on Light, drifting faster in the wind', () => {
    expect(C.waveletArea).toBe(7000);
    const band = buildCoast(testCoast(), rndOf(9));
    expect(band.wavelets.length).toBe(Math.round(band.openArea / C.waveletArea));
    expect(band.wavelets.length).toBeGreaterThan(20);
    for (const wv of band.wavelets) {
      expect(wv.len).toBeGreaterThanOrEqual(C.length[0]);
      expect(wv.len).toBeLessThanOrEqual(C.length[1]);
    }
    const full = coastStrokes(band, frameAt(2.1)).wavelets.length;
    const light = coastStrokes(band, frameAt(2.1, { light: true })).wavelets.length;
    expect(light).toBeLessThan(full);
    expect(light).toBeGreaterThan(0);
    // The same wavelet a moment later has moved further east in the wind.
    const wv = band.wavelets.find((v) => {
      const a = waveletNow(band, v, 1, false);
      const b = waveletNow(band, v, 1.2, true);
      return a && b && waveletNow(band, v, 1.2, false);
    })!;
    const calm = waveletNow(band, wv, 1.2, false)!.cx - waveletNow(band, wv, 1, false)!.cx;
    const windy = waveletNow(band, wv, 1.2, true)!.cx - waveletNow(band, wv, 1, true)!.cx;
    expect(calm).toBeGreaterThan(0);
    expect(windy).toBeGreaterThan(calm);
  });

  it('wavelets fade further out', () => {
    const band = buildCoast(testCoast(), rndOf(9));
    // Two wavelets at the same moment of their drift, near the surf and far out.
    const near = { x: SHORE * CELL - C.reachPx - 60, y: 600, ph: 0.25, s: 1, len: 14 };
    const far = { ...near, x: 60 };
    const a = waveletNow(band, near, 0, false)!;
    const b = waveletNow(band, far, 0, false)!;
    expect(a.alpha).toBeGreaterThan(b.alpha);
  });
});

describe('a real Oregon Coast map', () => {
  /** A section's land and its features, on a coarse grid (quick for tests). */
  function coast(seed: number) {
    const s = createGame({
      seed,
      biome: 'oregonCoast',
      hikers: ['ash', 'birch'].map((id) => fixtureHiker(id)),
    });
    const geo = mapGeometry(s.section, { style: 'illustrated', runSeed: seed, sectionIndex: 0 });
    const input = landInput(s.section, geo, { runSeed: seed, sectionIndex: 0, cellUnits: 4 });
    const land = buildLand(input);
    return { land, features: buildFeatures(land, namesFor('oregonCoast')) };
  }
  const inside = (poly: readonly Point[], x: number, y: number) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i]!;
      const b = poly[j]!;
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  };

  /** How far a point is from an outline's nearest edge. */
  const edgeDist = (poly: readonly Point[], x: number, y: number) => {
    let best = Infinity;
    for (let i = 0; i + 1 < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[i + 1]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(a.x + t * dx - x, a.y + t * dy - y));
    }
    return best;
  };
  /** The shallows reach this far past a pond's outline (its stroke, `shallows` − 12 wide). */
  const SHALLOWS = u(WATER_LAYERS.shallows.river - 12) / 2;

  it('the sea mask is the outline the painter fills, and the waves stay inside it', () => {
    const { land, features } = coast(7);
    const ocean = land.ponds.find((p) => p.ocean);
    expect(ocean).toBeDefined();
    const poly = lakePoly(ocean!);
    const m = seaMask({ ...land, stamps: features.stamps })!;
    expect(m.cell).toBe(C.maskPx);
    let sea = 0;
    for (let gy = 0; gy < m.h; gy++) {
      for (let gx = 0; gx < m.w; gx++) {
        const x = m.x0 + (gx + 0.5) * m.cell;
        const y = m.y0 + (gy + 0.5) * m.cell;
        const k = m.kind[gy * m.w + gx];
        if (k === SEA_KIND.sea) {
          sea++;
          expect(inside(poly, x, y)).toBe(true);
        }
      }
    }
    expect(sea).toBeGreaterThan(1000);
    // Buildable from the land grid too, but the band comes from the painted sea.
    const water = buildWater(
      {
        gw: land.gw,
        gh: land.gh,
        type: land.type,
        lake: land.lake,
        x0: land.x0,
        y0: land.y0,
        width: land.width,
        height: land.height,
      },
      { seed: 7, ocean: true, sea: m },
    );
    const band = water.ocean!;
    expect(band.cell).toBe(m.cell);
    // Five moments with SLOW_TESTS; the first and the last by default.
    for (const t of samples([0, 1.3, 2.9, 4.4, 6.1], 2)) {
      const { points } = footprint(band, t);
      expect(points.length).toBeGreaterThan(100);
      for (const p of points) {
        if (!onMap(m, p.x, p.y)) continue;
        // The painted water: the outline, and its shallows stroked round it.
        const wet = inside(poly, p.x, p.y) || edgeDist(poly, p.x, p.y) <= SHALLOWS;
        expect(wet, `${p.x},${p.y}: ${edgeDist(poly, p.x, p.y)} past the edge`).toBe(true);
      }
    }
  });

  it('a land without an ocean has no sea mask', () => {
    expect(
      seaMask({
        x0: 0,
        y0: 0,
        width: 100,
        height: 100,
        ponds: [{ cx: 50, cy: 50, rx: 20, ry: 20 }],
        river: [],
        creeks: [],
        crowns: [],
      }),
    ).toBeUndefined();
  });

  it('a tree painted over the sea is land in the mask', () => {
    const m = seaMask({
      x0: 0,
      y0: 0,
      width: 400,
      height: 400,
      ponds: [{ cx: 0, cy: 200, rx: 300, ry: 400, ocean: true }],
      river: [],
      creeks: [],
      crowns: [{ x: 100, y: 200, r: 10 }],
    })!;
    expect(kindAt(m, 100, 200)).toBe(SEA_KIND.land);
    expect(kindAt(m, 140, 200)).toBe(SEA_KIND.sea);
  });
});

describe('only where the map is painted', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('the coast is cut to the land’s reveal mask, before the lakes are drawn', () => {
    // Small stand-ins for the offscreen canvases and the layer's context.
    class FakeOffscreen {
      width: number;
      height: number;
      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
      }
      getContext() {
        return {
          createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: () => {},
        };
      }
    }
    vi.stubGlobal('OffscreenCanvas', FakeOffscreen);
    const ops: string[] = [];
    const ctx = new Proxy({ globalCompositeOperation: 'source-over' } as Record<string, unknown>, {
      get(target, key) {
        if (key in target) return target[key as string];
        return (...args: unknown[]) => {
          if (key === 'drawImage')
            ops.push(
              `drawImage ${String(target.globalCompositeOperation)} ${args.slice(1).join(',')}`,
            );
          if (key === 'stroke') ops.push('stroke');
          if (key === 'save') ops.push('save');
          if (key === 'restore') {
            ops.push('restore');
            target.globalCompositeOperation = 'source-over';
          }
        };
      },
      set(target, key, value) {
        target[key as string] = value;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;
    const band = buildCoast(testCoast(), rndOf(3));
    const grid: MaskGrid = {
      x0: 0,
      y0: 0,
      cell: 5,
      w: 10,
      h: 10,
      noise: new Float32Array(100),
      alpha: new Uint8Array(100).fill(255),
    };
    const model = { ...buildWater(lakeGrid(), { seed: 2 }), ocean: band };
    const reveal = new RevealSource();
    reveal.set(grid);
    paintWater(ctx, model, frameAt(1), new CoastPainter(), reveal);
    const cut = ops.findIndex((o) => o === 'drawImage destination-in 0,0,50,50');
    expect(cut).toBeGreaterThan(0);
    // The surf was drawn before the cut, the lake's lapping after it.
    expect(ops.slice(0, cut)).toContain('stroke');
    expect(ops.slice(cut + 1)).toContain('stroke');
  });
});

/** A small lake, for a water model with something drawn after the coast. */
function lakeGrid() {
  const gw = 40;
  const gh = 30;
  const type = new Uint8Array(gw * gh).fill(0);
  for (let y = 8; y < 22; y++) for (let x = 10; x < 30; x++) type[y * gw + x] = 5;
  return { gw, gh, type, x0: 0, y0: 0, width: gw * 4.5, height: gh * 4.5 };
}
