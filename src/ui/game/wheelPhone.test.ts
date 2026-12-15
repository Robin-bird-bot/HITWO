/**
 * The action wheel on the phone stage (70-phone-hike.md, sections 8 and 14):
 * each label's side for 7 and 8 actions, the glide's camera target for a
 * hiker anywhere (clamped at the map's edges), and the labels going back
 * under their buttons where they'd leave the free area (a 783-wide stage).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { clampCamera, viewOf, worldToStage, type Bounds } from '../map/mapLayout';
import { freeArea } from '../phoneHike/layout';
import {
  labelBox,
  labelRoom,
  labelSide,
  phoneLabelSides,
  ringPlace,
  wheelGlideTarget,
  type WheelAction,
} from './wheel';

const P = BALANCE.phone.hike.wheel;
type Act = Pick<WheelAction, 'label' | 'size'>;

/** The day ring (42-phase-12e.md, section 9) with Sit by the fire: 7 actions, clockwise from the top. */
const DAY: Act[] = [
  { label: 'Move', size: 'big' },
  { label: 'Scavenge', size: 'big' },
  { label: 'Craft', size: 'normal' },
  { label: 'Tend', size: 'normal' },
  { label: 'Abilities', size: 'normal' },
  { label: 'Sit by the fire', size: 'normal' },
  { label: 'Move all', size: 'normal' },
];

/** The night ring: 8 actions, half a step round from the top. */
const NIGHT: Act[] = [
  { label: 'Sleep', size: 'big' },
  { label: 'Keep watch', size: 'big' },
  { label: 'Sit by the fire', size: 'normal' },
  { label: 'Scavenge', size: 'small' },
  { label: 'Craft', size: 'small' },
  { label: 'Tend', size: 'small' },
  { label: 'Move', size: 'small' },
  { label: 'Move all', size: 'small' },
];

/** The free area's glide spot on a stage `w` wide: its middle across, [172] below its top. */
const spot = (w: number) => {
  const f = freeArea(w);
  return { x: f.x + f.w / 2, y: f.y + P.targetTop };
};

/** The phone layout's camera bounds (hikeBounds' frame) for a map this big, in world px. */
const bounds = (w: number, maxX = 3000, maxY = 2000): Bounds => ({
  minX: 0,
  minY: 0,
  maxX,
  maxY,
  view: freeArea(w),
  minZoom: BALANCE.phone.hike.zoom.min,
  maxZoom: BALANCE.phone.hike.zoom.max,
  startZoom: BALANCE.phone.hike.zoom.start,
  edgePx: 80,
});

describe('the wheel’s sizes on the phone stage (section 8)', () => {
  it('radius [122], buttons [60] / [52] / [44], labels [13] px, a [250] ms glide to [172] down', () => {
    expect(P.radius).toBe(122);
    expect(P.sizes).toEqual({ big: 60, normal: 52, small: 44 });
    expect(P.labelPx).toBe(13);
    expect(P.glideMs).toBe(250);
    expect(P.targetTop).toBe(172);
    // On an iPhone 15 (868 wide) the hiker lands at (461, 236).
    expect(spot(868)).toEqual({ x: 461, y: 236 });
  });

  it('places the buttons on its own radius', () => {
    expect(ringPlace(0, 7, false, P.radius)).toEqual({ dx: 0, dy: -122 });
    expect(
      Math.hypot(ringPlace(3, 8, true, P.radius).dx, ringPlace(3, 8, true, P.radius).dy),
    ).toBeCloseTo(122, 1);
  });
});

describe('the labels sit outside the ring (section 8)', () => {
  it('beside a button where |sin| > 0.5, above the top one, below the bottom ones', () => {
    expect(labelSide(0, -1)).toBe('top');
    expect(labelSide(0, 1)).toBe('bottom');
    expect(labelSide(1, 0)).toBe('right');
    expect(labelSide(-1, 0)).toBe('left');
    // 30° round from the top: sin is 0.5, not more, so still above.
    expect(labelSide(Math.sin(Math.PI / 6), -Math.cos(Math.PI / 6))).toBe('top');
    expect(labelSide(Math.sin(Math.PI / 5), -Math.cos(Math.PI / 5))).toBe('right');
  });

  it('7 actions by day: Move above; Scavenge, Craft right; Tend, Abilities below; the fire, Move all left', () => {
    const sides = phoneLabelSides(DAY, false, spot(868), labelRoom(868));
    expect(sides).toEqual(['top', 'right', 'right', 'bottom', 'bottom', 'left', 'left']);
  });

  it('8 actions at night: two above, two right, two below, two left', () => {
    const sides = phoneLabelSides(NIGHT, true, spot(868), labelRoom(868));
    expect(sides).toEqual(['top', 'top', 'right', 'right', 'bottom', 'bottom', 'left', 'left']);
  });

  it('a label beside, above or below its button, never over the ring’s middle', () => {
    const at = spot(868);
    DAY.forEach((a, i) => {
      const { dx, dy } = ringPlace(i, DAY.length, false, P.radius);
      const side = labelSide(dx, dy);
      const b = labelBox(side, at.x + dx, at.y + dy, P.sizes[a.size], a.label);
      const size = P.sizes[a.size];
      if (side === 'right') expect(b.left).toBeGreaterThan(at.x + dx + size / 2);
      if (side === 'left') expect(b.right).toBeLessThan(at.x + dx - size / 2);
      if (side === 'top') expect(b.bottom).toBeLessThan(at.y + dy - size / 2);
      if (side === 'bottom') expect(b.top).toBeGreaterThan(at.y + dy + size / 2);
    });
  });

  it('the room: the free area across, from the top row’s foot to the stage’s bottom edge', () => {
    expect(labelRoom(868)).toEqual({ left: 122, right: 800, top: 56, bottom: 432 });
  });
});

describe('labels back under their buttons (section 8)', () => {
  it('a 783-wide stage (667 × 375): they fit at the glide spot, and go under where the map’s edge holds the hiker', () => {
    // The smallest phone's stage: 667 / (375 / 440).
    const w = 783;
    expect(phoneLabelSides(DAY, false, spot(w), labelRoom(w))).not.toBeNull();
    expect(phoneLabelSides(NIGHT, true, spot(w), labelRoom(w))).not.toBeNull();
    // The map's edge stops the glide with the hiker by the strip: the ring as far left as it fits.
    const held = { x: freeArea(w).x + P.radius + P.sizes.big / 2, y: spot(w).y };
    expect(phoneLabelSides(DAY, false, held, labelRoom(w))).toBeNull();
    expect(phoneLabelSides(NIGHT, true, held, labelRoom(w))).toBeNull();
  });

  it('any label off the free area sends them all under: one too far right', () => {
    const w = 783;
    const right = {
      x: w - BALANCE.phone.hike.free.rightGap - P.radius - P.sizes.big / 2,
      y: spot(w).y,
    };
    expect(phoneLabelSides(DAY, false, right, labelRoom(w))).toBeNull();
  });
});

describe('the glide when the wheel opens (section 8)', () => {
  const W = 868;
  const b = bounds(W);

  it('puts a hiker in the middle of the map at the free area’s middle, [172] down, at the same zoom', () => {
    const cam = { x: 900, y: 700, zoom: 0.64 };
    const hiker = { x: 1500, y: 1000 };
    const to = wheelGlideTarget(cam, hiker, b);
    expect(to).not.toBeNull();
    expect(to!.zoom).toBe(0.64);
    const at = worldToStage(to!, hiker, b);
    expect(at.x).toBeCloseTo(461, 6);
    expect(at.y).toBeCloseTo(236, 6);
  });

  it('for a hiker anywhere in the middle of the map, the same spot', () => {
    for (const hiker of [
      { x: 1100, y: 800 },
      { x: 1900, y: 1200 },
      { x: 1500, y: 700 },
    ]) {
      for (const zoom of [0.64, 1, 1.4]) {
        const to = wheelGlideTarget({ x: 0, y: 0, zoom }, hiker, b)!;
        const at = worldToStage(to, hiker, b);
        expect(at.x).toBeCloseTo(461, 6);
        expect(at.y).toBeCloseTo(236, 6);
      }
    }
  });

  it('nothing to do when the hiker is there already', () => {
    const hiker = { x: 1500, y: 1000 };
    const there = wheelGlideTarget({ x: 0, y: 0, zoom: 1 }, hiker, b)!;
    expect(wheelGlideTarget(there, hiker, b)).toBeNull();
  });

  it('clamped at the map’s edges: always a camera the bounds allow', () => {
    for (const hiker of [
      { x: 20, y: 20 },
      { x: 2980, y: 20 },
      { x: 20, y: 1980 },
      { x: 2980, y: 1980 },
      { x: 1500, y: 10 },
      { x: 10, y: 1000 },
    ]) {
      for (const zoom of [0.3, 0.64, 1.4]) {
        const to = wheelGlideTarget({ x: 1500, y: 1000, zoom }, hiker, b)!;
        expect(to.zoom).toBe(zoom);
        expect(clampCamera(to, b)).toEqual(to);
      }
    }
  });

  it('by the map’s left edge: as far as it goes across, and today’s fit keeps the ring inside the free area down', () => {
    const view = viewOf(b);
    const out = P.radius + P.sizes.big / 2;
    const hiker = { x: 10, y: 1000 };
    const to = wheelGlideTarget({ x: 1500, y: 1000, zoom: 1 }, hiker, b)!;
    const at = worldToStage(to, hiker, b);
    // Stopped by the edge: left of the spot, the camera against its bound.
    expect(at.x).toBeLessThan(461);
    expect(to.x).toBeCloseTo(clampCamera({ x: -1e6, y: 1000, zoom: 1 }, b).x, 6);
    // Down, the whole ring is in the free area (its bottom button above the bottom row).
    expect(at.y - out).toBeGreaterThanOrEqual(view.y - 1e-6);
    expect(at.y + out).toBeLessThanOrEqual(view.y + view.h + 1e-6);
  });

  it('at a corner, the hiker is as near the spot as the edge allows', () => {
    const hiker = { x: 20, y: 20 };
    const to = wheelGlideTarget({ x: 1500, y: 1000, zoom: 1 }, hiker, b)!;
    const at = worldToStage(to, hiker, b);
    // The map's top-left corner holds the camera: the hiker is up and left of the spot.
    expect(at.x).toBeLessThan(461);
    expect(at.y).toBeLessThan(236);
    // The camera is pushed right up against the bounds there.
    const lo = clampCamera({ x: -1e6, y: -1e6, zoom: 1 }, b);
    expect(to.x).toBeCloseTo(lo.x, 6);
    expect(to.y).toBeCloseTo(lo.y, 6);
  });
});
