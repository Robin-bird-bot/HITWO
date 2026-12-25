import { describe, expect, it } from 'vitest';
import { forget, press, release, waysNow, type HeldWay } from './ways';

const standing = { x: 3, y: 3, t: 1 };
const walking = { x: 4, y: 3, t: 0.4 };

describe('the ways held (89-co-op-games.md, section 4.6)', () => {
  it('keeps the newest first', () => {
    const held = press(press([], 1, standing), 0, standing);
    expect(waysNow(held, standing, 0, false)).toEqual([0, 1]);
    expect(waysNow(release(held, 0, 1), standing, 1, false)).toEqual([1]);
  });

  it('a tap while standing is one tile: nothing’s left once it’s let go', () => {
    const held = release(press([], 1, standing), 1, 0.05);
    expect(waysNow(held, walking, 0.05, false)).toEqual([]);
  });

  it('a tap in the middle of a step counts till the next tile', () => {
    const held = release(press(press([], 1, standing), 0, walking), 0, 0.05);
    expect(waysNow(held, walking, 0.06, false)).toEqual([0, 1]);
    // There, and on to the next.
    expect(waysNow(held, { x: 4, y: 2, t: 0 }, 0.1, false)).toEqual([1]);
    expect(waysNow(held, { ...walking, t: 1 }, 0.1, false)).toEqual([1]);
  });

  it('on a stick, the way just left stays behind the new one for a moment', () => {
    let held: HeldWay[] = press([], 1, standing);
    held = press(release(held, 1, 5), 0, walking);
    expect(waysNow(held, walking, 5.1, true)).toEqual([0, 1]);
    expect(waysNow(held, walking, 5.3, true)).toEqual([0]);
    expect(waysNow(held, walking, 5.1, false)).toEqual([0]);
    // Let go altogether, they stop.
    expect(waysNow(release(held, 0, 5.1), standing, 5.1, true)).toEqual([]);
  });

  it('a tap is over once its tile’s reached: it isn’t back on the next visit', () => {
    let held = release(press(press([], 1, standing), 0, walking), 0, 1);
    held = forget(held, walking, 1.1);
    expect(waysNow(held, walking, 1.1, false)).toEqual([0, 1]);
    held = forget(held, { ...walking, t: 1 }, 1.3);
    expect(waysNow(held, walking, 9, false)).toEqual([1]);
  });
});
