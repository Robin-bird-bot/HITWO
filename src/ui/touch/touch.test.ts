/**
 * The trail and the menus by touch (60-phone-controls.md, sections 9–11 and
 * 14): long-press timing, drag start and drop reach, pinch scale from two
 * fingers, the stack handle's take, a double tap by timing, and windows that
 * stay put.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { stackBadge, startsDrag, withShift, type DragPayload } from '../drag/drag';
import { panBy, stageToWorld, worldToStage, zoomAt, type Bounds } from '../map/mapLayout';
import {
  distToBox,
  dragStartPx,
  hasStackHandle,
  isFinger,
  isLongPress,
  isTouch,
  liftWaitMs,
  nearestDrop,
  nearestIn,
  nextTap,
  pinchStep,
  stillHolding,
  takesStack,
  windowOffset,
  type Box,
} from './touch';

const T = BALANCE.phone.trail;

describe('the numbers (spec 60, sections 9 and 11)', () => {
  it('are the spec’s', () => {
    expect(BALANCE.ui.longPressMs).toBe(450);
    expect(T.dragStartPx).toBe(8);
    expect(T.dropSlopPx).toBe(12);
    expect(T.handlePx).toBe(20);
    expect(T.handleTouchPx).toBe(36);
  });
});

describe('fingers', () => {
  it('in Phone mode every pointer is a finger, the mouse too', () => {
    expect(isFinger('mouse', true)).toBe(true);
    expect(isTouch('mouse', true)).toBe(true);
  });
  it('on a computer the mouse is the mouse, as before', () => {
    expect(isFinger('mouse', false)).toBe(false);
    expect(isFinger('touch', false)).toBe(true);
    expect(isFinger('pen', false)).toBe(true);
    expect(isTouch('pen', false)).toBe(false);
    expect(isTouch('touch', false)).toBe(true);
  });
});

describe('a long-press (section 9, rule 2)', () => {
  it('opens after [0.45 s] without moving', () => {
    expect(isLongPress(450, 0)).toBe(true);
    expect(isLongPress(449, 0)).toBe(false);
    expect(isLongPress(900, T.holdSlopPx)).toBe(true);
  });
  it('a finger that drifts is a drag or a scroll, not a long-press', () => {
    expect(isLongPress(900, T.holdSlopPx + 1)).toBe(false);
    expect(stillHolding({ x: 0, y: 0 }, { x: 6, y: 8 })).toBe(true);
    expect(stillHolding({ x: 0, y: 0 }, { x: 6, y: 9 })).toBe(false);
  });
});

describe('drags (section 9, rule 5)', () => {
  it('start past [8] px in Phone mode, past 6 on a computer', () => {
    expect(dragStartPx(true, 6)).toBe(8);
    expect(dragStartPx(false, 6)).toBe(6);
    expect(startsDrag(7, 0, true)).toBe(false);
    expect(startsDrag(8, 0, true)).toBe(true);
    expect(startsDrag(6, 0)).toBe(true);
    expect(startsDrag(5, 0)).toBe(false);
  });

  const box = (left: number, top: number, w = 50, h = 50): Box => ({
    left,
    top,
    right: left + w,
    bottom: top + h,
  });

  it('a point is 0 from a box it’s in, else its straight distance', () => {
    expect(distToBox({ x: 10, y: 10 }, box(0, 0))).toBe(0);
    expect(distToBox({ x: 62, y: 25 }, box(0, 0))).toBe(12);
    expect(distToBox({ x: 53, y: 54 }, box(0, 0))).toBe(5);
    expect(nearestIn({ x: 62, y: 25 }, box(0, 0))).toEqual({ x: 49, y: 25 });
  });

  it('a drop spot reaches [12] px further than it’s drawn, the nearest winning', () => {
    const spots = [box(0, 0), box(100, 0)];
    expect(nearestDrop({ x: 62, y: 25 }, spots)).toBe(0);
    expect(nearestDrop({ x: 63, y: 25 }, spots)).toBe(null);
    expect(nearestDrop({ x: 90, y: 25 }, spots)).toBe(1);
    expect(nearestDrop({ x: 75, y: 25 }, spots, 30)).toBe(0);
    expect(nearestDrop({ x: 10, y: 10 }, [])).toBe(null);
  });
});

describe('a pinch on the map (section 10)', () => {
  it('zooms by how much further apart the fingers are, around their middle', () => {
    const step = pinchStep(
      [
        { x: 100, y: 100 },
        { x: 200, y: 100 },
      ],
      [
        { x: 50, y: 100 },
        { x: 250, y: 100 },
      ],
    );
    expect(step.factor).toBe(2);
    expect(step.at).toEqual({ x: 150, y: 100 });
    expect(step).toMatchObject({ dx: 0, dy: 0 });
  });
  it('pans as the middle moves, and pinching in zooms out', () => {
    const step = pinchStep(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      [
        { x: 30, y: 40 },
        { x: 80, y: 40 },
      ],
    );
    expect(step.factor).toBe(0.5);
    expect(step).toMatchObject({ dx: 5, dy: 40 });
  });
  it('fingers too close together only pan', () => {
    const step = pinchStep(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
    );
    expect(step.factor).toBe(1);
  });
  it('the map point between the fingers stays between them (as MapView uses it)', () => {
    const bounds: Bounds = { minX: -5000, maxX: 5000, minY: -5000, maxY: 5000 };
    const cam = { x: 0, y: 0, zoom: 1 };
    const step = pinchStep(
      [
        { x: 700, y: 500 },
        { x: 800, y: 500 },
      ],
      [
        { x: 690, y: 520 },
        { x: 830, y: 520 },
      ],
    );
    const held = stageToWorld(cam, step.at);
    const next = panBy(zoomAt(cam, step.factor, step.at, bounds), step.dx, step.dy, bounds);
    expect(next.zoom).toBeCloseTo(1.4);
    const now = worldToStage(next, held);
    expect(now.x).toBeCloseTo(760);
    expect(now.y).toBeCloseTo(520);
  });
});

describe('the stack handle (section 11)', () => {
  const ash: DragPayload = { kind: 'resource', hikerId: 'ash', resource: 'wood', stack: 4 };

  it('in Phone mode a press on the handle takes the whole stack (×4)', () => {
    const whole = takesStack({ phone: true, shift: false, onHandle: true, stack: 4 });
    expect(whole).toBe(true);
    expect(stackBadge(withShift(ash, whole))).toBe('×4');
  });
  it('anywhere else on the chip takes one, and Shift does nothing on a phone', () => {
    expect(takesStack({ phone: true, shift: false, onHandle: false, stack: 4 })).toBe(false);
    expect(takesStack({ phone: true, shift: true, onHandle: false, stack: 4 })).toBe(false);
  });
  it('on a computer Shift-drag stays, and there’s no handle', () => {
    expect(takesStack({ phone: false, shift: true, onHandle: false, stack: 4 })).toBe(true);
    expect(takesStack({ phone: false, shift: false, onHandle: true, stack: 4 })).toBe(false);
    expect(hasStackHandle(false, 4)).toBe(false);
  });
  it('only stacks of 2 or more get one', () => {
    expect(hasStackHandle(true, 2)).toBe(true);
    expect(hasStackHandle(true, 1)).toBe(false);
    expect(takesStack({ phone: true, shift: false, onHandle: true, stack: 1 })).toBe(false);
  });
});

describe('a double tap by timing (section 10, Hiker Select)', () => {
  const G = BALANCE.phone.gesture;
  it('two taps within [320 ms] and [30] px are a double tap', () => {
    const first = nextTap(null, { x: 100, y: 100, t: 1000 });
    expect(first.double).toBe(false);
    const second = nextTap(first.last, { x: 110, y: 105, t: 1000 + G.doubleMs });
    expect(second.double).toBe(true);
    // A third tap starts over.
    expect(nextTap(second.last, { x: 110, y: 105, t: 1400 }).double).toBe(false);
  });
  it('too slow or too far apart: two single taps', () => {
    const first = nextTap(null, { x: 100, y: 100, t: 0 });
    expect(nextTap(first.last, { x: 100, y: 100, t: G.doubleMs + 1 }).double).toBe(false);
    expect(nextTap(first.last, { x: 100 + G.doublePx + 1, y: 100, t: 100 }).double).toBe(false);
  });
  it('a single tap lifts the card only once a second tap can’t come', () => {
    expect(liftWaitMs(true, 220)).toBe(G.doubleMs);
    expect(liftWaitMs(false, 220)).toBe(220);
  });
});

describe('windows (section 10)', () => {
  it('don’t move in Phone mode: they sit where the layout puts them', () => {
    expect(windowOffset(true, { x: 40, y: -20 })).toEqual({ x: 0, y: 0 });
    expect(windowOffset(false, { x: 40, y: -20 })).toEqual({ x: 40, y: -20 });
  });
});
