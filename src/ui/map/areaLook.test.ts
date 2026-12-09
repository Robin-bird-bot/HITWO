/**
 * Black Diamond's areas on screen (56-custom-black-diamond-and-shop.md,
 * sections 11.3 and 11.4; tests in section 27): the lines and signs at rows 8
 * and 15, the palette bands, and the corner box naming the area reached.
 */
import { describe, expect, it } from 'vitest';
import { STARTING_PARTY } from '../../content/characters';
import { createGame, type GameState } from '../../engine';
import { enterTile } from '../../engine/actions/common';
import { areaBanner, areaCorner, areaMarks, lastAreaReached, paletteBandsFor } from './areaLook';

const blackDiamond = (seed = 11): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });

const reach = (s: GameState, row: number): void => {
  const tile = Object.values(s.section.tiles).find((t) => t.row === row && t.kind === 'normal')!;
  s.hikers[0]!.tileId = tile.id;
  enterTile(s, tile.id);
};

describe('56 §27: the areas on the map', () => {
  it('the lines and their signs sit at rows 8 and 15, with the first area’s sign at the trailhead', () => {
    expect(areaMarks(blackDiamond())).toEqual([
      { row: 0, area: 0, sign: 'AREA 1 · THE ASHES · TIER III' },
      { row: 8, area: 1, sign: 'AREA 2 · THE EMBERS · TIER IV' },
      { row: 15, area: 2, sign: 'AREA 3 · THE BLAZE · TIER V' },
    ]);
    expect(paletteBandsFor(blackDiamond())).toEqual([
      { fromRow: 0, palette: 'nightmare-ash' },
      { fromRow: 8, palette: 'nightmare-ember' },
      { fromRow: 15, palette: 'nightmare-blaze' },
    ]);
  });

  it('the corner box names the area reached, and the banner plays once per area', () => {
    const s = blackDiamond();
    expect(areaCorner(s)).toBe('AREA 1 · THE ASHES · TIER III');
    expect(lastAreaReached(s)).toBeUndefined();
    reach(s, 8);
    expect(areaCorner(s)).toBe('AREA 2 · THE EMBERS · TIER IV');
    expect(lastAreaReached(s)).toMatchObject({ area: 1, tier: 4 });
    reach(s, 15);
    expect(areaCorner(s)).toBe('AREA 3 · THE BLAZE · TIER V');
    expect(areaBanner(2, 5)).toEqual({
      title: 'AREA 3 · THE BLAZE',
      line: 'Every challenge from here is Tier V. The storm catches up to this line at dawn.',
    });
  });

  it('an older three-biome try, or any other level, shows no areas', () => {
    const old = blackDiamond();
    old.runBiomes = ['meadow', 'borealForest', 'alpine'];
    old.sectionRows = 7;
    expect(areaMarks(old)).toEqual([]);
    expect(areaCorner(old)).toBeUndefined();
    expect(paletteBandsFor(old)).toBeUndefined();
    const hard = createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'hard' });
    expect(areaMarks(hard)).toEqual([]);
    expect(areaCorner(hard)).toBeUndefined();
  });
});
