/**
 * Stamps on the pass (74-stamps-daily-and-pass-and-play.md, section 3): the
 * order rule, feats by level, what a hike adds (Custom adds nothing, pass and
 * play splits by player, a daily reads as Medium), the backfill from Past
 * Hikes, collecting once, the pass's row, and the end-of-hike lists.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STAMP_IDS } from '../content/stamps';
import { fixtureGame } from '../engine/test/fixtures';
import { countBeaten, countStampCraft, stampCounts } from '../engine/stampCounts';
import type { GameState } from '../engine';
import { emptyPassList, makePass, type TrailPass } from './passes';
import { readPastHikes } from './pastHikes';
import {
  backfillStamps,
  collectAll,
  collectStamp,
  earnStamps,
  freshStamps,
  noAdds,
  progressOf,
  putOnPass,
  readStamps,
  rowNumber,
  seenFresh,
  settleStamps,
  shownStamps,
  STAMP_ALL,
  stampsFor,
  stampsOfPastHike,
  tierFrom,
  tierOf,
  waits,
} from './stamps';

const S = BALANCE.stamps;
const NOW = '2026-12-20T15:00:00.000Z';

function newPass(): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.4 },
  );
  if (!made.ok) throw new Error(made.error);
  return made.pass;
}

const withStamps = (p: TrailPass, over: Partial<TrailPass['stamps']>): TrailPass => ({
  ...p,
  stamps: { ...p.stamps, ...over },
});

/** A hike that reached the summit, on this level. */
function summitGame(level: GameState['difficulty'] = 'medium'): GameState {
  const g = fixtureGame();
  g.difficulty = level;
  g.summit = true;
  return g;
}

describe('the order rule (section 3.2)', () => {
  it('tiers are earned in order; a met tier above an unmet one waits', () => {
    // A Mixed Bag summit on Black Diamond (V) and one on Medium: I and II, and V waits on III and IV.
    const met = (mixedBag: boolean[]) => ({ met: { ...newPass().stamps.met, mixedBag } });
    const p = withStamps(newPass(), met([true, true, false, false, true]));
    const progress = progressOf('mixedBag', p);
    expect(progress.map((t) => t.have >= t.of)).toEqual([true, true, false, false, true]);
    expect(tierFrom(progress)).toBe(2);
    expect(waits(progress, 2, 4)).toBe(true);
    expect(settleStamps(p).stamps.tier.mixedBag).toBe(2);
    // III and IV later: III, IV and V at once.
    const more = settleStamps(withStamps(p, met([true, true, true, true, true])));
    expect(more.stamps.tier.mixedBag).toBe(5);
    expect(more.stamps.uncollected.filter((k) => k.startsWith('mixedBag'))).toEqual([
      'mixedBag:1',
      'mixedBag:2',
      'mixedBag:3',
      'mixedBag:4',
      'mixedBag:5',
    ]);
  });

  it('Master Crafter ends at 25 Tier IV items; a tier V earned before Dec 21 is kept (80, section 4)', () => {
    const at = (iv: number) =>
      settleStamps(withStamps(newPass(), { craftedByTier: [0, 0, 5, iv, 0] })).stamps.tier
        .masterCrafter;
    expect([4, 5, 10, 24, 25].map(at)).toEqual([2, 3, 4, 4, 5]);
    const had = withStamps(newPass(), {
      craftedByTier: [0, 0, 5, 9, 1],
      tier: { masterCrafter: 5 },
    });
    expect(settleStamps(had).stamps.tier.masterCrafter).toBe(5);
  });

  it('a tier is never taken back', () => {
    expect(tierFrom([{ have: 0, of: 1 }], 3)).toBe(3);
  });

  it('the "every" tiers are read from the content', () => {
    // 65 once the luck game Citro Tub went (77, section 6.1); the December 26 games add theirs (98).
    expect(STAMP_ALL.minigames).toBe(69);
    expect(STAMP_ALL.biomes).toBe(12);
    expect(progressOf('biomePassport', newPass())[4]!.of).toBe(STAMP_ALL.biomes);
    expect(progressOf('minigameMaster', newPass())[4]!.of).toBe(STAMP_ALL.minigames);
  });

  it('there are 26 stamps', () => {
    expect(STAMP_IDS).toHaveLength(26);
    for (const id of STAMP_IDS) expect(progressOf(id, newPass())).toHaveLength(5);
  });
});

describe('what a hike adds (section 3.3)', () => {
  it('Quick Feet and the ladder need their level', () => {
    const feet = (level: GameState['difficulty']) => stampsFor(summitGame(level))!.feats.quickFeet;
    // Day 1 of one biome: fast enough for every tier, so only the level decides.
    expect(feet('easy')).toEqual([true, false, false, false, false]);
    expect(feet('medium')).toEqual([true, true, true, false, false]);
    expect(feet('hard')).toEqual([true, true, true, true, true]);
    expect(stampsFor(summitGame('easy'))!.ladder).toEqual({ any: 1, medium: 0, hard: 0 });
    expect(stampsFor(summitGame('hard'))!.ladder).toEqual({ any: 1, medium: 1, hard: 1 });
  });

  it('no feats without the summit', () => {
    const g = fixtureGame();
    const adds = stampsFor(g)!;
    expect(adds.feats).toEqual({});
    expect(adds.summitHikers).toEqual([]);
  });

  it('Custom hikes and Minigame testing add nothing', () => {
    const g = summitGame();
    expect(stampsFor({ ...g, custom: {} as NonNullable<GameState['custom']> })).toBeNull();
    expect(
      stampsFor({ ...g, testing: { minigamesOnly: true } as NonNullable<GameState['testing']> }),
    ).toBeNull();
  });

  it('a daily reads as Medium (section 4.9)', () => {
    const adds = stampsFor(summitGame('hard'), { asMedium: true })!;
    expect(adds.feats.quickFeet).toEqual([true, true, true, false, false]);
  });

  it('counts go to the hike, and once to each player whose hiker did it', () => {
    const g = fixtureGame({ coop: { owners: [0, 0, 1, 1], order: 'normal' } });
    const [a, b, c] = g.hikers.map((h) => h.id);
    // Two of player 1's hikers beat one challenge: it counts once for them.
    countBeaten(g, 2, [a!, b!]);
    countBeaten(g, 3, [b!, c!]);
    countStampCraft(g, c!, { type: 'food', tier: 1, itemId: 'trailMix' });
    expect(stampCounts(g).beatenByTier).toEqual([0, 1, 1, 0, 0]);
    expect(stampsFor(g, { player: 0 })!.counts.challenger).toBe(2);
    expect(stampsFor(g, { player: 1 })!.counts.challenger).toBe(1);
    expect(stampsFor(g, { player: 0 })!.counts.campCook).toBe(0);
    expect(stampsFor(g, { player: 1 })!.counts.campCook).toBe(1);
    expect(stampsFor(g, { player: 1 })!.items).toEqual(['trailMix']);
  });
});

describe('earning, collecting and the window (sections 3.5, 3.7, 3.10)', () => {
  it('a hike’s new tiers go to fresh; progress that didn’t earn one goes to closer', () => {
    const p = newPass();
    const one = earnStamps(p, { ...noAdds(), counts: { challenger: S.challenger[0]! + 2 } });
    expect(one.stamps.fresh).toEqual([{ id: 'challenger', tier: 1 }]);
    expect(one.stamps.uncollected).toEqual(['challenger:1']);
    const two = earnStamps(seenFresh(one), { ...noAdds(), counts: { crafter: 2 } });
    expect(two.stamps.fresh).toBeUndefined();
    expect(two.stamps.closer).toEqual([{ id: 'crafter', from: 0, to: 2 }]);
    expect(seenFresh(two).stamps.closer).toBeUndefined();
  });

  it('collecting pays once, and can earn Golden Touch on the way', () => {
    const p = withStamps(
      { ...newPass(), capsEarned: { gold: S.goldenTouch[0]! - 1, prism: 0 } },
      {
        tier: { challenger: 1 },
        counts: { challenger: S.challenger[0]! },
        uncollected: ['challenger:1'],
      },
    );
    const paid = collectStamp(p, 'challenger:1');
    expect(paid.caps.gold).toBe(p.caps.gold + S.rewards[0]!.gold);
    expect(paid.capsEarned.gold).toBe(S.goldenTouch[0]);
    expect(paid.stamps.tier.goldenTouch).toBe(1);
    expect(paid.stamps.uncollected).toEqual(['goldenTouch:1']);
    expect(collectStamp(paid, 'challenger:1')).toBe(paid);
    const all = collectAll(p);
    expect(all.stamps.uncollected).toEqual([]);
    expect(all.caps.gold).toBe(p.caps.gold + 2 * S.rewards[0]!.gold);
  });

  it('a Tier V pays its prismatic caps too', () => {
    const p = withStamps(newPass(), { tier: { untouchable: 5 }, uncollected: ['untouchable:5'] });
    const paid = collectStamp(p, 'untouchable:5');
    expect(paid.caps.prism).toBe(p.caps.prism + S.rewards[4]!.prism);
    expect(S.rewards.map((r) => r.gold)).toEqual([1, 2, 3, 5, 10]);
  });
});

describe('the pass’s row (section 3.9)', () => {
  it('shows its highest 6 by default, ties in list order', () => {
    const tier = { challenger: 1, crafter: 3, overcome: 2, opportunist: 1, builder: 1 };
    const p = withStamps(newPass(), { tier: { ...tier, tailor: 1, toolmaker: 1 } });
    expect(shownStamps(p)).toEqual([
      'crafter',
      'overcome',
      'challenger',
      'opportunist',
      'toolmaker',
      'tailor',
    ]);
  });

  it('a seventh needs one taken off; unearned stamps don’t go on', () => {
    let p = withStamps(newPass(), {
      tier: { challenger: 1, crafter: 1, overcome: 1, opportunist: 1, builder: 1, tailor: 1 },
      shown: ['challenger', 'crafter', 'overcome', 'opportunist', 'builder', 'tailor'],
    });
    expect(putOnPass(p, 'goldenTouch')).toBe(p);
    p = withStamps(p, { tier: { ...p.stamps.tier, goldenTouch: 1 } });
    expect(putOnPass(p, 'goldenTouch')).toBe(p);
    expect(shownStamps(putOnPass(p, 'goldenTouch', 'crafter'))).toEqual([
      'challenger',
      'goldenTouch',
      'overcome',
      'opportunist',
      'builder',
      'tailor',
    ]);
  });
});

describe('the backfill (section 3.6)', () => {
  const hike = (over: Record<string, unknown> = {}) =>
    readPastHikes([
      {
        seed: 7,
        ended: NOW,
        difficulty: 'Medium',
        level: 'medium',
        length: 'full',
        biomes: ['meadow', 'borealForest', 'alpine'],
        reached: 3,
        day: 18,
        summit: true,
        peak: 'Mount Hood',
        look: 'alpine',
        card: {
          rows: [
            { id: 'caps', label: 'Caps', shown: '42', grade: 'A' },
            { id: 'crafted', label: 'Crafted', shown: '6 items', grade: 'B' },
            { id: 'injuries', label: 'Injuries', shown: '0', grade: 'P' },
            { id: 'level', label: 'Level', shown: 'LV 7', grade: 'A' },
            { id: 'abandoned', label: 'Abandoned', shown: '??', grade: 'P' },
          ],
          overall: 'A',
          average: 90,
          partial: false,
        },
        party: ['finn', 'mom'].map((id) => ({
          id,
          name: id,
          family: id === 'finn' ? 'dog' : 'human',
          color: '#fff',
          characterId: id,
        })),
        ...over,
      },
    ])[0]!;

  it('reads its rows’ numbers, 0 for one that doesn’t read', () => {
    const h = hike();
    expect(rowNumber(h, 'caps')).toBe(42);
    expect(rowNumber(h, 'crafted')).toBe(6);
    expect(rowNumber(h, 'level')).toBe(7);
    expect(rowNumber(h, 'abandoned')).toBe(0);
    expect(rowNumber(h, 'missing')).toBe(0);
    const adds = stampsOfPastHike(h)!;
    expect(adds.counts).toMatchObject({ crafter: 6, capCollector: 42 });
    expect(adds.bests.partyAnimal).toBe(7);
    expect(adds.summitHikers).toEqual(['finn', 'mom']);
    // 6 days a biome on Medium.
    expect(adds.feats.quickFeet).toEqual([true, true, true, false, false]);
    expect(adds.ladder).toEqual({ any: 1, medium: 1, hard: 0 });
  });

  it('a Custom hike adds nothing; a Black Diamond one can’t show it had no injuries', () => {
    expect(stampsOfPastHike(hike({ custom: { hardness: 1.2 } }))).toBeNull();
    const bd = stampsOfPastHike(
      hike({
        level: 'blackDiamond',
        card: { rows: [], overall: 'A', average: 90, partial: false },
        blackDiamond: { climbed: 24, beaten: 0, crafted: 0, of: 24 },
        trail: 2,
      }),
    )!;
    expect(bd.ladder).toEqual({ any: 0, medium: 0, hard: 0 });
    expect(bd.feats.intoTheFire).toEqual([true, true, true, true, false]);
  });

  it('works out the pass’s tiers once, uncollected, with no window', () => {
    const old: Omit<TrailPass, 'stamps'> = newPass();
    const p = backfillStamps(
      { ...old, record: { ...old.record, biomes: ['meadow', 'borealForest', 'alpine'] } },
      [hike(), hike({ seed: 8 })],
      2,
    );
    expect(tierOf(p, 'biomePassport')).toBe(1);
    expect(tierOf(p, 'notAScratch')).toBe(2);
    expect(p.stamps.byTier).toEqual([0, 0, 0, 0, 2]);
    expect(p.stamps.summitsBy).toEqual({ finn: 2, mom: 2 });
    expect(p.stamps.uncollected).toContain('biomePassport:1');
    expect(p.stamps.fresh).toBeUndefined();
  });
});

describe('reading', () => {
  it('round-trips, and drops what it doesn’t know', () => {
    const st = {
      ...freshStamps(),
      counts: { challenger: 12 },
      tier: { challenger: 1 },
      uncollected: ['challenger:1'],
      shown: ['challenger' as const],
      fresh: [{ id: 'challenger' as const, tier: 1 }],
    };
    expect(readStamps(JSON.parse(JSON.stringify(st)))).toEqual(st);
    const odd = readStamps({ counts: { nope: 3 }, uncollected: ['nope:1', 'challenger:9'] });
    expect(odd?.counts).toEqual({});
    expect(odd?.uncollected).toEqual([]);
    expect(readStamps(undefined)).toBeNull();
  });
});
