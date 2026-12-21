/**
 * Golden and prismatic caps (55-medium-fixes-caps-and-the-shop.md, sections 9,
 * 21 and 23): each level, length and grade's payout, abandoned by share,
 * Black Diamond's golden and prismatic caps, none for the tutorial and the
 * Gallery, the welcome gift on new passes only, and the pass's version 2.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { TREES_BY_HIKER } from '../content/trails/trees';
import { createGame, type GameState } from '../engine';
import { trailLength } from '../engine/score';
import { fixtureGame, trailGame } from '../engine/test/fixtures';
import { createGameStore } from './gameStore';
import { capsEarned, earnCaps, earnInputOf, readHow, type EarnInput } from './goldenCaps';
import {
  bestTierOf,
  emptyPassList,
  makePass,
  normalizePass,
  PASS_VERSION,
  PASSES_KEY,
  readPasses,
  recordEnd,
  recordStart,
  writePasses,
  type PassList,
  type TrailPass,
} from './passes';
import { settleStamps } from './stamps';
import { createPassStore } from './passStore';
import { readPastHikes } from './pastHikes';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-08T15:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

function newPass(list = emptyPassList(), name = 'Wyatt') {
  const out = makePass(list, { name, color: 'blue', favorite: 'finn' }, { now: NOW, rand });
  if (!out.ok) throw new Error(out.error);
  return out;
}

const summit = (over: Partial<EarnInput>): EarnInput => ({
  level: 'medium',
  length: 'normal',
  summit: true,
  grade: 'B',
  climbed: 14,
  of: 14,
  newBest: false,
  ...over,
});

const GRADES = ['F', 'D', 'C', 'B', 'A', 'A+', 'P', 'P+'];

describe('55 §9.1: a summit pays the level’s base × the grade', () => {
  it('Medium at normal length: A is 50 (a golden key), P is 70', () => {
    expect(GRADES.map((grade) => capsEarned(summit({ grade })).gold)).toEqual([
      16, 24, 32, 40, 50, 60, 70, 80,
    ]);
    expect(capsEarned(summit({ grade: 'A' }))).toEqual({
      gold: 50,
      prism: 0,
      how: { kind: 'summit', level: 'medium', base: 40, grade: 'A', times: 1.25 },
    });
  });

  it('each level and length has its base, rounded', () => {
    const at = (level: EarnInput['level'], length: EarnInput['length'], grade: string) =>
      capsEarned(summit({ level, length, grade })).gold;
    expect(at('easy', 'normal', 'B')).toBe(25);
    expect(at('easy', 'normal', 'A')).toBe(31); // 31.25
    expect(at('easy', 'full', 'B')).toBe(38);
    expect(at('easy', 'full', 'P')).toBe(67); // 66.5
    expect(at('medium', 'full', 'B')).toBe(60);
    expect(at('medium', 'full', 'P+')).toBe(120);
    expect(at('hard', 'full', 'B')).toBe(80);
    expect(at('hard', 'full', 'A')).toBe(100);
    // Hard is always full; a normal one pays the same.
    expect(at('hard', 'normal', 'A')).toBe(100);
  });
});

describe('55 §9.1: an abandoned hike pays by how far it got', () => {
  it('the base × [0.5] × the share of the trail climbed, rounded', () => {
    const half = capsEarned(summit({ summit: false, grade: 'F', climbed: 7, of: 14 }));
    expect(half).toEqual({ gold: 10, prism: 0, how: { kind: 'abandoned', share: 0.5 } });
    expect(capsEarned(summit({ summit: false, climbed: 14, of: 14 })).gold).toBe(20);
    expect(capsEarned(summit({ summit: false, length: 'full', climbed: 7, of: 21 })).gold).toBe(10);
  });

  it('at least [1], even from the trailhead', () => {
    expect(capsEarned(summit({ summit: false, climbed: 0, of: 14 })).gold).toBe(1);
    expect(capsEarned(summit({ summit: false, level: 'easy', climbed: 0, of: 0 })).gold).toBe(1);
  });
});

describe('55 §9.1: Black Diamond pays by rows, and prismatic caps', () => {
  const bd = (climbed: number, over: Partial<EarnInput> = {}) =>
    capsEarned({ ...summit({ level: 'blackDiamond', length: 'full', climbed, of: 24 }), ...over });

  it('17 rows pays 51 golden and 3 prismatic, plus 1 for a new best', () => {
    expect(bd(17, { summit: false })).toMatchObject({ gold: 51, prism: 3 });
    expect(bd(17, { summit: false, newBest: true })).toMatchObject({ gold: 51, prism: 4 });
  });

  it('a summit (24 rows) pays 72 golden, and +3 prismatic for it', () => {
    expect(bd(24, { summit: true })).toEqual({
      gold: 72,
      prism: 4 + 3,
      how: { kind: 'blackDiamond', rows: 24, summit: true, newBest: false },
    });
    expect(bd(24, { summit: true, newBest: true }).prism).toBe(8);
  });

  it('the grade doesn’t matter, and under 5 rows pays no prismatic caps', () => {
    expect(bd(4, { summit: false, grade: 'P+' })).toMatchObject({ gold: 12, prism: 0 });
    expect(bd(0, { summit: false })).toMatchObject({ gold: 0, prism: 0 });
  });
});

describe('55 §9: paying a pass', () => {
  it('every cap goes through earnCaps, and the tutorial and the Gallery never pay', () => {
    const { pass } = newPass();
    expect(earnCaps(pass, { gold: 5, prism: 1 }, 'hike').caps).toEqual({
      gold: pass.caps.gold + 5,
      prism: 1,
    });
    expect(earnCaps(pass, { gold: 5 }, 'tutorial')).toBe(pass);
    expect(earnCaps(pass, { gold: 5 }, 'gallery')).toBe(pass);
    expect(earnCaps(pass, { gold: 0, prism: 0 }, 'hike')).toBe(pass);
  });

  it('a new pass starts with the welcome gift', () => {
    const { pass } = newPass();
    expect(BALANCE.goldenCaps.welcome).toBe(60);
    expect(pass.caps).toEqual({ gold: 60, prism: 0 });
    // A gift, not earned by playing.
    expect(pass.capsEarned).toEqual({ gold: 0, prism: 0 });
  });

  it('caps earned by playing (hikes and repeats) go on the lifetime count, spent or not', () => {
    const { pass } = newPass();
    const hiked = earnCaps(pass, { gold: 40 }, 'hike');
    const repeat = earnCaps(hiked, { gold: 10, prism: 1 }, 'repeat');
    expect(repeat.capsEarned).toEqual({ gold: 50, prism: 1 });
    const spent = { ...repeat, caps: { gold: 0, prism: 0 } };
    expect(earnCaps(spent, { gold: 5 }, 'hike').capsEarned).toEqual({ gold: 55, prism: 1 });
  });

  it('a finished hike pays once, and Past Hikes keeps what it earned', () => {
    const game = fixtureGame();
    let pass = recordStart(newPass().pass, 0, game, NOW);
    const ended = structuredClone(game);
    ended.summit = true;
    pass = recordEnd(pass, 0, ended, NOW);
    const hike = pass.record.pastHikes[0]!;
    const expected = capsEarned(earnInputOf(ended, hike));
    expect(expected.gold).toBeGreaterThan(0);
    expect(hike.earned).toEqual(expected);
    expect(pass.caps.gold).toBe(60 + expected.gold);
    expect(pass.capsEarned.gold).toBe(expected.gold);
    // Recorded once: reopening pays nothing more.
    expect(recordEnd(pass, 0, ended, NOW)).toBe(pass);
  });

  it('a Black Diamond try pays golden and prismatic caps, a first try being a new best', () => {
    const game = createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });
    const top: GameState = { ...structuredClone(game), summit: true };
    let pass = recordStart(newPass().pass, 0, game, NOW);
    pass = recordEnd(pass, 0, top, NOW);
    const rows = trailLength(top);
    const B = BALANCE.goldenCaps.blackDiamond;
    expect(pass.record.pastHikes[0]?.earned).toMatchObject({
      gold: rows * B.goldPerRow,
      prism: Math.floor(rows / B.prismEvery) + B.summit + B.newBest,
    });
    expect(pass.caps.prism).toBe(Math.floor(rows / B.prismEvery) + B.summit + B.newBest);
  });

  it('the tutorial’s sandbox never tells the pass, so it never pays', () => {
    const storage = memoryStorage();
    const passes = createPassStore({ storage, now: () => NOW, rand });
    const game = createGameStore({ storage, hooks: passes.gameHooks });
    const made = passes.make({ name: 'Wyatt', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    const ended = fixtureGame();
    ended.summit = true;
    game.play(ended);
    expect(passes.getSnapshot().list.passes[0]?.caps).toEqual({ gold: 60, prism: 0 });
    expect(passes.getSnapshot().list.passes[0]?.record.pastHikes).toEqual([]);
  });

  it('a hike’s tiers go in the pass’s best tiers (1 before any)', () => {
    const game = trailGame(['mom', 'wyatt']);
    let pass = recordStart(newPass().pass, 0, game, NOW);
    expect(bestTierOf(pass, 'mom')).toBe(1);
    const ended = structuredClone(game);
    ended.summit = true;
    // Mom learned a Tier 3 step from her first tree.
    const step = TREES_BY_HIKER.get('mom')?.trees[0]?.steps[2];
    expect(step?.tier).toBe(3);
    const mom = ended.hikers.find((h) => h.id === 'mom')!;
    mom.trails = { learned: [...(mom.trails?.learned ?? []), step!.id] };
    pass = recordEnd(pass, 0, ended, NOW);
    const kept = pass.record.pastHikes[0]?.party;
    expect(kept?.find((p) => p.id === 'mom')?.tier).toBe(3);
    expect(kept?.find((p) => p.id === 'wyatt')?.tier).toBe(1);
    expect(bestTierOf(pass, 'mom')).toBe(3);
    expect(bestTierOf(pass, 'nobody')).toBe(1);
    // A later hike at a lower tier doesn't lower it.
    pass = recordEnd(
      recordStart(pass, 1, game, NOW),
      1,
      { ...structuredClone(game), summit: true },
      NOW,
    );
    expect(bestTierOf(pass, 'mom')).toBe(3);
  });
});

describe('55 §21: the pass’s version 2', () => {
  it('a version 1 list is read and filled in: caps kept, nothing else, flags planted, no gift', () => {
    const { pass } = newPass();
    const v1 = JSON.parse(JSON.stringify(pass)) as Record<string, unknown>;
    for (const k of [
      'capsEarned',
      'keys',
      'art',
      'cosmetics',
      'style',
      'unopened',
      'repeats',
      'packsOpened',
    ]) {
      delete v1[k];
    }
    v1.caps = { gold: 0, prism: 0 };
    delete (v1.record as Record<string, unknown>).bestTier;
    const storage = memoryStorage({
      [PASSES_KEY]: JSON.stringify({ passVersion: 1, passes: [v1], last: pass.id }),
    });
    const read = readPasses(storage, NOW);
    expect(read.broken).toBe(false);
    expect(read.list.passVersion).toBe(PASS_VERSION);
    // 3 since Black Diamond's new trail (56, section 17.2); 4 since the unlocks (58, section 23);
    // 5 since cashing in and Black Diamond's areas (59, section 21); 6 since the stamps (74, 3.5).
    expect(PASS_VERSION).toBe(6);
    const p = read.list.passes[0]!;
    expect(p.caps).toEqual({ gold: 0, prism: 0 });
    expect(p).toMatchObject({
      capsEarned: { gold: 0, prism: 0 },
      keys: { gold: 0, prism: 0 },
      art: { owned: {}, shown: {}, bought: {} },
      cosmetics: [],
      style: { hats: {}, plantFlags: true, colors: ['orange', 'blue', 'yellow', 'purple'] },
      unopened: [],
      repeats: {},
      packsOpened: 0,
    });
    expect(p.record.bestTier).toEqual({});
    expect(read.list.last).toBe(pass.id);
  });

  it('round-trips with everything set', () => {
    const { pass } = newPass();
    // Its stamps already earned from its caps and cards (74, section 3.5).
    const full: TrailPass = settleStamps({
      ...pass,
      caps: { gold: 140, prism: 6 },
      capsEarned: { gold: 612, prism: 9 },
      keys: { gold: 2, prism: 1 },
      art: {
        owned: { mom: ['gold', 'prism'], finn: ['gold'] },
        shown: { mom: 'prism' },
        bought: { mom: { gold: '2026-12-08', prism: '2026-12-09' }, finn: { gold: '2026-12-08' } },
      },
      cosmetics: ['hat:pirate', 'flag:jollyRoger', 'table:futuristic', 'color:pink'],
      style: {
        hats: { pearl: { head: 'hat:pirate' }, finn: { face: 'hat:sunglasses' } },
        flag: 'flag:jollyRoger',
        plantFlags: false,
        table: 'table:futuristic',
        colors: ['pink', 'blue', 'orange', 'purple'],
        device: 'device:safetyOrange',
        cover: 'cover:night',
      },
      unopened: [
        { pack: 'randomHiker' },
        {
          pack: 'randomFamily',
          draw: { type: 'family:leichty', cards: ['mom'], counted: ['mom'] },
        },
        { pack: 'boosterBox', inside: ['randomClass', 'randomClass', 'randomFamily'] },
      ],
      repeats: { mom: 2, finn: 1 },
      packsOpened: 7,
      record: { ...pass.record, bestTier: { mom: 3, finn: 2 } },
    });
    const list: PassList = { ...emptyPassList(), passes: [full], last: full.id };
    const storage = memoryStorage();
    expect(writePasses(storage, list)).toBe(true);
    expect(readPasses(storage, NOW).list).toEqual(list);
    expect(normalizePass(JSON.parse(JSON.stringify(full)))).toEqual(full);
  });

  it('reads leniently: a version shows only if owned, and bad values go', () => {
    const { pass } = newPass();
    const p = normalizePass({
      ...JSON.parse(JSON.stringify(pass)),
      keys: { gold: -3, prism: 'x' },
      art: { owned: { mom: ['gold', 'shiny'] }, shown: { mom: 'prism', finn: 'gold' }, bought: 4 },
      repeats: { mom: 2.4, finn: -1, ellie: 'two' },
      packsOpened: -2,
      unopened: [{ pack: 'random' }, { pack: 'boosterSet', inside: ['mega', 'randomHiker', 'x'] }],
      style: { hats: { mom: { head: 5 } }, plantFlags: 'no', ring: 3 },
      record: { ...pass.record, bestTier: { mom: 9, finn: 0, gdog: 'x' } },
    })!;
    expect(p.keys).toEqual({ gold: 0, prism: 0 });
    expect(p.art).toEqual({ owned: { mom: ['gold'] }, shown: {}, bought: {} });
    expect(p.repeats).toEqual({ mom: 2 });
    expect(p.packsOpened).toBe(0);
    expect(p.unopened).toEqual([{ pack: 'boosterSet', inside: ['mega', 'randomHiker'] }]);
    expect(p.style).toEqual({
      hats: {},
      plantFlags: true,
      colors: ['orange', 'blue', 'yellow', 'purple'],
    });
    expect(p.record.bestTier).toEqual({ mom: 4, finn: 1 });
  });

  it('Past Hikes keep what a hike earned, and older ones have none', () => {
    const kept = readPastHikes([
      {
        seed: 4,
        earned: {
          gold: 50,
          prism: 0,
          how: { kind: 'summit', level: 'medium', base: 40, grade: 'A', times: 1.25 },
        },
        party: [{ id: 'mom', tier: 3 }],
      },
      { seed: 5 },
      { seed: 6, earned: { gold: 9 } },
    ]);
    expect(kept[0]?.earned).toMatchObject({ gold: 50, prism: 0, how: { kind: 'summit' } });
    expect(kept[0]?.party[0]?.tier).toBe(3);
    expect(kept[1]?.earned).toBeUndefined();
    expect(kept[2]?.earned).toBeUndefined();
    expect(readHow({ kind: 'abandoned', share: 2 })).toEqual({ kind: 'abandoned', share: 1 });
    expect(readHow({ kind: 'other' })).toBeNull();
  });
});
