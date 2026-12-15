/**
 * Phase 12f (43-phase-12f.md), sections 6 to 8: the new biomes' maps, water
 * that moves, hikers on a lake tile, and the Marshland's boardwalks.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MAP_STYLE, u } from '../../../config/mapStyle';
import { BIOME_IDS, BIOMES } from '../../../content/biomes';
import { createGame } from '../../../engine';
import { fixtureHiker } from '../../../engine/test/fixtures';
import { RUNNER_COLORS, runnerColors } from '../../loading/runner';
import { mapGeometry } from '../illustrated/geometry';
import { buildFeatures } from '../illustrated/land/features';
import { landInput, namesFor, OREGON_NAMES } from '../illustrated/land/input';
import { buildLand, LAND } from '../illustrated/land/model';
import { boardwalksIn, PALETTE_NAMES, PALETTES, paletteFor } from '../illustrated/land/palette';
import { pathStrokes } from '../illustrated/pathLook';
import { LEAVES } from '../weather/sim';
import { MapWater } from './MapWater';
import { createCameraStore } from '../cameraStore';
import { buildWater, waterRide, type WaterGrid } from './model';

vi.setConfig({ testTimeout: 60_000 });

const CELL = 4;

/** A real section in a biome, its land on a coarse grid (quick for tests). */
function land(biome: 'oregonCoast' | 'lakeCountry' | 'meadow', seed: number) {
  const s = createGame({ seed, biome, hikers: ['ash', 'birch'].map((id) => fixtureHiker(id)) });
  const geo = mapGeometry(s.section, { style: 'illustrated', runSeed: seed, sectionIndex: 0 });
  const input = landInput(s.section, geo, { runSeed: seed, sectionIndex: 0, cellUnits: CELL });
  return { input, land: buildLand(input) };
}

const gridOf = (l: ReturnType<typeof buildLand>): WaterGrid => ({
  gw: l.gw,
  gh: l.gh,
  type: l.type,
  lake: l.lake,
  x0: l.x0,
  y0: l.y0,
  width: l.width,
  height: l.height,
});

describe('each new biome’s map (section 6)', () => {
  it('every palette loads, and every biome has its own', () => {
    for (const name of PALETTE_NAMES) {
      expect(PALETTES[name], name).toBeDefined();
      expect(PALETTES[name].water.water, name).toMatch(/^#/);
      expect(LEAVES[name].length, name).toBeGreaterThan(0);
    }
    const palettes = BIOME_IDS.map((b) => paletteFor(b));
    // Twelve biomes, each its own (the Nightmare Lands' areas add their bands; 56, section 11.4).
    expect(new Set(palettes).size).toBe(12);
    expect(paletteFor('nightmareLands')).toBe('nightmare-ember');
    expect(paletteFor('marshland')).toBe('marsh');
    expect(paletteFor('lavaLands')).toBe('lava');
  });

  it('every biome has its loading colors and they follow the spec’s table', () => {
    for (const b of BIOME_IDS) expect(RUNNER_COLORS[b], b).toBeDefined();
    expect(runnerColors('glacierFields')).toMatchObject({ screen: '#E3EEF8', mid: '#4E6F96' });
  });

  it('a biome’s place names replace the shared list for its kinds; the coast names its ocean', () => {
    const coast = namesFor('oregonCoast');
    expect(coast.ocean).toBe('Pacific Ocean');
    expect(coast.river).not.toEqual(OREGON_NAMES.river);
    expect(namesFor('meadow')).toBe(OREGON_NAMES);
    expect(BIOMES.oregonCoast.palette).toBe('coast');
  });

  it('an Oregon Coast land has water along its west edge, no crowns in it, and the Pacific named', () => {
    const { land: l } = land('oregonCoast', 7);
    let west = 0;
    for (let gy = 0; gy < l.gh; gy++) if (l.type[gy * l.gw] === LAND.water) west += 1;
    expect(west / l.gh).toBeGreaterThan(0.5);
    for (const c of l.crowns) {
      // As the land does: a crown jittered past the edge belongs to the edge cell.
      const gx = Math.min(l.gw - 1, Math.max(0, Math.floor((c.x - l.x0) / l.cell)));
      const gy = Math.min(l.gh - 1, Math.max(0, Math.floor((c.y - l.y0) / l.cell)));
      expect(l.type[gy * l.gw + gx]).not.toBe(LAND.water);
    }
    const places = buildFeatures(l, namesFor('oregonCoast')).places.map((p) => p.name);
    expect(places).toContain('Pacific Ocean');
  });

  it('a Lake Country land puts a tile out on the water for some seeds', () => {
    let wet = 0;
    for (let seed = 1; seed <= 20 && !wet; seed++) {
      const { input, land: l } = land('lakeCountry', seed);
      const model = buildWater(gridOf(l), { seed });
      wet += input.tiles.filter((t) => waterRide(model, t)).length;
    }
    expect(wet).toBeGreaterThan(0);
  });
});

describe('water that moves (section 7)', () => {
  /** A 40 × 30 grid: land with a lake in the middle (cells 10–29 × 8–21). */
  function lake(): WaterGrid {
    const gw = 40;
    const gh = 30;
    const type = new Uint8Array(gw * gh).fill(LAND.meadowA);
    for (let y = 8; y < 22; y++) for (let x = 10; x < 30; x++) type[y * gw + x] = LAND.water;
    const cell = u(4);
    return { gw, gh, type, x0: 0, y0: 0, width: gw * cell, height: gh * cell };
  }

  it('finds the lake, its distance from the shore, its glints, ripples and shoreline', () => {
    const m = buildWater(lake(), { seed: 3 });
    expect(m.bodies).toHaveLength(1);
    expect(m.bodies[0]?.cells).toBe(20 * 14);
    expect(m.dist[8 * 40 + 10]).toBe(0);
    expect(m.dist[15 * 40 + 20]).toBeGreaterThan(5);
    expect(m.glints.length).toBeGreaterThan(0);
    expect(m.ripples.length).toBeGreaterThan(0);
    expect(m.shores.length).toBeGreaterThan(0);
    expect(m.ocean).toBeUndefined();
    // The same seed, the same water.
    expect(buildWater(lake(), { seed: 3 }).glints).toEqual(m.glints);
  });

  it('a tile far from the shore gets the kayak; near the shore the waterline; on land nothing', () => {
    const m = buildWater(lake(), { seed: 3 });
    const at = (gx: number, gy: number) => ({ x: (gx + 0.5) * m.cell, y: (gy + 0.5) * m.cell });
    expect(waterRide(m, at(20, 15))).toBe('kayak');
    expect(waterRide(m, at(10, 15))).toBe('wade');
    expect(waterRide(m, at(12, 15))).toBe('kayak');
    expect(waterRide(m, at(3, 3))).toBeUndefined();
    // The line between them is `kayakFromShore` prototype units (8: see mapStyle.ts).
    expect(MAP_STYLE.water.kayakFromShore).toBe(8);
  });

  it('rivers and creeks don’t count: only lakes, ponds and the ocean move and carry hikers', () => {
    const g = lake();
    // A river: water down column 3, not a lake. The lake itself is marked.
    for (let y = 0; y < g.gh; y++) g.type[y * g.gw + 3] = LAND.water;
    const mask = new Uint8Array(g.gw * g.gh);
    for (let y = 8; y < 22; y++) for (let x = 10; x < 30; x++) mask[y * g.gw + x] = 1;
    const m = buildWater({ ...g, lake: mask }, { seed: 3 });
    expect(m.bodies).toHaveLength(1);
    expect(waterRide(m, { x: 3.5 * m.cell, y: 15.5 * m.cell })).toBeUndefined();
    expect(waterRide(m, { x: 20.5 * m.cell, y: 15.5 * m.cell })).toBe('kayak');
  });

  it('the Marshland’s still ponds: half the glints and ripples, and no lapping', () => {
    const open = buildWater(lake(), { seed: 3 });
    const still = buildWater(lake(), { seed: 3, still: true });
    expect(still.shores).toEqual([]);
    expect(still.glints.length).toBeLessThan(open.glints.length);
  });

  it('an ocean on the west edge gets a wave band with sand beside it (from its cells, without a painted mask)', () => {
    const gw = 60;
    const gh = 20;
    const type = new Uint8Array(gw * gh).fill(LAND.meadowA);
    for (let y = 0; y < gh; y++) for (let x = 0; x < 30; x++) type[y * gw + x] = LAND.water;
    const cell = u(4);
    const m = buildWater(
      { gw, gh, type, x0: 0, y0: 0, width: gw * cell, height: gh * cell },
      { seed: 1, ocean: true },
    );
    expect(m.bodies[0]?.ocean).toBe(true);
    expect(m.ocean?.levels.some((l) => l.length > 0)).toBe(true);
    expect(m.ocean?.foam.length).toBeGreaterThan(0);
    expect(m.ocean?.sand.length).toBeGreaterThan(0);
    // A lake palette has no band, whatever its water touches.
    expect(
      buildWater({ gw, gh, type, x0: 0, y0: 0, width: gw * cell, height: gh * cell }, { seed: 1 })
        .ocean,
    ).toBeUndefined();
  });

  it('Off and reduced motion draw no water layer', () => {
    const m = buildWater(lake(), { seed: 3 });
    const camera = { x: 0, y: 0, zoom: 1 };
    const html = (level: 'full' | 'off', reduced: boolean) =>
      renderToStaticMarkup(
        createElement(MapWater, {
          model: m,
          level,
          reduced,
          wind: false,
          store: createCameraStore(camera),
        }),
      );
    expect(html('full', false)).toContain('<canvas');
    expect(html('off', false)).toBe('');
    expect(html('full', true)).toBe('');
  });
});

describe('the Marshland’s boardwalks (section 8)', () => {
  it('a paved path in the marsh palette is a boardwalk; elsewhere it’s unchanged', () => {
    const board = pathStrokes('paved', undefined, false, true);
    const plain = pathStrokes('paved', undefined, false, false);
    expect(board.length).toBeGreaterThan(plain.length);
    expect(pathStrokes('paved', undefined)).toEqual(plain);
    expect(pathStrokes('muddy', undefined, false, true)).toEqual(pathStrokes('muddy', undefined));
    expect(boardwalksIn('marshland')).toBe(true);
    expect(boardwalksIn('meadow')).toBe(false);
  });
});
