/**
 * The stations' pixel art (57-minigame-changes.md, sections 2 and 14): the
 * floor layer is the same for the same plan, nothing lies in a doorway, on
 * furniture or on the start, and every sprite is on the sheet.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { newAbandoned } from '../abandonedStation/logic';
import { newCreepy } from '../creepyStation/logic';
import type { Tier } from '../types';
import { FURNITURE_KINDS, floorArt, keptClear, pieceSprite, type StationLook } from './art';
import type { Plan } from './plan';

const ART = BALANCE.minigames.station.art;

const atlas = Object.values(
  import.meta.glob('../../../public/assets/minigames/station/station-sprites.json', {
    eager: true,
    import: 'default',
  }),
)[0] as Record<string, { x: number; y: number; w: number; h: number }>;

const TIERS: readonly Tier[] = [1, 2, 3, 4, 5];

/** Abandoned's stations (torn) and Bountiful's (dusty), a few seeds a tier. */
function stations(): { plan: Plan; look: StationLook }[] {
  const out: { plan: Plan; look: StationLook }[] = [];
  for (const tier of TIERS)
    for (let seed = 1; seed <= 6; seed++) {
      out.push({ plan: newCreepy({ tier }, ['a'], seed * 13 + tier).plan, look: 'torn' });
      out.push({
        plan: newAbandoned({ tier, pool: ['wood'] }, ['a'], seed * 17 + tier).plan,
        look: 'dusty',
      });
    }
  return out;
}

describe('57 §2: the stations’ pixel art', () => {
  it('the bake is the same for the same plan, and for a copy of it', () => {
    for (const { plan, look } of stations().slice(0, 12)) {
      const a = floorArt(plan, look);
      expect(floorArt(plan, look)).toEqual(a);
      const copy = JSON.parse(JSON.stringify(plan)) as Plan;
      expect(floorArt(copy, look)).toEqual(a);
      for (const f of plan.furniture)
        expect(pieceSprite(copy, f, look)).toBe(pieceSprite(plan, f, look));
    }
  });

  it('no decal on a furniture cell, in a doorway or on the start', () => {
    let decals = 0;
    for (const { plan, look } of stations()) {
      const at = (c: { x: number; y: number }) => c.y * plan.cols + c.x;
      const furniture = new Set<number>();
      for (const f of plan.furniture)
        for (let k = 0; k < f.w; k++) furniture.add(at({ x: f.x + k, y: f.y }));
      const inRoom = (c: { x: number; y: number }) =>
        plan.rooms.some((r) => c.x >= r.x0 && c.x <= r.x1 && c.y >= r.y0 && c.y <= r.y1);
      const start = at({ x: Math.floor(plan.start.x), y: Math.floor(plan.start.y) });
      const clear = keptClear(plan);
      for (const d of floorArt(plan, look).decals)
        for (const c of d.cells) {
          decals++;
          expect(plan.walls[at(c)], d.name).toBe(false);
          expect(furniture.has(at(c)), d.name).toBe(false);
          // A doorway: floor between rooms (and the entrance).
          expect(inRoom(c), d.name).toBe(true);
          expect(at(c), d.name).not.toBe(start);
          expect(clear.has(at(c))).toBe(false);
        }
    }
    expect(decals).toBeGreaterThan(100);
  });

  it('every furniture kind has a sprite and a .torn one; every sprite drawn is on the sheet', () => {
    for (const kind of FURNITURE_KINDS) {
      expect(atlas[kind], kind).toBeDefined();
      expect(atlas[`${kind}.torn`], kind).toBeDefined();
    }
    for (const { plan, look } of stations()) {
      for (const d of floorArt(plan, look).draws) expect(atlas[d.name], d.name).toBeDefined();
      for (const f of plan.furniture) expect(FURNITURE_KINDS).toContain(f.kind);
    }
  });

  it('Bountiful never uses .torn (or anything broken); Abandoned tears up about its share', () => {
    let pieces = 0;
    let torn = 0;
    for (const { plan, look } of stations()) {
      const names = [
        ...floorArt(plan, look).draws.map((d) => d.name),
        ...plan.furniture.map((f) => pieceSprite(plan, f, look)),
      ];
      if (look === 'dusty') {
        expect(names.filter((n) => n.endsWith('.torn'))).toEqual([]);
        for (const broken of [
          'wall.claw',
          'wall.window.broken',
          'wall.map.crooked',
          'paws',
          'floor.hole',
        ])
          expect(names).not.toContain(broken);
      } else {
        for (const f of plan.furniture) {
          pieces++;
          if (pieceSprite(plan, f, look).endsWith('.torn')) torn++;
        }
        expect(names).not.toContain('cobweb');
        expect(names).not.toContain('rug');
      }
    }
    expect(torn / pieces).toBeGreaterThan(ART.torn - 0.12);
    expect(torn / pieces).toBeLessThan(ART.torn + 0.12);
  });

  it('things lie about on about their share of the free floor, more in Abandoned', () => {
    const share = (look: StationLook) => {
      let free = 0;
      let lying = 0;
      for (const s of stations().filter((x) => x.look === look)) {
        const art = floorArt(s.plan, look);
        lying += art.decals.filter((d) => d.cells.length === 1 && d.name !== 'cobweb').length;
        const taken = new Set(
          s.plan.furniture.flatMap((f) =>
            Array.from({ length: f.w }, (_, k) => f.y * s.plan.cols + f.x + k),
          ),
        );
        free += s.plan.walls.filter((w, k) => !w && !taken.has(k)).length;
      }
      return lying / free;
    };
    expect(share('torn')).toBeGreaterThan(ART.decals.torn * 0.6);
    expect(share('torn')).toBeLessThan(ART.decals.torn * 1.4);
    expect(share('dusty')).toBeLessThan(share('torn'));
  });
});
