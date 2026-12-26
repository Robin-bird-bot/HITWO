import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../../config/balance';
import { newTent, type TentState } from '../../../../minigames/coopGames/buildTent/logic';
import { standing, type Spot } from '../../../../minigames/coopGames/walk';
import {
  beamOn,
  cameraOn,
  litFrom,
  piecesInBeam,
  spotPieces,
  tileAt,
  VIEW,
  type Spotted,
} from './tentScene';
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

describe('the flashlight shows the pieces (97-co-op-changes.md, section 8)', () => {
  /** The first player holds the flashlight at `at`, pointing right, and one piece lies at `piece`. */
  const lit = (at: Spot, piece: Spot, aim: Spot = { x: at.x + 5, y: at.y + 0.5 }): TentState => {
    const s = newTent(3, 2, 5);
    const light = s.things.findIndex((t) => t.kind === 'flashlight');
    return {
      ...s,
      walkers: s.walkers.map((w, i) =>
        i ? w : { ...w, ...standing(at), holds: light, aim, face: 1 as const },
      ),
      things: s.things.map((t, i) =>
        i === light ? { ...t, at: 'held' } : i ? { ...t, at: 'tent' } : { ...t, ...piece },
      ),
    };
  };
  const at = { x: 5, y: 5 };
  const { far, pieceSec } = BALANCE.coopGames.buildTent.beam;

  it('a piece in the beam shows, over the hedges', () => {
    expect(piecesInBeam(lit(at, { x: 9, y: 5 }))).toEqual([0]);
  });

  it('a piece past its reach, beside it or behind doesn’t', () => {
    expect(piecesInBeam(lit(at, { x: 5 + far + 1, y: 5 }))).toEqual([]);
    expect(piecesInBeam(lit(at, { x: 9, y: 9 }))).toEqual([]);
    expect(piecesInBeam(lit(at, { x: 2, y: 5 }))).toEqual([]);
  });

  it('a flashlight on the ground shows nothing, and never shows itself', () => {
    const s = lit(at, { x: 9, y: 5 });
    const down = s.walkers.map((w) => ({ ...w, holds: null }));
    expect(piecesInBeam({ ...s, walkers: down })).toEqual([]);
  });

  it('its outline stays 3 s once the beam leaves, and goes when the piece is taken', () => {
    const memory: Spotted = new Map();
    const on = { ...lit(at, { x: 9, y: 5 }), time: 10 };
    expect(spotPieces(on, memory)).toEqual({ lit: [0], outlines: [] });
    const off = (time: number): TentState => ({
      ...lit(at, { x: 9, y: 5 }, { x: 0, y: 5.5 }),
      time,
    });
    expect(spotPieces(off(10.1), memory)).toEqual({ lit: [], outlines: [0] });
    expect(spotPieces(off(10 + pieceSec - 0.1), memory).outlines).toEqual([0]);
    expect(spotPieces(off(10 + pieceSec), memory).outlines).toEqual([]);

    spotPieces(on, memory);
    const taken = off(10.5);
    const things = taken.things.map((t, i) => (i ? t : { ...t, at: 'held' as const }));
    expect(spotPieces({ ...taken, things }, memory).outlines).toEqual([]);
  });
});
