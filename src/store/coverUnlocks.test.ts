/**
 * The covers you earn (62-posters-covers-and-colors.md, section 4.3; tests
 * in section 7): Golden from 10 summits, Prismatic from every biome on the
 * pass's BIOMES VISITED list, Nightmare from 3 Black Diamond summits, all
 * read from Past Hikes that aren't Custom, earned as an older pass loads and
 * as a hike ends, with a notice and NEW.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { BIOME_IDS } from '../content/biomes';
import { SHOP_UNLOCK_BY_ID, type UnlockHike } from '../content/unlocks';
import { type GameState } from '../engine';
import { customReset } from '../engine/custom';
import { trailGame } from '../engine/test/fixtures';
import {
  emptyPassList,
  makePass,
  normalizePass,
  PASS_VERSION,
  PASSES_KEY,
  readPasses,
  recordEnd,
  recordStart,
  type TrailPass,
} from './passes';
import { memoryStorage } from './test/memoryStorage';
import { biomesProgress, earnUnlocks, hasUnlock, unlockRecordOf } from './unlocks';

const NOW = '2026-12-11T10:00:00.000Z';
const GOAL = BALANCE.unlocks.covers;

function newPass(): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.4 },
  );
  if (!made.ok) throw new Error(made.error);
  return made.pass;
}

/** A Past Hike as a stored pass keeps it. */
function storedHike(
  seed: number,
  over: {
    level?: string;
    summit?: boolean;
    custom?: boolean;
    biomes?: string[];
    reached?: number;
  } = {},
) {
  const biomes = over.biomes ?? (over.level === 'blackDiamond' ? ['nightmareLands'] : ['meadow']);
  return {
    seed,
    ended: NOW,
    difficulty: 'Medium',
    level: over.level ?? 'medium',
    length: 'full',
    biomes,
    reached: over.reached ?? biomes.length,
    day: 5,
    summit: over.summit ?? true,
    peak: 'Mount Hood',
    look: 'alpine',
    card: { rows: [], overall: 'B', average: 80, partial: false },
    party: [{ id: 'finn', name: 'Finn', family: 'human', color: '#fff', characterId: 'finn' }],
    ...(over.custom ? { custom: { hardness: 1.2 } } : {}),
    ...(over.level === 'blackDiamond'
      ? { blackDiamond: { climbed: 24, beaten: 0, crafted: 0, of: 24 }, trail: 2 }
      : {}),
  };
}

/** A pass as the list stores it, with these Past Hikes, read as it loads. */
function loaded(hikes: unknown[], from = PASS_VERSION): TrailPass {
  const pass = JSON.parse(JSON.stringify(newPass())) as Record<string, unknown>;
  const record = { ...(pass.record as Record<string, unknown>), pastHikes: hikes };
  const p = normalizePass({ ...pass, record }, from);
  if (!p) throw new Error('no pass');
  return p;
}

const summits = (n: number, over: Parameters<typeof storedHike>[1] = {}, from = 1) =>
  Array.from({ length: n }, (_, i) => storedHike(from + i, over));

/** Every biome on the pass's list, a hike each. */
const everyBiome = (over: Parameters<typeof storedHike>[1] = {}) =>
  BIOME_IDS.map((b, i) => storedHike(100 + i, { ...over, biomes: [b] }));

const progress = (pass: TrailPass, id: 'goldenCover' | 'prismaticCover' | 'nightmareCover') =>
  SHOP_UNLOCK_BY_ID[id].progress!(unlockRecordOf(pass));

describe('62 §4.3 Golden: 10 summits', () => {
  it('the 10th summit earns it; 9 don’t', () => {
    expect(GOAL.summits).toBe(10);
    const nine = loaded(summits(9));
    expect(hasUnlock(nine, 'goldenCover')).toBe(false);
    expect(progress(nine, 'goldenCover')).toEqual({ n: 9, of: 10 });
    const ten = loaded(summits(10));
    expect(hasUnlock(ten, 'goldenCover')).toBe(true);
    expect(progress(ten, 'goldenCover')).toEqual({ n: 10, of: 10 });
    // Held at the goal.
    expect(progress(loaded(summits(14)), 'goldenCover')).toEqual({ n: 10, of: 10 });
  });

  it('Custom summits and abandoned hikes don’t count; any level does', () => {
    const custom = loaded([...summits(9), ...summits(3, { custom: true }, 20)]);
    expect(hasUnlock(custom, 'goldenCover')).toBe(false);
    expect(progress(custom, 'goldenCover')).toEqual({ n: 9, of: 10 });
    const abandoned = loaded([...summits(9), storedHike(30, { summit: false })]);
    expect(hasUnlock(abandoned, 'goldenCover')).toBe(false);
    const mixed = loaded([
      ...summits(3, { level: 'easy' }),
      ...summits(3, { level: 'hard' }, 10),
      ...summits(4, { level: 'blackDiamond' }, 20),
    ]);
    expect(hasUnlock(mixed, 'goldenCover')).toBe(true);
  });
});

describe('62 §4.3 Prismatic: every biome on the pass’s BIOMES VISITED list', () => {
  it('the list is the trail pass’s twelve hexes', () => {
    expect(biomesProgress([])).toEqual({ n: 0, of: BIOME_IDS.length });
    expect(BIOME_IDS).toHaveLength(12);
  });

  it('every biome reached earns it; one missing doesn’t', () => {
    const all = loaded(everyBiome());
    expect(hasUnlock(all, 'prismaticCover')).toBe(true);
    expect(progress(all, 'prismaticCover')).toEqual({ n: 12, of: 12 });
    const most = loaded(everyBiome().slice(0, -1));
    expect(hasUnlock(most, 'prismaticCover')).toBe(false);
    expect(progress(most, 'prismaticCover')).toEqual({ n: 11, of: 12 });
  });

  it('a Custom hike’s biomes don’t count, nor do biomes past where the party got', () => {
    const hikes = everyBiome();
    const last = BIOME_IDS.at(-1)!;
    const custom = loaded([
      ...hikes.slice(0, -1),
      storedHike(200, { biomes: [last], custom: true }),
    ]);
    expect(hasUnlock(custom, 'prismaticCover')).toBe(false);
    const short = loaded([
      ...hikes.slice(0, -1),
      storedHike(201, { biomes: ['meadow', last], reached: 1, summit: false }),
    ]);
    expect(hasUnlock(short, 'prismaticCover')).toBe(false);
    expect(progress(short, 'prismaticCover')).toEqual({ n: 11, of: 12 });
  });

  it('counts each biome once, across hikes, from each hike’s reached biomes', () => {
    const hikes: UnlockHike[] = [
      { level: 'medium', overall: 'B', summit: true, custom: false, party: [], biomes: ['meadow'] },
      {
        level: 'easy',
        overall: 'C',
        summit: false,
        custom: false,
        party: [],
        biomes: ['meadow', 'borealForest'],
      },
      { level: 'hard', overall: 'A', summit: true, custom: true, party: [], biomes: ['alpine'] },
      // Not a biome on the list (a damaged save): not counted.
      { level: 'hard', overall: 'A', summit: true, custom: false, party: [], biomes: ['moon'] },
    ];
    expect(biomesProgress(hikes)).toEqual({ n: 2, of: 12 });
  });
});

describe('62 §4.3 Nightmare: 3 Black Diamond summits', () => {
  it('the 3rd Black Diamond summit earns it; Custom ones and reaching The Blaze don’t count', () => {
    expect(GOAL.blackDiamondSummits).toBe(3);
    const bd = { level: 'blackDiamond' };
    const two = loaded(summits(2, bd));
    expect(hasUnlock(two, 'nightmareCover')).toBe(false);
    expect(progress(two, 'nightmareCover')).toEqual({ n: 2, of: 3 });
    expect(hasUnlock(loaded(summits(3, bd)), 'nightmareCover')).toBe(true);
    const custom = loaded([...summits(2, bd), ...summits(2, { ...bd, custom: true }, 10)]);
    expect(hasUnlock(custom, 'nightmareCover')).toBe(false);
    const blaze = loaded([...summits(2, bd), ...summits(2, { ...bd, summit: false }, 10)]);
    expect(hasUnlock(blaze, 'nightmareCover')).toBe(false);
    // Summits on other levels don't count toward it.
    expect(hasUnlock(loaded([...summits(2, bd), ...summits(5, {}, 10)]), 'nightmareCover')).toBe(
      false,
    );
  });
});

describe('62 §4.3 Earned once, kept, with a notice and NEW', () => {
  it('an older pass earns them from its Past Hikes as it loads', () => {
    const hikes = [...summits(7), ...summits(3, { level: 'blackDiamond' }, 10), ...everyBiome()];
    for (const from of [3, 4, PASS_VERSION]) {
      const p = loaded(hikes, from);
      for (const id of ['goldenCover', 'prismaticCover', 'nightmareCover'] as const) {
        expect(hasUnlock(p, id)).toBe(true);
        expect(p.unlocksNew).toContain(id);
      }
      expect(p.notices).toContainEqual({ kind: 'unlock', id: 'goldenCover' });
      expect(p.notices).toContainEqual({ kind: 'unlock', id: 'prismaticCover' });
      expect(p.notices).toContainEqual({
        kind: 'unlock',
        id: 'nightmareCover',
        level: 'blackDiamond',
      });
      // Nothing new on the next load.
      expect(earnUnlocks(p)).toBe(p);
    }
  });

  it('kept once earned, even when its hikes have left Past Hikes', () => {
    const p = loaded(summits(10));
    const gone = normalizePass({
      ...JSON.parse(JSON.stringify(p)),
      record: { ...p.record, pastHikes: [] },
    })!;
    expect(hasUnlock(gone, 'goldenCover')).toBe(true);
  });

  it('a pass list on the device keeps them through a save and a load', () => {
    const p = loaded(summits(10));
    const storage = memoryStorage({
      [PASSES_KEY]: JSON.stringify({ passVersion: PASS_VERSION, passes: [p], last: p.id }),
    });
    const back = readPasses(storage, NOW).list.passes[0]!;
    expect(back.unlocks).toEqual(p.unlocks);
    expect(back.unlocksNew).toEqual(p.unlocksNew);
  });

  it('the 10th summit earns Golden as its hike is recorded', () => {
    // Seeds clear of the new hike's, so it isn't taken for one of them.
    const nine = loaded(summits(9, {}, 1000));
    const start: GameState = trailGame(['finn']);
    const end = structuredClone(start);
    end.summit = true;
    const after = recordEnd(recordStart(nine, 0, start, NOW), 0, end, NOW);
    expect(after.record.pastHikes).toHaveLength(10);
    expect(hasUnlock(after, 'goldenCover')).toBe(true);
    expect(after.notices).toContainEqual({ kind: 'unlock', id: 'goldenCover' });
    // A Custom 10th summit doesn't.
    const custom = structuredClone(start);
    custom.custom = customReset();
    const customEnd = structuredClone(custom);
    customEnd.summit = true;
    const not = recordEnd(recordStart(nine, 0, custom, NOW), 0, customEnd, NOW);
    expect(not.record.pastHikes).toHaveLength(10);
    expect(hasUnlock(not, 'goldenCover')).toBe(false);
  });
});

describe('62 §6 Saving: the readers already drop or ignore unknown ids, so no version bump', () => {
  const roundTrip = (p: unknown): TrailPass => {
    const storage = memoryStorage({
      [PASSES_KEY]: JSON.stringify({ passVersion: PASS_VERSION, passes: [p] }),
    });
    return readPasses(storage, NOW).list.passes[0]!;
  };

  it('the pass list was still version 5 (6 since the stamps, 74 section 3.5; 7 since 76)', () => {
    expect(PASS_VERSION).toBe(7);
  });

  it('a new cover, Thunderstorm and the cover unlocks come back as they were saved', () => {
    const p = newPass();
    const saved = {
      ...p,
      cosmetics: ['cover:aurora', 'cover:golden', 'color:thunderstorm'],
      style: {
        ...p.style,
        cover: 'cover:golden',
        colors: ['thunderstorm', 'blue', 'yellow', 'purple'],
      },
      unlocks: ['goldenCover'],
      unlocksNew: ['goldenCover'],
      // Kept: once earned, the hikes that earned it can leave Past Hikes.
      record: { ...p.record, pastHikes: [] },
    };
    const back = roundTrip(JSON.parse(JSON.stringify(saved)));
    expect(back.cosmetics).toEqual(saved.cosmetics);
    expect(back.style.cover).toBe('cover:golden');
    expect(back.style.colors).toEqual(['thunderstorm', 'blue', 'yellow', 'purple']);
    expect(back.unlocks).toEqual(['goldenCover']);
    expect(back.unlocksNew).toEqual(['goldenCover']);
  });

  it('a newer save’s unknown ones: the unlock and its notice dropped, the color falls back, the cover ignored', () => {
    const p = newPass();
    const back = roundTrip({
      ...JSON.parse(JSON.stringify(p)),
      cosmetics: ['cover:sparkle', 'color:sparkle'],
      style: {
        ...p.style,
        cover: 'cover:sparkle',
        colors: ['sparkle', 'blue', 'yellow', 'purple'],
      },
      unlocks: ['sparkleCover', 'goldenFlag'],
      unlocksNew: ['sparkleCover'],
      notices: [{ kind: 'unlock', id: 'sparkleCover' }],
    });
    expect(back.unlocks).toEqual(['goldenFlag']);
    expect(back.unlocksNew).toEqual([]);
    expect(back.notices ?? []).toEqual([]);
    expect(back.style.colors).toEqual(['orange', 'blue', 'yellow', 'purple']);
    // Kept as written, and shown as today's cover (`isPassCoverId`; animatedCovers.test.ts).
    expect(back.style.cover).toBe('cover:sparkle');
  });
});
