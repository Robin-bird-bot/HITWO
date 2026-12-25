import { describe, expect, it } from 'vitest';
import { newTent } from '../../../../minigames/coopGames/buildTent/logic';
import { beamOn, cameraOn, litFrom, tileAt, VIEW } from './tentScene';
import { TILE } from './tentArt';

const { map } = newTent(3, 2, 5);

describe('what a screen shows of the maze (89-co-op-games.md, sections 4.1 and 4.5)', () => {
  it('shows a small maze whole, in the middle', () => {
    const cam = cameraOn({ w: 23, h: 15 }, { x: 1, y: 1 });
    expect(cam).toEqual({ x: (23 * TILE - VIEW.w) / 2, y: (15 * TILE - VIEW.h) / 2 });
    expect(cameraOn({ w: 23, h: 15 }, { x: 21, y: 13 })).toEqual(cam);
  });

  it('follows its own hiker in a big one, and stops at its edges', () => {
    const big = { w: 35, h: 21 };
    expect(cameraOn(big, { x: 0, y: 20 })).toEqual({ x: 0, y: 21 * TILE - VIEW.h });
    const cam = cameraOn(big, { x: 17, y: 10 });
    // Their tile's middle is the view's.
    expect(tileAt(cam, { x: VIEW.x + VIEW.w / 2, y: VIEW.y + VIEW.h / 2 })).toEqual({
      x: 17.5,
      y: 10.5,
    });
  });

  it('a lantern lights about two tiles, and no hedge is seen past', () => {
    const { camp } = map;
    const lit = litFrom(map, camp);
    const has = (x: number, y: number) => lit.has(y * map.w + x);
    expect(has(camp.x, camp.y)).toBe(true);
    expect(has(camp.x + 2, camp.y)).toBe(true);
    expect(has(camp.x + 3, camp.y)).toBe(false);
    // In a corner of the maze nothing outside it is lit.
    for (const k of litFrom(map, { x: 1, y: 1 })) expect(k).toBeGreaterThanOrEqual(0);
    const walled = { ...map, rows: map.rows.map((r) => r.replace(/./g, '#')) };
    expect(litFrom(walled, { x: 5, y: 5 }).size).toBeLessThanOrEqual(9);
  });

  it('the flashlight reaches 9 tiles, about 50° wide', () => {
    const from = { x: 10.5, y: 10.5 };
    expect(beamOn(from, 0, 14, 10)).toBeGreaterThan(beamOn(from, 0, 18, 10));
    expect(beamOn(from, 0, 18, 10)).toBeGreaterThan(0);
    expect(beamOn(from, 0, 20, 10)).toBe(0);
    expect(beamOn(from, 0, 14, 12)).toBe(0);
    expect(beamOn(from, 0, 6, 10)).toBe(0);
    expect(beamOn(from, Math.PI, 6, 10)).toBeGreaterThan(0);
  });
});
