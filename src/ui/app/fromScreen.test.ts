/**
 * Screen to app (63-phone-patch.md, sections 16 and 19): the helper both
 * ways, at both turns: round trips, the corners, movements and boxes, and
 * nothing changed when not turned.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  NOT_TURNED,
  boxFrom,
  deltaFrom,
  fromScreen,
  fromScreenBox,
  fromScreenDelta,
  pointFrom,
  pointTo,
  screenTurn,
  setScreenTurn,
  subscribeScreenTurn,
  toScreen,
  viewOf,
  type ScreenTurn,
} from './fromScreen';

/** An iPhone held upright: 393 wide, 852 tall. Turned, the app is 852 × 393. */
const W = 393;
const H = 852;
const CW: ScreenTurn = { turn: 90, width: W, height: H };
const CCW: ScreenTurn = { turn: -90, width: W, height: H };

afterEach(() => setScreenTurn(NOT_TURNED));

describe('fromScreen (63, section 16)', () => {
  it('is the identity when not turned', () => {
    for (const [x, y] of [
      [0, 0],
      [12.5, 700],
      [-3, 2000],
    ] as const) {
      expect(fromScreen(x, y)).toEqual({ x, y });
      expect(toScreen(x, y)).toEqual({ x, y });
      expect(fromScreenDelta(x, y)).toEqual({ x, y });
    }
    const rect = { left: 10, top: 20, right: 110, bottom: 70, width: 100, height: 50 };
    expect(fromScreenBox(rect)).toEqual({ ...rect, x: 10, y: 20 });
  });

  it('turned clockwise (the top to the left): the corners land where the player sees them', () => {
    // The phone's top-left corner (the notch's end) is the game's bottom-left.
    expect(pointFrom(CW, 0, 0)).toEqual({ x: 0, y: W });
    // Its top-right corner is the game's top-left.
    expect(pointFrom(CW, W, 0)).toEqual({ x: 0, y: 0 });
    // Its bottom-right is the game's top-right, and its bottom-left the game's bottom-right.
    expect(pointFrom(CW, W, H)).toEqual({ x: H, y: 0 });
    expect(pointFrom(CW, 0, H)).toEqual({ x: H, y: W });
    // The middle stays the middle.
    expect(pointFrom(CW, W / 2, H / 2)).toEqual({ x: H / 2, y: W / 2 });
  });

  it('turned the other way (the top to the right): the corners too', () => {
    expect(pointFrom(CCW, 0, 0)).toEqual({ x: H, y: 0 });
    expect(pointFrom(CCW, W, 0)).toEqual({ x: H, y: W });
    expect(pointFrom(CCW, W, H)).toEqual({ x: 0, y: W });
    expect(pointFrom(CCW, 0, H)).toEqual({ x: 0, y: 0 });
    expect(pointFrom(CCW, W / 2, H / 2)).toEqual({ x: H / 2, y: W / 2 });
  });

  it('round trips both ways at both turns', () => {
    const points = [
      [0, 0],
      [W, H],
      [17.25, 603.5],
      [380, 12],
      [-20, 900],
    ] as const;
    for (const t of [CW, CCW, NOT_TURNED]) {
      for (const [x, y] of points) {
        const app = pointFrom(t, x, y);
        expect(pointTo(t, app.x, app.y)).toEqual({ x, y });
        const screen = pointTo(t, x, y);
        expect(pointFrom(t, screen.x, screen.y)).toEqual({ x, y });
      }
    }
  });

  it('turns movements: a swipe the player makes to the right is a swipe right in the game', () => {
    // Clockwise, the player's right is down the phone's screen.
    expect(deltaFrom(CW, 0, 40)).toEqual({ x: 40, y: 0 });
    // And the player's up is the phone's right.
    expect(deltaFrom(CW, 25, 0)).toEqual({ x: 0, y: -25 });
    // The other way round, the player's right is up the phone's screen.
    expect(deltaFrom(CCW, 0, -40)).toEqual({ x: 40, y: 0 });
    expect(deltaFrom(CCW, 25, 0)).toEqual({ x: 0, y: 25 });
    // A movement is the difference of its two points, and as long.
    for (const t of [CW, CCW]) {
      const a = pointFrom(t, 30, 500);
      const b = pointFrom(t, 75, 430);
      expect(deltaFrom(t, 45, -70)).toEqual({ x: b.x - a.x, y: b.y - a.y });
      const d = deltaFrom(t, 45, -70);
      expect(Math.hypot(d.x, d.y)).toBeCloseTo(Math.hypot(45, -70));
    }
  });

  it('turns a box back into the element: its sides swap, its corners turn', () => {
    // A 100 × 50 box drawn turned shows on the screen as 50 wide and 100 tall.
    const onScreen = { left: 300, top: 200, right: 350, bottom: 300, width: 50, height: 100 };
    const cw = boxFrom(CW, onScreen);
    expect(cw).toEqual({
      left: 200,
      top: W - 350,
      right: 300,
      bottom: W - 300,
      width: 100,
      height: 50,
      x: 200,
      y: W - 350,
    });
    const ccw = boxFrom(CCW, onScreen);
    expect(ccw).toEqual({
      left: H - 300,
      top: 300,
      right: H - 200,
      bottom: 350,
      width: 100,
      height: 50,
      x: H - 300,
      y: 300,
    });
    // A point inside the box on the screen is inside it in the app, at the same share.
    for (const [t, box] of [
      [CW, cw],
      [CCW, ccw],
    ] as const) {
      const p = pointFrom(t, 310, 280);
      expect(p.x).toBeGreaterThanOrEqual(box.left);
      expect(p.x).toBeLessThanOrEqual(box.right);
      expect(p.y).toBeGreaterThanOrEqual(box.top);
      expect(p.y).toBeLessThanOrEqual(box.bottom);
    }
  });

  it('the app’s window: the window turned is its height wide and its width tall', () => {
    expect(viewOf(NOT_TURNED, W, H)).toEqual({ width: W, height: H });
    expect(viewOf(CW, W, H)).toEqual({ width: H, height: W });
    expect(viewOf(CCW, W, H)).toEqual({ width: H, height: W });
  });

  it('follows the page’s turn, and tells its listeners when it changes', () => {
    let told = 0;
    const stop = subscribeScreenTurn(() => (told += 1));
    expect(screenTurn().turn).toBe(0);
    setScreenTurn(CW);
    expect(told).toBe(1);
    expect(fromScreen(W, 0)).toEqual({ x: 0, y: 0 });
    expect(toScreen(0, 0)).toEqual({ x: W, y: 0 });
    expect(fromScreenDelta(0, 10)).toEqual({ x: 10, y: 0 });
    // The same turn again changes nothing.
    setScreenTurn({ ...CW });
    expect(told).toBe(1);
    setScreenTurn(CCW);
    expect(told).toBe(2);
    expect(fromScreen(0, H)).toEqual({ x: 0, y: 0 });
    setScreenTurn(NOT_TURNED);
    expect(told).toBe(3);
    expect(fromScreen(5, 6)).toEqual({ x: 5, y: 6 });
    stop();
    setScreenTurn(CW);
    expect(told).toBe(3);
  });
});
