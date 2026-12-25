import { describe, expect, it } from 'vitest';
import { DIFFICULTY, DIFFICULTY_IDS } from '../../config/difficulty';
import {
  FOREST_FROM_X,
  MAP_TRAILS,
  NORMAL_START,
  SUMMIT,
  TRAILHEAD,
  type MapTrailId,
} from '../../content/howHardTrails';
import { normalizePass, setLastLevel, summitsByOf, type TrailPass } from '../../store/passes';
import type { PastHike } from '../../store/pastHikes';
import { LOOK_SETTINGS, TRAIL_MAP_LOOK_SETTING } from '../app/lookSettings';
import { menuStep } from '../menu/menuFlow';
import {
  addedChallenges,
  blackDiamondRows,
  endlessLine,
  lengthOn,
  levelFacts,
  levelOpen,
  opensBlackDiamond,
  ROMAN,
  startingPick,
  tilesWords,
  trackerOf,
} from './howHard';
import { pathOf, roundedPath, smoothPath, startIndex, trailMapImage } from './trailPaths';

const record = (
  over: Partial<TrailPass['record']> = {},
): Pick<TrailPass['record'], 'lastDifficulty' | 'lastLength' | 'summitsBy'> => ({
  lastDifficulty: null,
  lastLength: null,
  summitsBy: {},
  ...over,
});

describe('How Hard? opens for a new hike only (54, section 5.1)', () => {
  it('opens from a new hike’s slots, and Back returns to them', () => {
    expect(menuStep('slotsNew', 'howHard')).toBe('howHard');
    expect(menuStep('howHard', 'back')).toBe('slotsNew');
    expect(menuStep('howHard', 'close')).toBeNull();
  });

  it('doesn’t open from Continue’s slots or anywhere else', () => {
    expect(menuStep('slotsContinue', 'howHard')).toBe('slotsContinue');
    expect(menuStep('modes', 'howHard')).toBe('modes');
    expect(menuStep(null, 'howHard')).toBeNull();
  });
});

describe('the pane’s facts, from each level’s settings (section 5.2)', () => {
  it('tiles a biome, injuries allowed, challenges and the starting tier', () => {
    const f = Object.fromEntries(DIFFICULTY_IDS.map((id) => [id, levelFacts(id)]));
    expect(DIFFICULTY_IDS.map((id) => f[id]!.tiles)).toEqual([5, 7, 6, 21]);
    expect(DIFFICULTY_IDS.map((id) => f[id]!.injuries)).toEqual([2, 1, 1, 0]);
    expect(DIFFICULTY_IDS.map((id) => f[id]!.injuryLine)).toEqual([
      'The 3rd passes them out · stats back to 7',
      'The 2nd passes them out · stats back to 6',
      'The 2nd passes them out · stats back to 5',
      'The 1st passes them out · stats back to 5',
    ]);
    expect(DIFFICULTY_IDS.map((id) => f[id]!.challengeWords)).toEqual([
      '4 in 10 tiles',
      '5 in 10 tiles',
      '7 in 10 tiles',
      'Every tile',
    ]);
    expect(DIFFICULTY_IDS.map((id) => f[id]!.challengesOf10)).toEqual([4, 5, 7, 10]);
    // How often a challenge's minigame can be practiced (94, section 2.4).
    expect(DIFFICULTY_IDS.map((id) => f[id]!.practiceLine)).toEqual([
      'Practice: as often as you like',
      'Practice: 3 tries a challenge',
      'Practice: 1 try a challenge',
      'No practice',
    ]);
    // Biome 1's usual tier after the offset: Easy I, Medium I, Hard II, Black Diamond III (then IV, V).
    expect(DIFFICULTY_IDS.map((id) => f[id]!.tier)).toEqual([1, 1, 2, 3]);
    expect(DIFFICULTY_IDS.map((id) => f[id]!.choosesLength)).toEqual([true, true, false, false]);
  });

  it('the added challenges match the words, and Easy and Medium add none', () => {
    expect(addedChallenges('easy')).toEqual([]);
    expect(addedChallenges('medium')).toEqual([]);
    expect(addedChallenges('hard')).toEqual([
      'A storm in Biome 3, up a row each morning',
      'More night events',
      'The Woods Monster shows up more',
      'Rare finds are a little rarer',
    ]);
    expect(addedChallenges('blackDiamond')).toEqual([
      'A storm the whole way, catching up at each area (2 rows a day in the last)',
      'Scavenging drains Abundance twice as fast',
      'No ranger station until the summit',
      'Smog every afternoon and night in the last area: you only see the tiles next to you',
      'The party shares 3 injuries. When they’re full, an injury knocks a hiker out.',
      'At most 3 items to start',
      '−1 Luck for every hiker',
      'A night event every night without a watch',
      'No Merchant you can count on',
      'Shop prices are higher',
      'Rare finds are much rarer',
      'Hikers lose 1 Appetite every day',
    ]);
  });

  it('each added line comes from a setting the level changes', () => {
    const bd = DIFFICULTY.blackDiamond;
    expect(bd.storm).toBe('everyBiome');
    expect(bd.kitPicks.max).toBe(3);
    expect(bd.luckBonus).toBe(-1);
    expect(bd.nightEventsCertain).toBe(true);
    expect(bd.merchantEachBiome).toBe(false);
    expect(bd.shopPriceMultiplier).toBeGreaterThan(1);
    expect(bd.rarityMultiplier).toBeLessThan(1);
    // 59, section 18: once a day, not every phase.
    expect(bd.appetitePerDay).toBe(1);
    expect(bd.appetitePerPhase).toBe(0);
    // Hard's Woods Monster and night events are more than Medium's; its prices aren't.
    expect(DIFFICULTY.hard.woodsMonsterMultiplier).toBeGreaterThan(1);
    expect(addedChallenges('hard')).not.toContain('Shop prices are higher');
  });

  it('Black Diamond’s whole trail: the Nightmare Lands’ 21 rows and the summit', () => {
    expect(blackDiamondRows()).toBe(22);
  });

  it('Black Diamond’s pane: 21 tiles in 3 areas, Tier III, and the party’s start (56, section 17.1)', () => {
    const f = levelFacts('blackDiamond');
    expect(tilesWords(f)).toBe('21 TILES · 3 AREAS');
    expect(f.areas?.names).toBe('THE ASHES · THE EMBERS · THE BLAZE');
    expect([ROMAN[f.tier], f.tierLine]).toEqual(['III', 'then IV, then V, an area each']);
    expect(f.startLine).toBe('THE PARTY STARTS AT LEVEL 3 · 6 POINTS TO SPEND');
    expect(tilesWords(levelFacts('medium'))).toBe('7 TILES A BIOME');
    expect(levelFacts('hard').startLine).toBeUndefined();
    // Under the list (56, section 15).
    expect(endlessLine('blackDiamond')).toBe('At the summit, you can keep going: Endless.');
    expect(endlessLine('hard')).toBeUndefined();
  });
});

describe('locks and the remembered pick (sections 5.2 and 5.5)', () => {
  it('Easy, Medium and Hard are open; Black Diamond opens after a summit on Hard', () => {
    for (const id of ['easy', 'medium', 'hard'] as const)
      expect(levelOpen(record(), id)).toBe(true);
    expect(levelOpen(record(), 'blackDiamond')).toBe(false);
    expect(levelOpen(record({ summitsBy: { medium: 4 } }), 'blackDiamond')).toBe(false);
    expect(levelOpen(record({ summitsBy: { hard: 1 } }), 'blackDiamond')).toBe(true);
    // The debug panel's Open every level.
    expect(levelOpen(record(), 'blackDiamond', true)).toBe(true);
  });

  it('a pass from before levels opens Black Diamond from its Past Hikes’ Hard summits', () => {
    const hike = (level: string, summit: boolean) =>
      ({
        level,
        length: 'full',
        summit,
        card: { rows: [], overall: 'B', average: 75, partial: false },
      }) as unknown as PastHike;
    const pastHikes = [hike('medium', true), hike('hard', true)];
    expect(summitsByOf(pastHikes)).toEqual({ medium: 1, hard: 1 });
    // A pass whose record has no summitsBy yet, read back: its Past Hikes say.
    const pass = normalizePass({ id: 'p_1', name: 'Old', record: { summits: 2 } });
    expect(pass?.record.summitsBy).toEqual({});
    expect(levelOpen({ summitsBy: summitsByOf(pastHikes) }, 'blackDiamond')).toBe(true);
  });

  it('opens on Medium at normal length, then on the last pick', () => {
    expect(startingPick(record())).toEqual({ difficulty: 'medium', length: 'normal' });
    expect(startingPick(record({ lastDifficulty: 'easy', lastLength: 'full' }))).toEqual({
      difficulty: 'easy',
      length: 'full',
    });
    // A locked Black Diamond (a code moved a pass?) opens on Medium.
    expect(startingPick(record({ lastDifficulty: 'blackDiamond' })).difficulty).toBe('medium');
    expect(
      startingPick(record({ lastDifficulty: 'blackDiamond', summitsBy: { hard: 2 } })).difficulty,
    ).toBe('blackDiamond');
  });

  it('remembers the level and length; Hard and Black Diamond keep the last length picked', () => {
    const pass = normalizePass({ id: 'p_1', name: 'Wyatt', record: {} })!;
    expect(pass.record).toMatchObject({ lastDifficulty: null, lastLength: null });
    const easy = setLastLevel(pass, 'easy', 'normal');
    expect(easy.record).toMatchObject({ lastDifficulty: 'easy', lastLength: 'normal' });
    const hard = setLastLevel(easy, 'hard', 'full');
    expect(hard.record).toMatchObject({ lastDifficulty: 'hard', lastLength: 'normal' });
    expect(setLastLevel(hard, 'hard', 'full')).toBe(hard);
    // Read back from storage, with the old name read as Black Diamond.
    const read = normalizePass({
      id: 'p_1',
      name: 'Wyatt',
      record: { lastDifficulty: 'nightmare', lastLength: 'sideways' },
    });
    expect(read?.record).toMatchObject({ lastDifficulty: 'blackDiamond', lastLength: null });
  });

  it('a level without a normal length is full', () => {
    expect(lengthOn('easy', 'normal')).toBe('normal');
    expect(lengthOn('medium', 'full')).toBe('full');
    expect(lengthOn('hard', 'normal')).toBe('full');
    expect(lengthOn('blackDiamond', 'normal')).toBe('full');
  });

  it('the end screen says Black Diamond is open after the first summit on Hard only', () => {
    expect(opensBlackDiamond({ summit: true, difficulty: 'hard' }, 0)).toBe(true);
    expect(opensBlackDiamond({ summit: true, difficulty: 'hard' }, 1)).toBe(false);
    expect(opensBlackDiamond({ difficulty: 'hard' }, 0)).toBe(false);
    expect(opensBlackDiamond({ summit: true, difficulty: 'medium' }, 0)).toBe(false);
    expect(opensBlackDiamond({ summit: true }, 0)).toBe(false);
  });
});

describe('the trail map (section 5.3)', () => {
  const ids: readonly MapTrailId[] = ['easy', 'medium', 'hard'];

  it('every trail runs from the trailhead to the summit', () => {
    for (const id of ids) {
      expect(MAP_TRAILS[id][0]).toEqual(TRAILHEAD);
      expect(MAP_TRAILS[id].at(-1)).toEqual(SUMMIT);
    }
  });

  it('at normal length the start is where the trail enters Biome 2 for good', () => {
    for (const id of ['easy', 'medium'] as const) {
      const at = startIndex(id, 'normal');
      expect(at).toBe(NORMAL_START[id]);
      expect(at).toBeGreaterThan(0);
      for (const [x] of MAP_TRAILS[id].slice(at)) expect(x).toBeGreaterThan(FOREST_FROM_X);
      expect(MAP_TRAILS[id].slice(0, at).some(([x]) => x <= FOREST_FROM_X)).toBe(true);
    }
    // Full length, and Hard, start at the trailhead.
    expect(startIndex('medium', 'full')).toBe(0);
    expect(startIndex('hard', 'normal')).toBe(0);
  });

  it('Easy and Medium are smooth curves; Hard is straight runs with round hairpins', () => {
    expect(pathOf('easy')).toBe(smoothPath(MAP_TRAILS.easy));
    expect(pathOf('easy')).toContain(' C');
    expect(pathOf('hard')).toBe(roundedPath(MAP_TRAILS.hard));
    // One round corner for each point between the ends.
    expect(pathOf('hard').match(/ Q/g)).toHaveLength(MAP_TRAILS.hard.length - 2);
    expect(pathOf('hard').endsWith(`L${SUMMIT[0]},${SUMMIT[1]}`)).toBe(true);
  });

  it('the Trail map look picks the land’s picture, Painted by default', () => {
    expect(TRAIL_MAP_LOOK_SETTING.read(undefined)).toBe('painted');
    const look = LOOK_SETTINGS.find((l) => l.setting === TRAIL_MAP_LOOK_SETTING);
    expect(look?.choices.map((c) => c.label)).toEqual(['Painted', 'Bold', 'Bold color']);
    expect(trailMapImage('painted')).toMatch(/ui\/how-hard-map\.png$/);
    expect(trailMapImage('bold')).toMatch(/ui\/how-hard-map-neutral\.png$/);
    expect(trailMapImage('boldColor')).toMatch(/ui\/how-hard-map-color\.png$/);
  });
});

describe('54 §5.4: the tracker', () => {
  const none = { bestBlackDiamond: null, blackDiamondTries: 0, blackDiamondEnds: [] };
  it('reads "No tries yet" with no tries', () => {
    expect(trackerOf(none)).toEqual({ best: null, tries: 0, ends: [] });
  });

  it('shows the best try and marks where the other tries ended (none under its flag)', () => {
    const best = { climbed: 17, beaten: 3, crafted: 1, days: 9 };
    expect(
      trackerOf({
        bestBlackDiamond: best,
        blackDiamondTries: 5,
        blackDiamondEnds: [9, 17, 12, 17],
      }),
    ).toEqual({ best, tries: 5, ends: [9, 12] });
  });
});
