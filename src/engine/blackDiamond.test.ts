/**
 * Black Diamond's score (54-difficulty-storm-and-food.md, section 7; tests in
 * section 12): rows climbed, challenges beaten (each once), the tie-breaks
 * and save v50 → v51.
 */
import { describe, expect, it } from 'vitest';
import { STARTING_PARTY } from '../content/characters';
import { countChallenge } from './counters';
import { createGame } from './newGame';
import { deserialize, SAVE_VERSION, serialize } from './save';
import {
  blackDiamondScore,
  compareBlackDiamond,
  freshScore,
  rowsPerBiome,
  trailLength,
} from './score';
import { fixtureGame } from './test/fixtures';
import type { GameState } from './types';

const blackDiamond = (): GameState =>
  createGame({ seed: 7, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });

const visitRow = (s: GameState, row: number) => {
  const t = Object.values(s.section.tiles).find((x) => x.row === row)!;
  t.visited = true;
};

describe('Black Diamond: rows climbed (7.1; 56, section 11.1)', () => {
  it('one biome of 21 rows and the summit, so a summit is 22', () => {
    const s = blackDiamond();
    expect(s.runBiomes).toEqual(['nightmareLands']);
    expect(rowsPerBiome(s)).toBe(22);
    expect(trailLength(s)).toBe(22);
    s.summit = true;
    expect(blackDiamondScore(s).climbed).toBe(22);
  });

  it('the highest row reached (visited, or where a hiker stands)', () => {
    const s = blackDiamond();
    expect(blackDiamondScore(s).climbed).toBe(0);
    visitRow(s, 3);
    visitRow(s, 1);
    expect(blackDiamondScore(s).climbed).toBe(3);
    // A hiker standing higher counts too.
    s.hikers[0]!.tileId = Object.values(s.section.tiles).find((x) => x.row === 15)!.id;
    expect(blackDiamondScore(s).climbed).toBe(15);
  });

  it('an older three-biome try counts 8 for each finished biome, as before', () => {
    const s = blackDiamond();
    s.runBiomes = ['meadow', 'borealForest', 'alpine'];
    s.sectionRows = 7;
    expect(trailLength(s)).toBe(24);
    s.hikers[0]!.tileId = Object.values(s.section.tiles).find((x) => x.row === 5)!.id;
    s.sectionIndex = 2;
    expect(blackDiamondScore(s).climbed).toBe(16 + 5);
    // A biome counts at most its own rows (the checkpoint is its 8th).
    s.hikers[0]!.tileId = Object.values(s.section.tiles).find((x) => x.row === 12)!.id;
    expect(blackDiamondScore(s).climbed).toBe(16 + 8);
  });
});

describe('Black Diamond: challenges beaten (7.1)', () => {
  it('counts each challenge once, when any hiker passes it', () => {
    const s = fixtureGame();
    const [a, b] = s.hikers;
    s.challenge = {
      cardId: 'x',
      tileId: 't1',
      tier: 1,
      scale: 1,
      hikerIds: [a!.id, b!.id],
      rolls: {} as never,
    };
    countChallenge(s, a!.id, false);
    expect(s.score?.beaten).toBe(0);
    countChallenge(s, a!.id, true);
    countChallenge(s, b!.id, true);
    expect(s.score?.beaten).toBe(1);
    s.challenge = { ...s.challenge, tileId: 't2' };
    countChallenge(s, b!.id, true);
    expect(s.score).toMatchObject({ beaten: 2, faced: 2, passes: 3 });
    expect(blackDiamondScore(s).beaten).toBe(2);
  });

  it('reads items crafted from the tally', () => {
    const s = blackDiamond();
    s.score = { ...freshScore(), crafted: 9, beaten: 23 };
    expect(blackDiamondScore(s)).toMatchObject({ beaten: 23, crafted: 9 });
  });
});

describe('Black Diamond: which try is better (7.4)', () => {
  it('more rows climbed, then more challenges beaten, then more items crafted', () => {
    const t = (climbed: number, beaten: number, crafted: number) => ({ climbed, beaten, crafted });
    expect(compareBlackDiamond(t(17, 0, 0), t(15, 30, 30))).toBeGreaterThan(0);
    expect(compareBlackDiamond(t(15, 20, 0), t(15, 19, 30))).toBeGreaterThan(0);
    expect(compareBlackDiamond(t(15, 20, 9), t(15, 20, 8))).toBeGreaterThan(0);
    expect(compareBlackDiamond(t(15, 20, 8), t(15, 20, 8))).toBe(0);
    expect(compareBlackDiamond(t(14, 50, 50), t(15, 0, 0))).toBeLessThan(0);
  });
});

describe('Black Diamond in saves (save v50 → v51)', () => {
  it('an older hike starts counting challenges beaten at 0', () => {
    const s = fixtureGame();
    const old = JSON.parse(serialize(s)) as Record<string, unknown> & {
      score: Record<string, unknown>;
    };
    old.saveVersion = 50;
    delete old.score.beaten;
    delete old.score.beatenSeen;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.score).toMatchObject({ beaten: 0, beatenSeen: [] });
  });

  it('the tally round-trips', () => {
    const s = blackDiamond();
    s.score = { ...freshScore(), beaten: 4, beatenSeen: ['0:a', '0:b', '1:c', '1:d'] };
    const loaded = deserialize(serialize(s));
    expect(loaded.ok && loaded.state.score).toMatchObject({ beaten: 4 });
  });
});
