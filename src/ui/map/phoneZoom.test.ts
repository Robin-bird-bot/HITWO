/**
 * The camera on the hike's phone layout (70-phone-hike.md, sections 8 and
 * 10): it frames the free area, zooms from 0.3 to 1.4 and starts at 0.64. The
 * old layout and a computer keep spec 68's. And the map tools' home and the
 * canvases' cover on a phone stage, with a computer's unchanged.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { MAP_STYLE } from '../../config/mapStyle';
import { STARTING_PARTY } from '../../content/characters';
import { createGame } from '../../engine';
import { ringFit } from '../game/wheel';
import { freeArea } from '../phoneHike/layout';
import { STAGE_BOX } from '../stage/fitStage';
import { coverSize, stageCover } from './cameraStore';
import { hikeBounds, hikeFrame } from './hikeBounds';
import {
  clampCamera,
  focusOn,
  lastRowOf,
  mapBounds,
  maxZoomOf,
  minZoomOf,
  sheetBounds,
  startZoomOf,
  tileCenter,
  viewCenter,
  viewOf,
  worldToStage,
  ZOOM,
} from './mapLayout';
import { placeTools } from './mapTools';

const game = createGame({ seed: 7, hikers: STARTING_PARTY });
const sheet = { x0: -400, y0: -300, width: 3200, height: 2400 };
const Z = BALANCE.phone.hike.zoom;

describe('the free area (section 8)', () => {
  it('is the stage less the party strip, the top row and the bottom row', () => {
    expect(BALANCE.phone.hike.free).toEqual({ left: 122, rightGap: 68, top: 64, bottom: 376 });
    expect(freeArea(868)).toEqual({ x: 122, y: 64, w: 868 - 68 - 122, h: 312 });
    expect(freeArea(760).w).toBe(570);
    expect(freeArea(1000).w).toBe(810);
  });
});

describe('the phone layout’s camera (section 10)', () => {
  it('zooms from 0.3 to 1.4 and starts at 0.64, framing the free area', () => {
    expect(Z).toEqual({ min: 0.3, start: 0.64, max: 1.4 });
    for (const s of [sheet, undefined]) {
      const b = hikeBounds(game.section, s, true, { stageWidth: 868 });
      expect(minZoomOf(b)).toBe(0.3);
      expect(maxZoomOf(b)).toBe(1.4);
      expect(startZoomOf(b)).toBe(0.64);
      expect(viewOf(b)).toEqual(freeArea(868));
      // The camera's point shows in the middle of the free area.
      expect(viewCenter(b)).toEqual({ x: 122 + (868 - 190) / 2, y: 64 + 156 });
      expect(clampCamera({ x: 0, y: 0, zoom: 99 }, b).zoom).toBe(1.4);
      expect(clampCamera({ x: 0, y: 0, zoom: 0.01 }, b).zoom).toBe(0.3);
      expect(focusOn({ x: 0, y: 0 }, startZoomOf(b), b).zoom).toBe(0.64);
    }
  });

  it('follows the stage’s width', () => {
    const b = hikeBounds(game.section, sheet, true, { stageWidth: 977 });
    expect(viewOf(b)).toEqual(freeArea(977));
    expect(hikeFrame(true, { stageWidth: 760 }).view).toEqual(freeArea(760));
  });
});

describe('the old layout and a computer keep spec 68’s', () => {
  it('Phone mode on OLD: zooms in to 3 on the 1600 × 1000 view, starting at 1', () => {
    const b = hikeBounds(game.section, sheet, true);
    expect(maxZoomOf(b)).toBe(MAP_STYLE.camera.phoneMaxZoom);
    expect(b.view).toBeUndefined();
    expect(startZoomOf(b)).toBe(ZOOM.default);
    expect(b).toEqual(
      sheetBounds(sheet, MAP_STYLE.camera.fitMargin, MAP_STYLE.camera.edgePx, {
        maxZoom: MAP_STYLE.camera.phoneMaxZoom,
      }),
    );
    expect(hikeFrame(true)).toEqual({ maxZoom: MAP_STYLE.camera.phoneMaxZoom });
  });

  it('a computer: the bounds it had, starting at 1', () => {
    expect(hikeFrame(false)).toEqual({});
    const b = hikeBounds(game.section, sheet, false);
    expect(b).toEqual(sheetBounds(sheet, MAP_STYLE.camera.fitMargin, MAP_STYLE.camera.edgePx));
    expect('startZoom' in b).toBe(false);
    expect(startZoomOf(b)).toBe(1);
    // The classic map: its tiles, with room under the trailhead for the action wheel.
    const classic = hikeBounds(game.section, undefined, false);
    expect({ ...classic, maxY: 0 }).toEqual({ ...mapBounds(game.section), maxY: 0 });
    const start = tileCenter(
      game.section.tiles[game.section.trailheadId]!,
      lastRowOf(game.section),
    );
    const at = worldToStage(focusOn(start, 1, classic), start, classic);
    expect(ringFit(at, viewOf(classic))).toEqual({ dx: 0, dy: 0 });
    // Clear of the next-step button too (it starts 832 down the stage).
    const { radius, sizes, fit } = BALANCE.ui.overhaul.wheel;
    expect(at.y + radius + sizes.normal / 2 + fit.label).toBeLessThan(832);
    expect(maxZoomOf(b)).toBe(ZOOM.max);
  });
});

describe('what covers the map on the phone stage', () => {
  it('the canvases: 1600 × 1000 on a computer, the map box’s size on a phone', () => {
    expect(coverSize()).toEqual({ width: 1600, height: 1000 });
    expect(coverSize(STAGE_BOX)).toEqual({ width: 1600, height: 1000 });
    expect(coverSize({ left: -70, top: 0, right: 938, bottom: 465 })).toEqual({
      width: 1008,
      height: 465,
    });
    // The same cover as before on a computer.
    const cam = { x: 100, y: 50, zoom: 0.8 };
    expect(stageCover(cam)).toEqual(stageCover(cam, undefined, STAGE_BOX));
  });

  it('the map tools’ home: where it was on a computer, kept on a phone stage', () => {
    const size = { w: 520, h: 52 };
    const T = BALANCE.ui.mapTools;
    expect(placeTools(null, size)).toEqual({
      left: T.home.centreX - size.w / 2,
      top: 1000 - T.home.bottomPx - size.h,
    });
    const area = { x: 0, y: 0, w: 868, h: 440 };
    const home = placeTools(null, size, area);
    expect(home.left).toBeGreaterThanOrEqual(T.insetPx);
    expect(home.left + size.w).toBeLessThanOrEqual(868 - T.insetPx);
    expect(home.top).toBe(440 - T.home.bottomPx - size.h);
  });
});
