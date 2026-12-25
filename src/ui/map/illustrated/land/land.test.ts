/**
 * The illustrated map's land (Phase 10.5, section 12's tests). Built on a
 * coarse grid (4 prototype units a cell) so the tests stay quick; the game
 * uses 1.
 */
import { describe, expect, it, vi } from 'vitest';
import { MAP_STYLE, u } from '../../../../config/mapStyle';
import { STARTING_PARTY } from '../../../../content/characters';
import { createGame, type Section } from '../../../../engine';
import { mapGeometry } from '../geometry';
import { buildFeatures, polyDist, stampBox } from './features';
import { landInput, landKey, OREGON_NAMES, sectionLandInput } from './input';
import { maskAt, maskGrid, paintMask, revealedTiles } from './mask';
import { buildLand, riverChain, type LandInput } from './model';
import { paletteFor, PALETTES } from './palette';

const CELL = 4;
// Building land is real work: give it room when the whole suite runs at once.
vi.setConfig({ testTimeout: 60_000 });

/** A real trail, with nodes set so every rule has something to do. */
function trail(seed = 21, sectionIndex = 0): { section: Section; input: LandInput } {
  const section = structuredClone(createGame({ seed, hikers: STARTING_PARTY }).section);
  const normal = Object.values(section.tiles)
    .filter((t) => t.kind === 'normal')
    .sort((a, b) => a.row - b.row || a.col - b.col);
  const set = (i: number, types: ('forest' | 'river' | 'wildlife' | 'mountain')[]) => {
    const t = normal[i % normal.length]!;
    t.nodes = types.map((type) => ({ type, revealed: false }));
  };
  set(0, ['river', 'forest']);
  set(3, ['river', 'river']);
  set(5, ['mountain', 'mountain']);
  set(6, ['forest', 'forest']);
  set(8, ['wildlife']);
  set(9, ['river']);
  const geo = mapGeometry(section, { style: 'illustrated', runSeed: seed, sectionIndex });
  return {
    section,
    input: landInput(section, geo, { runSeed: seed, sectionIndex, cellUnits: CELL }),
  };
}

const timed = <T>(f: () => T): [T, number] => {
  const t = performance.now();
  const out = f();
  return [out, performance.now() - t];
};

describe('the land is the same for the same run (deterministic)', () => {
  it('same seed, section and tiles: identical fields and names; another seed: different', () => {
    const a = trail();
    const [landA, ms] = timed(() => buildLand(a.input));
    const landB = buildLand(trail().input);
    expect(landA.hash).toBe(landB.hash);
    expect(buildFeatures(landA, OREGON_NAMES).places).toEqual(
      buildFeatures(landB, OREGON_NAMES).places,
    );
    const other = buildLand({ ...a.input, runSeed: 22 });
    expect(other.hash).not.toBe(landA.hash);
    // Logged, not a failure: the game's own grid is finer (see the debug panel).
    console.info(`land at ${CELL} units a cell: ${ms.toFixed(0)} ms`);
  });
});

describe('a section’s land is made once and kept (79, section 3)', () => {
  const { section } = trail();
  const inputFor = (s: Section) =>
    sectionLandInput(s, mapGeometry(s, { style: 'illustrated', runSeed: 21, sectionIndex: 0 }), {
      runSeed: 21,
      sectionIndex: 0,
      cellUnits: CELL,
    });

  it('the same section twice gets the cached one, though its nodes changed', () => {
    const first = inputFor(section);
    const later = structuredClone(section);
    for (const t of Object.values(later.tiles)) t.nodes = [];
    expect(inputFor(later)).toBe(first);
  });

  it('another biome in place gets its own, with the same trailhead id and as many tiles', () => {
    const first = inputFor(section);
    const remade: Section = { ...structuredClone(section), biome: 'lavaLands' };
    expect(remade.trailheadId).toBe(section.trailheadId);
    expect(Object.keys(remade.tiles)).toHaveLength(Object.keys(section.tiles).length);
    const next = inputFor(remade);
    expect(next).not.toBe(first);
    expect(next.palette).toBe(paletteFor('lavaLands'));
    // A new key, so the map draws it.
    expect(landKey(next)).not.toBe(landKey(first));
  });

  it('so do other tiles, as many as before', () => {
    const first = inputFor(section);
    const other = structuredClone(section);
    const id = Object.keys(other.tiles).find((t) => t !== other.trailheadId)!;
    const { [id]: tile, ...rest } = other.tiles;
    other.tiles = { ...rest, moved: { ...tile!, id: 'moved' } };
    other.lines = other.lines.filter((l) => l.a !== id && l.b !== id);
    expect(inputFor(other)).not.toBe(first);
  });
});

describe('the land is built from the nodes', () => {
  const { section, input } = trail();
  const land = buildLand(input);
  const features = buildFeatures(land, OREGON_NAMES);
  const R = input.hexR;
  const riverTiles = input.tiles.filter((t) => t.nodes.includes('river'));

  it('water passes within a tile radius of every River tile: the river, or a creek', () => {
    expect(riverTiles.length).toBeGreaterThan(1);
    for (const t of riverTiles) {
      const d = Math.min(polyDist(t, land.river), ...land.creeks.map((k) => polyDist(t, k)));
      expect(d, t.id).toBeLessThan(R);
    }
    // The main river runs through the chain it can reach, top to bottom.
    expect(land.riverTiles).toEqual(riverChain(input.tiles, 152).map((t) => t.id));
    expect(land.river[0]!.y).toBeLessThan(land.y0 + 1);
    expect(land.river.at(-1)!.y).toBeGreaterThan(land.y0 + land.height - 1);
  });

  it('every River ×2 tile has a pond, peeking out from under it', () => {
    const doubles = input.tiles.filter((t) => t.nodes.filter((n) => n === 'river').length >= 2);
    expect(doubles.length).toBeGreaterThan(0);
    for (const t of doubles) {
      expect(land.ponds.some((p) => Math.hypot(p.cx - t.x, p.cy - t.y) < R * 1.2)).toBe(true);
    }
  });

  it('peaks sit near Mountain tiles', () => {
    for (const t of input.tiles.filter((x) => x.nodes.includes('mountain'))) {
      let most = 0;
      const reach = u(170);
      for (let gy = 0; gy < land.gh; gy++) {
        for (let gx = 0; gx < land.gw; gx++) {
          const x = land.x0 + gx * land.cell;
          const y = land.y0 + gy * land.cell;
          if (Math.hypot(x - t.x, y - t.y) < reach)
            most = Math.max(most, land.peak[gy * land.gw + gx]!);
        }
      }
      expect(most, t.id).toBeGreaterThan(0.6);
    }
  });

  it('no forest inside any tile hex', () => {
    for (const t of input.tiles) {
      for (let gy = 0; gy < land.gh; gy++) {
        for (let gx = 0; gx < land.gw; gx++) {
          const x = land.x0 + (gx + 0.5) * land.cell;
          const y = land.y0 + (gy + 0.5) * land.cell;
          // The hex's inner circle: everything inside it is the hex.
          if (Math.hypot(x - t.x, y - t.y) < R * t.scale * 0.85) {
            expect(land.forestMask[gy * land.gw + gx], t.id).toBe(0);
          }
        }
      }
    }
    expect(land.crowns.length).toBeGreaterThan(50);
    for (const c of land.crowns) {
      for (const t of input.tiles)
        expect(Math.hypot(c.x - t.x, c.y - t.y)).toBeGreaterThan(R * t.scale * 0.8);
    }
  });

  it('stamps: none in a tile hex, none on a path', () => {
    expect(features.stamps.length).toBeGreaterThan(5);
    for (const s of features.stamps) {
      const b = stampBox(s);
      for (const t of input.tiles) {
        const r = R * t.scale * 0.85;
        const inside = t.x > b.x0 - r && t.x < b.x1 + r && t.y > b.y0 - r && t.y < b.y1 + r;
        if (inside)
          expect(
            Math.hypot(s.x - t.x, s.y - s.h / 2 - t.y),
            `${s.kind} in ${t.id}`,
          ).toBeGreaterThan(r);
      }
      if (s.kind === 'waterfall') continue;
      for (const p of input.paths) {
        expect(
          polyDist({ x: s.x, y: s.y - s.h * 0.25 }, p.pts),
          `${s.kind} on ${p.id}`,
        ).toBeGreaterThan(s.w / 2);
      }
    }
    expect(features.stamps.some((s) => s.kind === 'cabin')).toBe(true);
  });

  it('labels never sit under a tile or on each other', () => {
    const { places } = features;
    expect(places.length).toBeGreaterThan(2);
    for (const p of places) {
      for (const t of input.tiles) {
        const r = R * t.scale;
        const over =
          p.box.x1 > t.x - r && p.box.x0 < t.x + r && p.box.y1 > t.y - r && p.box.y0 < t.y + r;
        expect(over, `${p.name} over ${t.id}`).toBe(false);
      }
      for (const q of places) {
        if (q === p) continue;
        const over =
          p.box.x1 > q.box.x0 && p.box.x0 < q.box.x1 && p.box.y1 > q.box.y0 && p.box.y0 < q.box.y1;
        expect(over, `${p.name} on ${q.name}`).toBe(false);
      }
    }
    expect(section.tiles).toBeDefined();
  });
});

describe('names (section 10)', () => {
  it('no name repeats across a 3-section run, and a reload gives the same names', () => {
    const all: string[] = [];
    for (let i = 0; i < 3; i++) {
      const { input } = trail(31 + i, i);
      // Same run: the run seed is shared by its sections.
      const land = buildLand({ ...input, runSeed: 31 });
      all.push(...buildFeatures(land, OREGON_NAMES).places.map((p) => p.name));
    }
    expect(all.length).toBeGreaterThan(5);
    expect(new Set(all).size).toBe(all.length);
  });

  it('a name in two lists (Lava Butte: a lookout and a peak) is on a map once', () => {
    const land = buildLand(trail(31).input);
    const twice = ['Lava Butte', 'Spencer Butte', 'Sheep Rock'];
    const kinds = Object.keys(OREGON_NAMES) as (keyof typeof OREGON_NAMES)[];
    const lists = Object.fromEntries(kinds.map((k) => [k, twice])) as typeof OREGON_NAMES;
    const names = buildFeatures(land, lists).places.map((p) => p.name);
    expect(names.length).toBeGreaterThan(1);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('the reveal mask (section 6)', () => {
  const { section, input } = trail();
  const land = buildLand(input);
  const spots = (ids: string[]) =>
    ids.map((id) => {
      const t = input.tiles.find((x) => x.id === id)!;
      return { id, x: t.x, y: t.y, trailhead: t.kind === 'trailhead' };
    });

  it('the trailhead area is painted from the start; a revealed tile adds paint around it', () => {
    const start = revealedTiles(section);
    // The trailhead, and any tile whose nodes already show.
    expect(start).toContain(section.trailheadId);
    for (const id of start) {
      const t = section.tiles[id]!;
      expect(t.kind === 'trailhead' || t.visited || t.nodes.some((n) => n.revealed)).toBe(true);
    }
    expect(start).not.toContain(section.checkpointId);
    const g = maskGrid(land, input.runSeed, input.sectionIndex);
    paintMask(g, spots(start));
    const head = section.tiles[section.trailheadId]!;
    const far = input.tiles.find((t) => t.kind === 'checkpoint')!;
    expect(
      maskAt(
        g,
        input.tiles.find((t) => t.id === head.id)!.x,
        input.tiles.find((t) => t.id === head.id)!.y,
      ),
    ).toBe(1);
    expect(maskAt(g, far.x, far.y)).toBe(0);
    paintMask(g, spots([...start, far.id]));
    expect(maskAt(g, far.x, far.y)).toBe(1);
  });

  it('is the same when rebuilt (a reload), and a growing disc covers less', () => {
    const ids = [section.trailheadId, ...Object.keys(section.tiles).slice(0, 3)];
    const a = maskGrid(land, input.runSeed, input.sectionIndex);
    const b = maskGrid(land, input.runSeed, input.sectionIndex);
    paintMask(a, spots(ids));
    paintMask(b, spots(ids));
    expect(a.alpha).toEqual(b.alpha);
    const half = maskGrid(land, input.runSeed, input.sectionIndex);
    paintMask(half, spots(ids), Object.fromEntries(ids.map((id) => [id, 0.4])));
    const sum = (x: Uint8Array) => x.reduce((n, v) => n + v, 0);
    expect(sum(half.alpha)).toBeLessThan(sum(a.alpha));
  });
});

describe('the Boreal Forest and the Alpine (41-phase-12d.md, section 5)', () => {
  const { input } = trail();
  const meadow = buildLand(input);
  const boreal = buildLand({ ...input, palette: 'boreal' });
  const alpine = buildLand({ ...input, palette: 'alpine' });
  const K = MAP_STYLE.land.kettle;
  const R = input.hexR;

  it('each biome has its own palette; the Meadow keeps today’s rules', () => {
    expect(paletteFor('meadow')).toBe('meadow');
    expect(paletteFor('borealForest')).toBe('boreal');
    expect(paletteFor('alpine')).toBe('alpine');
    expect(PALETTES.meadow.land).toBeUndefined();
    const L = MAP_STYLE.land;
    expect([L.forestAt, L.rockAt, L.crownScale, L.crownStep]).toEqual([0.32, 0.62, 1, 11]);
  });

  it('the Boreal Forest adds kettle lakes, clear of tiles, paths and other ponds', () => {
    // The river's ponds are the same; the kettle lakes come after them.
    expect(boreal.ponds.slice(0, meadow.ponds.length).length).toBe(meadow.ponds.length);
    const kettles = boreal.ponds.slice(meadow.ponds.length);
    expect(kettles.length).toBeGreaterThan(0);
    expect(kettles.length).toBeLessThanOrEqual(PALETTES.boreal.land?.lakes ?? 0);
    expect(meadow.ponds.length).toBe(alpine.ponds.length);
    for (const k of kettles) {
      for (const t of input.tiles)
        expect(Math.hypot(k.cx - t.x, k.cy - t.y)).toBeGreaterThan(k.rx + u(K.fromTile) - 1);
      for (const p of input.paths)
        for (const q of p.pts)
          expect(Math.hypot(k.cx - q.x, k.cy - q.y)).toBeGreaterThan(k.rx + u(K.fromPath) - 1);
      for (const o of boreal.ponds) {
        if (o === k) continue;
        expect(Math.hypot(k.cx - o.cx, k.cy - o.cy)).toBeGreaterThan(
          k.rx + o.rx + u(K.fromPath) - 1,
        );
      }
    }
  });

  it('kettle lakes get place names like other water', () => {
    const named = (land: typeof boreal) =>
      buildFeatures(land, OREGON_NAMES).places.filter((p) => p.kind === 'pond').length;
    expect(named(boreal)).toBeGreaterThan(named(meadow));
  });

  it('the Alpine has small trees, all conifers, and snow up high; still none in a tile', () => {
    const conifers = PALETTES.alpine.land?.conifers ?? 0;
    expect(conifers).toBe(1);
    expect(alpine.crowns.every((c) => c.u < conifers)).toBe(true);
    const avg = (land: typeof alpine) =>
      land.crowns.reduce((n, c) => n + c.r, 0) / Math.max(1, land.crowns.length);
    expect(avg(alpine)).toBeLessThan(avg(meadow) * 0.75);
    // Some cells are one of the 4 snow tones; the Meadow has none.
    const snow = new Set((PALETTES.alpine.snow ?? []).map((h) => h.toLowerCase()));
    const hexAt = (land: typeof alpine, i: number) =>
      '#' +
      [0, 1, 2]
        .map((k) =>
          Math.round(land.rgba[i * 4 + k]!)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('');
    const snowy = (land: typeof alpine) => {
      let n = 0;
      for (let i = 0; i < land.gw * land.gh; i++) if (snow.has(hexAt(land, i))) n++;
      return n;
    };
    expect(snowy(alpine)).toBeGreaterThan(0);
    expect(snowy(meadow)).toBe(0);
    for (const c of alpine.crowns)
      for (const t of input.tiles)
        expect(Math.hypot(c.x - t.x, c.y - t.y)).toBeGreaterThan(R * t.scale * 0.8);
  });
});

describe('palette bands (56-custom-black-diamond-and-shop.md, section 11.4)', () => {
  it('one map in bands: the Ashes grey at the trailhead, the Blaze orange up top', () => {
    const { input } = trail();
    const banded: LandInput = {
      ...input,
      palette: 'nightmare-ash',
      paletteBands: [
        { fromRow: 0, palette: 'nightmare-ash' },
        { fromRow: 3, palette: 'nightmare-blaze' },
      ],
    };
    const land = buildLand(banded);
    expect(land.bands?.palettes).toEqual(['nightmare-ash', 'nightmare-blaze']);
    // How orange the ground is around a row's tiles (red less blue, on average).
    const warmth = (row: number) => {
      let sum = 0;
      let n = 0;
      for (const t of input.tiles.filter((t) => t.row === row)) {
        const gx = Math.floor((t.x - land.x0) / land.cell);
        const gy = Math.floor((t.y - land.y0) / land.cell);
        const i = (gy * land.gw + gx) * 4;
        sum += land.rgba[i]! - land.rgba[i + 2]!;
        n++;
      }
      return sum / n;
    };
    const top = Math.max(...input.tiles.map((t) => t.row ?? 0)) - 1;
    expect(warmth(0)).toBeLessThan(20);
    expect(warmth(top)).toBeGreaterThan(warmth(0) + 20);
    // The trailhead row is in the first band, the top in the last.
    const first = input.tiles.find((t) => t.row === 0)!;
    const last = input.tiles.find((t) => t.row === top)!;
    expect(land.bands!.at(first.x, first.y)).toBe(0);
    expect(land.bands!.at(last.x, last.y)).toBe(1);
  });

  it('one band (or none) paints as before', () => {
    const { input } = trail();
    const plain = buildLand(input);
    const one = buildLand({
      ...input,
      paletteBands: [{ fromRow: 0, palette: input.palette }],
    });
    expect(one.bands).toBeUndefined();
    expect(one.hash).toBe(plain.hash);
    expect(Array.from(one.rgba.slice(0, 400))).toEqual(Array.from(plain.rgba.slice(0, 400)));
  });
});
