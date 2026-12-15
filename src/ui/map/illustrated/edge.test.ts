/**
 * The map edge and corners (Phase 10.6 part A and the map-corners update):
 * the camera stops with the whole sheet on screen and keeps the paper on
 * screen as it pans (68-hike-lag-and-crashes.md, section 4), the sheet isn't rotated,
 * and the corner pieces sit in the land's corners clear of tiles, paths and
 * place names.
 */
import { describe, expect, it } from 'vitest';
import { MAP_STYLE, u } from '../../../config/mapStyle';
import { STARTING_PARTY } from '../../../content/characters';
import { createGame } from '../../../engine';
import {
  MAP_VIEW,
  ZOOM,
  clampCamera,
  mapBounds,
  maxZoomOf,
  sheetBounds,
  viewCenter,
  viewOf,
  worldToStage,
  zoomAt,
} from '../mapLayout';
import { hikeBounds } from '../hikeBounds';
import { mapGeometry } from './geometry';
import { cornerBoxes } from './land/corners';
import { buildFeatures } from './land/features';
import { landInput, OREGON_NAMES } from './land/input';
import { buildLand, landRect } from './land/model';
import { landDebugOf } from './mapDebug';

const M = u(MAP_STYLE.sheet.margin);
const sheetOf = (seed: number) => {
  const game = createGame({ seed, hikers: STARTING_PARTY });
  const geo = mapGeometry(game.section, { style: 'illustrated', runSeed: seed, sectionIndex: 0 });
  const input = landInput(game.section, geo, { runSeed: seed, sectionIndex: 0, cellUnits: 4 });
  const land = landRect(input.tiles, input.hexR);
  return {
    game,
    geo,
    input,
    land,
    sheet: {
      x0: land.x0 - M,
      y0: land.y0 - M,
      width: land.width + 2 * M,
      height: land.height + 2 * M,
    },
  };
};

describe('the camera on the paper sheet', () => {
  const { sheet, game } = sheetOf(3);
  const b = sheetBounds(sheet, MAP_STYLE.camera.fitMargin, MAP_STYLE.camera.edgePx);

  it('zooming out stops with the whole sheet on screen, a little table around it', () => {
    const out = clampCamera({ x: 0, y: 0, zoom: 0.01 }, b);
    expect(out.zoom).toBe(b.minZoom);
    const m = MAP_STYLE.camera.fitMargin;
    expect(sheet.width * out.zoom).toBeLessThanOrEqual(MAP_VIEW.w * (1 - 2 * m) + 1e-6);
    expect(sheet.height * out.zoom).toBeLessThanOrEqual(MAP_VIEW.h * (1 - 2 * m) + 1e-6);
    // ...and one side fills it, so it's as big as it can be.
    const fills =
      Math.abs(sheet.width * out.zoom - MAP_VIEW.w * (1 - 2 * m)) < 1e-6 ||
      Math.abs(sheet.height * out.zoom - MAP_VIEW.h * (1 - 2 * m)) < 1e-6;
    expect(fills).toBe(true);
    expect(clampCamera({ x: 0, y: 0, zoom: 99 }, b).zoom).toBe(ZOOM.max);
    // Wherever the camera was, all of the sheet is in view once it fits.
    for (const at of [-1e6, 1e6]) {
      const c = clampCamera({ x: at, y: at, zoom: 0.01 }, b);
      const halfW = MAP_VIEW.w / 2 / c.zoom;
      const halfH = MAP_VIEW.h / 2 / c.zoom;
      expect(sheet.x0).toBeGreaterThanOrEqual(c.x - halfW - 1e-6);
      expect(sheet.x0 + sheet.width).toBeLessThanOrEqual(c.x + halfW + 1e-6);
      expect(sheet.y0).toBeGreaterThanOrEqual(c.y - halfH - 1e-6);
      expect(sheet.y0 + sheet.height).toBeLessThanOrEqual(c.y + halfH + 1e-6);
    }
  });

  // 68-hike-lag-and-crashes.md, section 4: the paper stays on screen.
  const edge = MAP_STYLE.camera.edgePx;
  /** The sheet's four edges, in stage pixels from the view's matching edge (+ inside). */
  const inset = (cam: { x: number; y: number; zoom: number }, bb = b) => {
    const view = viewOf(bb);
    const tl = worldToStage(cam, { x: bb.minX, y: bb.minY }, bb);
    const br = worldToStage(cam, { x: bb.maxX, y: bb.maxY }, bb);
    return {
      left: tl.x - view.x,
      top: tl.y - view.y,
      right: view.x + view.w - br.x,
      bottom: view.y + view.h - br.y,
    };
  };

  it(`panning stops with the sheet’s edge ${edge} stage pixels inside the view, on every side`, () => {
    // Zooms where the sheet is bigger than the view less its two edges, both ways.
    const zooms = [1, 1.25, ZOOM.max].filter(
      (z) => sheet.width * z > MAP_VIEW.w - 2 * edge && sheet.height * z > MAP_VIEW.h - 2 * edge,
    );
    expect(zooms.length).toBeGreaterThanOrEqual(2);
    for (const zoom of zooms) {
      const topLeft = inset(clampCamera({ x: -1e6, y: -1e6, zoom }, b));
      expect(topLeft.left, `left at ${zoom}`).toBeCloseTo(edge, 6);
      expect(topLeft.top, `top at ${zoom}`).toBeCloseTo(edge, 6);
      const bottomRight = inset(clampCamera({ x: 1e6, y: 1e6, zoom }, b));
      expect(bottomRight.right, `right at ${zoom}`).toBeCloseTo(edge, 6);
      expect(bottomRight.bottom, `bottom at ${zoom}`).toBeCloseTo(edge, 6);
      // Anywhere between, the paper covers the view up to that edge.
      const mid = inset(clampCamera({ x: sheet.x0 + sheet.width / 3, y: sheet.y0, zoom }, b));
      for (const side of [mid.left, mid.top, mid.right, mid.bottom]) {
        expect(side).toBeLessThanOrEqual(edge + 1e-6);
      }
    }
  });

  it('a sheet smaller than the view less its edges sits in the middle that way', () => {
    // At the furthest zoom out the sheet fits: it can't be pushed off the middle.
    const minZ = b.minZoom ?? ZOOM.min;
    for (const at of [-1e6, 0, 1e6]) {
      const c = clampCamera({ x: at, y: at, zoom: minZ }, b);
      const i = inset(c);
      if (sheet.width * minZ < MAP_VIEW.w - 2 * edge) expect(i.left).toBeCloseTo(i.right, 6);
      if (sheet.height * minZ < MAP_VIEW.h - 2 * edge) expect(i.top).toBeCloseTo(i.bottom, 6);
    }
    // A small sheet: centred both ways, wherever the camera was.
    const small = sheetBounds(
      { x0: 100, y0: 50, width: 400, height: 300 },
      MAP_STYLE.camera.fitMargin,
      edge,
    );
    for (const at of [-1e6, 0, 1e6]) {
      expect(clampCamera({ x: at, y: -at, zoom: 1 }, small)).toEqual({ x: 300, y: 200, zoom: 1 });
    }
    // Wide but short: it slides sideways (to its edges) and stays in the middle up and down.
    const wide = sheetBounds(
      { x0: 0, y0: 0, width: 3000, height: 300 },
      MAP_STYLE.camera.fitMargin,
      edge,
    );
    const w = clampCamera({ x: -1e6, y: 1e6, zoom: 1 }, wide);
    expect(inset(w, wide).left).toBeCloseTo(edge, 6);
    expect(w.y).toBeCloseTo(150, 6);
  });

  it('the classic map keeps its rule: the tiles’ box reaches the view’s edge', () => {
    const classic = mapBounds(game.section);
    expect(classic.edgePx).toBeUndefined();
    const c = clampCamera({ x: -1e6, y: -1e6, zoom: 1 }, classic);
    const i = inset(c, classic);
    if (classic.maxX - classic.minX > MAP_VIEW.w) expect(i.left).toBeCloseTo(0, 6);
    if (classic.maxY - classic.minY > MAP_VIEW.h) expect(i.top).toBeCloseTo(0, 6);
  });

  it('Phone mode zooms in to 3; a computer stops at 1.5', () => {
    expect(MAP_STYLE.camera.phoneMaxZoom).toBe(3);
    expect(ZOOM.max).toBe(1.5);
    const phone = hikeBounds(game.section, sheet, true);
    const computer = hikeBounds(game.section, sheet, false);
    expect(maxZoomOf(phone)).toBe(3);
    expect(maxZoomOf(computer)).toBe(1.5);
    expect(clampCamera({ x: 0, y: 0, zoom: 99 }, phone).zoom).toBe(3);
    expect(clampCamera({ x: 0, y: 0, zoom: 99 }, computer).zoom).toBe(1.5);
    // The same on the classic map; and the computer's bounds are the ones it had.
    expect(maxZoomOf(hikeBounds(game.section, undefined, true))).toBe(3);
    expect(hikeBounds(game.section, undefined, false)).toEqual(mapBounds(game.section));
    expect(computer).toEqual(b);
    // Zooming in by the buttons' step still stops at the furthest zoom.
    let cam = clampCamera({ x: 0, y: 0, zoom: 1 }, phone);
    for (let i = 0; i < 10; i++) cam = zoomAt(cam, ZOOM.step, viewCenter(phone), phone);
    expect(cam.zoom).toBe(3);
  });
});

describe('the sheet', () => {
  it('lies straight around the land, so tiles stay where the geometry puts them', () => {
    const { sheet, land, geo } = sheetOf(5);
    expect(sheet.x0).toBeLessThan(land.x0);
    expect(sheet.x0 + sheet.width).toBeGreaterThan(land.x0 + land.width);
    for (const c of Object.values(geo.centers)) {
      expect(c.x).toBeGreaterThan(land.x0);
      expect(c.x).toBeLessThan(land.x0 + land.width);
      expect(c.y).toBeGreaterThan(land.y0);
      expect(c.y).toBeLessThan(land.y0 + land.height);
    }
    // The model's land is the same box (the sheet is drawn around the real land).
    const { input } = sheetOf(5);
    const model = buildLand(input);
    expect({ x0: model.x0, y0: model.y0, width: model.width, height: model.height }).toEqual(land);
  });
});

describe('the corner pieces', () => {
  for (const seed of [3, 11, 42]) {
    it(`sit in the land’s corners, clear of tiles, paths and place names (seed ${seed})`, () => {
      const { land, input } = sheetOf(seed);
      const { section, compass } = cornerBoxes(land);
      const inside = (b: typeof section) =>
        b.x0 >= land.x0 &&
        b.y0 >= land.y0 &&
        b.x1 <= land.x0 + land.width &&
        b.y1 <= land.y0 + land.height;
      expect(inside(section)).toBe(true);
      expect(inside(compass)).toBe(true);
      // Bottom left and top right.
      expect(section.x0 - land.x0).toBeCloseTo(u(MAP_STYLE.corners.inset), 6);
      expect(land.y0 + land.height - section.y1).toBeCloseTo(u(MAP_STYLE.corners.inset), 6);
      expect(land.x0 + land.width - compass.x1).toBeCloseTo(u(MAP_STYLE.corners.inset), 6);
      expect(compass.y0 - land.y0).toBeCloseTo(u(MAP_STYLE.corners.inset), 6);
      const hit = (b: typeof section, x: number, y: number, r: number) =>
        x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1;
      for (const t of input.tiles) {
        expect(hit(section, t.x, t.y, input.hexR)).toBe(false);
        expect(hit(compass, t.x, t.y, input.hexR)).toBe(false);
      }
      for (const path of input.paths) {
        for (const { x, y } of path.pts) {
          expect(hit(section, x, y, 0)).toBe(false);
          expect(hit(compass, x, y, 0)).toBe(false);
        }
      }
      const { places } = buildFeatures(buildLand(input), OREGON_NAMES);
      for (const p of places) {
        for (const c of [section, compass]) {
          const overlap = p.box.x1 > c.x0 && p.box.x0 < c.x1 && p.box.y1 > c.y0 && p.box.y0 < c.y1;
          expect(overlap, p.name).toBe(false);
        }
      }
    });
  }
});

describe('Show whole map', () => {
  it('paints the whole land; the debug panel’s paint tools win while they’re on', () => {
    expect(landDebugOf({}, true).reveal).toBe('whole');
    expect(landDebugOf({}, false).reveal).toBeUndefined();
    expect(landDebugOf({ reveal: 'none' }, true).reveal).toBe('none');
  });

  it('only changes the land: the tiles’ own reveal state is untouched', () => {
    const { game } = sheetOf(7);
    const before = JSON.stringify(game.section.tiles);
    landDebugOf({}, true);
    expect(JSON.stringify(game.section.tiles)).toBe(before);
  });
});
