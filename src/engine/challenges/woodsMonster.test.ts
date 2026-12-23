/**
 * The Woods Monster (53-dec-7-fixes-games-and-dodge-weather.md, section 17):
 * a rare surprise in place of a challenge nobody has seen, [4%] by day and
 * [12%] at night, more as Abundance runs low, one tier higher (at most V),
 * with the replaced card's punishment at his tier. Seeded by the tile. Then
 * he rests [3] days, and with Abundance high he gives a gift instead
 * (84-woods-monster-entrance-gift-and-song.md; its own tests are in
 * `woodsMonsterGift.test.ts`).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS, CHALLENGES } from '../../content/challenges';
import { WOODS_MONSTER_GIFT_ID, WOODS_MONSTER_ID } from '../../content/minigameChallenges';
import { createGame } from '../newGame';
import { deserialize, serialize } from '../save';
import { fixtureGame, fixtureHiker, hiker, place, run } from '../test/fixtures';
import type { GameState, SpecialSpace } from '../types';
import { openMinigameCard } from './minigame';
import { playable } from './pick';
import { revealTile } from './reveal';
import { rangeAt } from './rolls';
import type { ChallengeDef } from './types';
import {
  abundanceTimes,
  giftChance,
  monsterChance,
  monsterClock,
  monsterRoll,
  monsterTier,
  monsterWaits,
} from './woodsMonster';

const WM = BALANCE.woodsMonster;
const roll = (seed: number, tileId = 'L') => monsterRoll({ seed, sectionIndex: 0 }, tileId);

/** The first seed whose rolls pass the test (the fixture trail's L and M). */
function seedWhere(ok: (l: number, m: number) => boolean): number {
  for (let seed = 1; seed < 50000; seed++) if (ok(roll(seed), roll(seed, 'M'))) return seed;
  throw new Error('no seed');
}
/** L's roll is under the day's chance: he's there by day and at night. */
const ALWAYS = seedWhere((l) => l < WM.chance.day);
/** L's roll is between the two: only at night. */
const NIGHT_ONLY = seedWhere((l) => l >= WM.chance.day && l < WM.chance.night);
/** Both L's and M's rolls are under the day's chance. */
const BOTH = seedWhere((l, m) => l < WM.chance.day && m < WM.chance.day);

/**
 * Ash and Birch on the trailhead; L (and M) hold this card, placed with the
 * pool and not shown. Landing there opens it.
 */
function game(
  seed: number,
  {
    cardId = 'bee-attack',
    shownTier = 2,
    night = false,
    force = false,
    abundance = 10,
  }: {
    cardId?: string;
    shownTier?: number;
    night?: boolean;
    force?: boolean;
    abundance?: number;
  } = {},
): GameState {
  const s = fixtureGame({ seed, challenges: true });
  s.abundance = abundance;
  if (night) s.phase = 'night';
  if (force) s.debugMonster = true;
  const { tier, scale } = playable(shownTier);
  for (const id of ['L', 'M']) {
    s.section.tiles[id]!.revealedCard = { cardId, tier, scale, shownTier, hidden: true };
  }
  return s;
}

/** Ash and Birch land on a tile. */
function land(s: GameState, tileId = 'L'): GameState {
  for (const id of ['ash', 'birch']) {
    place(s, id, tileId, { energy: 8, appetite: 8, morale: 8 });
    hiker(s, id).cameFrom = 'T';
  }
  revealTile(s, tileId, ['ash', 'birch']);
  return s;
}

/** Everyone on the tile passes the open challenge. */
const passAll = (s: GameState) =>
  run(s, {
    type: 'resolveMinigameChallenge',
    outcome: { passed: [...s.challenge!.hikerIds] },
    spent: [],
  });

describe('53 section 17: how rare', () => {
  it('[4%] by day and [12%] at night, in one place', () => {
    expect(WM.chance).toEqual({ day: 0.04, night: 0.12 });
    expect(monsterChance({ phase: 'morning', abundance: 10 })).toBe(0.04);
    expect(monsterChance({ phase: 'afternoon', abundance: 10 })).toBe(0.04);
    expect(monsterChance({ phase: 'night', abundance: 10 })).toBe(0.12);
  });

  it('84 §1.2: more as Abundance runs low, and never from 16 up', () => {
    const at = (abundance: number, phase: 'morning' | 'night') =>
      monsterChance({ phase, abundance });
    expect([0, 3, 5, 6, 10, 15, 16, 20].map(abundanceTimes)).toEqual([
      2.5, 1.5, 1.5, 1, 1, 1, 0, 0,
    ]);
    expect(at(0, 'morning')).toBeCloseTo(0.1);
    expect(at(3, 'morning')).toBeCloseTo(0.06);
    expect(at(15, 'morning')).toBeCloseTo(0.04);
    expect(at(0, 'night')).toBeCloseTo(0.3);
    expect(at(3, 'night')).toBeCloseTo(0.18);
    expect(at(15, 'night')).toBeCloseTo(0.12);
    expect(at(16, 'night')).toBe(0);
    // Part points count down: 15.9 on the bar is still 15.
    expect(at(15.9, 'night')).toBeCloseTo(0.12);
  });

  it('84 §1.2: the level multiplies it, at most 50 %', () => {
    expect(monsterChance({ phase: 'night', abundance: 0, difficulty: 'hard' })).toBeCloseTo(0.45);
    expect(monsterChance({ phase: 'morning', abundance: 0, difficulty: 'easy' })).toBeCloseTo(0.05);
    for (const difficulty of ['easy', 'medium', 'hard', 'blackDiamond'] as const)
      for (let abundance = 0; abundance <= 20; abundance++)
        expect(monsterChance({ phase: 'night', abundance, difficulty })).toBeLessThanOrEqual(0.5);
  });

  it('84 §1.2: his gift from 16, rising evenly from [3%] to [12%] at 20', () => {
    const at = (abundance: number) => giftChance({ abundance });
    expect(at(0)).toBe(0);
    expect(at(15)).toBe(0);
    expect(at(16)).toBeCloseTo(0.03);
    expect(at(18)).toBeCloseTo(0.075);
    expect(at(20)).toBeCloseTo(0.12);
  });

  it('no challenge is his at 16 or more, whatever its roll', () => {
    expect(land(game(ALWAYS, { night: true, abundance: 16 })).challenge?.cardId).toBe('bee-attack');
    expect(land(game(ALWAYS, { night: true, abundance: 15 })).challenge?.cardId).toBe(
      WOODS_MONSTER_ID,
    );
  });

  it('each tile’s roll lands under the chance about that often', () => {
    const rolls = Array.from({ length: 20000 }, (_, i) =>
      monsterRoll({ seed: 7, sectionIndex: i % 3 }, `t${i}`),
    );
    const share = (p: number) => rolls.filter((r) => r < p).length / rolls.length;
    expect(share(WM.chance.day)).toBeGreaterThan(0.034);
    expect(share(WM.chance.day)).toBeLessThan(0.046);
    expect(share(WM.chance.night)).toBeGreaterThan(0.11);
    expect(share(WM.chance.night)).toBeLessThan(0.13);
  });

  it('a tile between the two odds has him at night only', () => {
    const day = land(game(NIGHT_ONLY));
    expect(day.challenge?.cardId).toBe('bee-attack');
    expect(day.woodsMonsterDay).toBeUndefined();
    const night = land(game(NIGHT_ONLY, { night: true }));
    expect(night.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(night.woodsMonsterDay).toBe(1);
  });

  it('a tile under both has him by day too; one over both never does', () => {
    expect(land(game(ALWAYS)).challenge?.cardId).toBe(WOODS_MONSTER_ID);
    const never = seedWhere((l) => l >= WM.chance.night);
    expect(land(game(never, { night: true })).challenge?.cardId).toBe('bee-attack');
  });
});

describe('84 section 1.4: he rests 3 days', () => {
  it('after he comes, another tile under the odds opens its own card', () => {
    let s = land(game(BOTH));
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(s.woodsMonsterDay).toBe(1);
    s = passAll(s);
    expect(s.challenge).toBeUndefined();
    land(s, 'M');
    expect(s.challenge?.cardId).toBe('bee-attack');
  });

  it('he came on day 4: nothing brings him on days 4 to 6, and day 7 can', () => {
    const on = (day: number, cardId: string, abundance: number) => {
      const s = game(ALWAYS, { cardId, night: true, abundance });
      s.woodsMonsterDay = 4;
      s.day = day;
      return land(s).challenge?.cardId;
    };
    for (const day of [4, 5, 6]) {
      expect(on(day, 'bee-attack', 0), `day ${day}`).toBe('bee-attack');
      expect(on(day, 'nap-time', 20), `day ${day}`).toBe('nap-time');
    }
    expect(on(7, 'bee-attack', 0)).toBe(WOODS_MONSTER_ID);
    expect(on(7, 'nap-time', 20)).toBe(WOODS_MONSTER_GIFT_ID);
  });

  it('his rest is the hike’s: a new biome doesn’t bring him back sooner', () => {
    const s = game(ALWAYS);
    s.woodsMonsterDay = 1;
    s.sectionIndex = 0;
    s.day = 2;
    expect(land(s).challenge?.cardId).toBe('bee-attack');
  });

  it('the debug panel’s push brings him even while he rests', () => {
    let s = passAll(land(game(BOTH)));
    s = run(s, { type: 'debug', op: { kind: 'forceMonster', on: true } });
    land(s, 'M');
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(s.debugMonster).toBeUndefined();
  });
});

describe('84 section 3: his Dodge is the whole party’s', () => {
  /** Cedar and Finn hike elsewhere: he comes for them too. */
  const met = (change: (s: GameState) => void = () => {}, abundance = 6) => {
    const s = game(ALWAYS, { abundance });
    change(s);
    return land(s);
  };
  const everyone = (s: GameState) => s.hikers.filter((h) => h.status === 'active').map((h) => h.id);
  const failAll = (s: GameState) =>
    run(s, { type: 'resolveMinigameChallenge', outcome: { passed: [] }, spent: [] });

  it('every active hiker plays, wherever they are; one who passed out doesn’t', () => {
    const s = met();
    expect(s.challenge!.hikerIds).toEqual(everyone(s));
    expect(s.challenge!.hikerIds.length).toBeGreaterThan(2);
    const other = s.hikers.find((h) => !['ash', 'birch'].includes(h.id))!.id;
    const without = met((g) => (hiker(g, other).status = 'passedOut'));
    expect(without.challenge!.hikerIds).not.toContain(other);
  });

  it('he stays [1.5]× as long with no Abundance, falling evenly to [1]× at 15', () => {
    expect(monsterClock(0)).toBe(1.5);
    expect(monsterClock(6)).toBeCloseTo(1.3);
    expect(monsterClock(7.5)).toBeCloseTo(1.25);
    expect(monsterClock(15)).toBe(1);
    expect(monsterClock(20)).toBe(1);
  });

  it('+4 Abundance for each hiker who fails, and the log keeps the card he took', () => {
    const s = met();
    const ids = s.challenge!.hikerIds;
    const after = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ids.slice(2) },
      spent: [],
    });
    expect(after.abundance).toBe(6 + 2 * WM.perFail);
    expect(after.log.find((e) => e.kind === 'monsterTook')).toMatchObject({
      replaced: { cardId: 'bee-attack', tier: 2 },
      failed: ids.slice(0, 2).map((hikerId) => ({ hikerId, abundance: 4 })),
      from: 6,
      to: 14,
    });
    expect(after.challenge).toBeUndefined();
  });

  it('never past the top of the bar', () => {
    const s = met(undefined, 15);
    const after = failAll(s);
    expect(after.abundance).toBe(BALANCE.abundance.max);
    const took = after.log.find((e) => e.kind === 'monsterTook')!;
    if (took.kind !== 'monsterTook') throw new Error();
    expect(took.failed.map((f) => f.abundance)).toEqual(
      took.failed.map((_, i) => (i === 0 ? 4 : i === 1 ? 1 : 0)),
    );
    expect(took.to).toBe(20);
  });

  it('nobody failing leaves the Abundance alone', () => {
    const after = passAll(met());
    expect(after.abundance).toBe(6);
    expect(after.log.find((e) => e.kind === 'monsterTook')).toMatchObject({ failed: [], to: 6 });
  });
});

describe('53 section 17: one tier higher, at most V', () => {
  it('his tier is the card’s plus [1], capped at V', () => {
    expect(WM.tierUp).toBe(1);
    expect([1, 2, 3, 4, 5].map(monsterTier)).toEqual([2, 3, 4, 5, 5]);
  });

  it('opens at the tier above the card, keeping the card he replaced', () => {
    for (const [from, to] of [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 5],
    ] as const) {
      const s = land(game(ALWAYS, { shownTier: from }));
      const open = s.challenge!;
      expect(open.cardId).toBe(WOODS_MONSTER_ID);
      expect(open.shownTier ?? open.tier).toBe(to);
      expect({ tier: open.tier, scale: open.scale }).toEqual({
        tier: playable(to).tier,
        scale: playable(to).scale,
      });
      expect(open.replaced).toEqual({ cardId: 'bee-attack', tier: from });
      expect(s.log.at(-1)).toMatchObject({
        kind: 'challengeOpened',
        cardId: WOODS_MONSTER_ID,
        tier: to,
        replaced: { cardId: 'bee-attack', tier: from },
      });
    }
  });

  it('keeps the replaced card’s version for its name', () => {
    const s = game(ALWAYS, { cardId: 'crossing', shownTier: 1 });
    s.section.tiles.L!.revealedCard!.version = 1;
    land(s);
    expect(s.challenge?.replaced).toEqual({ cardId: 'crossing', tier: 1, version: 1 });
    expect(s.challenge?.version).toBeUndefined();
  });

  it('plays Dodge with the monster, at his tier', () => {
    const s = land(game(ALWAYS, { shownTier: 4 }));
    const card = openMinigameCard(s.challenge)!;
    expect(card.id).toBe(WOODS_MONSTER_ID);
    expect(card.minigame).toMatchObject({ game: 'dodge', settings: { animal: 'monster' } });
  });
});

describe('53 section 17: the replaced card’s punishment, at his tier', () => {
  const bear = CARDS['bear-attack'] as ChallengeDef;

  it('his card carries its punishment, numbers and From tier', () => {
    const s = land(game(ALWAYS, { cardId: 'bear-attack', shownTier: 2 }));
    const card = openMinigameCard(s.challenge)!;
    expect(card.penalty).toBe(bear.penalty);
    expect(card.penaltyText).toBe(bear.penaltyText);
    expect(card.rolls).toBe(bear.rolls);
    expect(card.tier).toBe(bear.tier);
    // Bleeding's phases roll from the punishment table at his tier (III), not the card's (II).
    const [lo, hi] = rangeAt(bear.rolls!.y!, bear.tier, 3);
    for (const id of ['ash', 'birch']) {
      const y = s.challenge!.rolls.y[id]!.y!;
      expect(y).toBeGreaterThanOrEqual(lo);
      expect(y).toBeLessThanOrEqual(hi);
    }
  });

  it('a part from Tier III on counts at his tier: Bear Attack! at II brings an injury', () => {
    // Bear Attack! itself at Tier II: Bleeding only.
    let plain = land(game(ALWAYS, { cardId: 'bear-attack', shownTier: 2 }));
    plain.challenge = { ...plain.challenge!, cardId: 'bear-attack', shownTier: 2, tier: 2 };
    delete plain.challenge.replaced;
    plain = run(plain, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['birch'] },
      spent: [],
    });
    expect(hiker(plain, 'ash').injuries).toBe(0);
    expect(hiker(plain, 'ash').conditions.some((c) => c.id === 'bleeding')).toBe(true);

    // The Woods Monster in its place, at Tier III: Bleeding and 1 injury.
    let s = land(game(ALWAYS, { cardId: 'bear-attack', shownTier: 2 }));
    expect(s.challenge?.shownTier ?? s.challenge?.tier).toBe(3);
    s = run(s, { type: 'resolveMinigameChallenge', outcome: { passed: ['birch'] }, spent: [] });
    expect(hiker(s, 'ash').injuries).toBe(1);
    expect(hiker(s, 'ash').conditions.some((c) => c.id === 'bleeding')).toBe(true);
    expect(hiker(s, 'birch').injuries).toBe(0);
    expect(s.log.find((e) => e.kind === 'challenge')).toMatchObject({
      cardId: WOODS_MONSTER_ID,
      results: [
        { hikerId: 'ash', passed: false },
        { hikerId: 'birch', passed: true },
        // The whole party plays (84, section 3.1): Cedar and Dot, off on their own, failed too.
        { hikerId: 'cedar', passed: false },
        { hikerId: 'dot', passed: false },
      ],
    });
    expect(s.challenge).toBeUndefined();
  });
});

describe('53 section 17: seeded', () => {
  it('the same seed and actions give the same result, and a reload changes nothing', () => {
    const a = land(game(ALWAYS));
    const b = land(game(ALWAYS));
    expect(a).toEqual(b);
    const before = game(NIGHT_ONLY, { night: true });
    const loaded = deserialize(serialize(before));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(land(loaded.state)).toEqual(land(before));
  });

  it('his roll is the tile’s own: it never moves the game’s stream', () => {
    // The same game with him and without (NIGHT_ONLY by day): the main stream ends the same.
    // Just Ash and Birch are hiking, so his Dodge rolls its punishment for the same two.
    const two = (s: GameState) => {
      for (const id of ['cedar', 'dot']) hiker(s, id).status = 'passedOut';
      return s;
    };
    const without = land(two(game(NIGHT_ONLY)));
    const withHim = land(two(game(NIGHT_ONLY, { force: true })));
    expect(without.challenge?.cardId).toBe('bee-attack');
    expect(withHim.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(withHim.rng).toEqual(without.rng);
    // The roll is fixed for the run, the section and the tile.
    expect(roll(ALWAYS)).toBe(roll(ALWAYS));
    expect(monsterRoll({ seed: ALWAYS, sectionIndex: 1 }, 'L')).not.toBe(roll(ALWAYS));
  });
});

describe('53 section 17: never on', () => {
  /** L made this, with the debug push on so the odds don't matter. */
  function forced(change: (s: GameState) => void, cardId = 'bee-attack'): GameState {
    const s = game(BOTH, { cardId, force: true });
    change(s);
    return land(s);
  }
  const specials: SpecialSpace[] = ['opportunity', 'mystery', 'extreme', 'choice'];

  it('a challenge on an opportunity, Mystery, extreme or Choice space', () => {
    for (const special of specials) {
      const s = forced((g) => {
        const t = g.section.tiles.L!;
        t.special = special;
        if (special === 'choice') t.revealedCard!.alternative = 'squirrel-attack';
        if (special === 'mystery') delete t.revealedCard;
      });
      expect(s.challenge?.cardId, special).not.toBe(WOODS_MONSTER_ID);
      // The push waits for a challenge he can take.
      expect(s.debugMonster, special).toBe(true);
    }
    // An opportunity he takes for his gift instead (84, section 1.1); a plain tile that holds
    // opportunities never has his Dodge.
    expect(forced(() => {}, 'mysterious-berries').challenge?.cardId).toBe(WOODS_MONSTER_GIFT_ID);
    expect(forced((g) => (g.section.tiles.L!.opportunity = true)).debugMonster).toBe(true);
  });

  it('a card the party has seen: revealed, a Binoculars guess, Goggle Maps or a Trail Sign', () => {
    const seen: [string, (s: GameState) => void][] = [
      ['revealed', (g) => delete g.section.tiles.L!.revealedCard!.hidden],
      ['binoculars', (g) => (g.section.tiles.L!.guess = ['bee-attack', 'squirrel-attack'])],
      ['goggles', (g) => (g.section.goggles = { until: 0, cause: 'Goggle Maps' })],
      [
        'trail sign',
        (g) => {
          const r = g.section.tiles.R!;
          r.special = 'trailSign';
          r.signTargets = ['L'];
          r.visited = true;
        },
      ],
    ];
    for (const [why, change] of seen) {
      const s = forced(change);
      expect(s.challenge?.cardId, why).toBe('bee-attack');
      expect(s.debugMonster, why).toBe(true);
    }
    // A Trail Sign nobody has stood on hasn't shown it.
    const unseen = forced((g) => {
      const r = g.section.tiles.R!;
      r.special = 'trailSign';
      r.signTargets = ['L'];
    });
    expect(unseen.challenge?.cardId).toBe(WOODS_MONSTER_ID);
  });

  it('a card whose punishment comes from its own game (Claude’s call)', () => {
    for (const cardId of ['squirrel-theft', 'raccoon-shuffle', 'fly-swatter', 'sketchy-bridge']) {
      expect(forced(() => {}, cardId).challenge?.cardId, cardId).toBe(cardId);
    }
  });

  it('a tile with no placed card can have him too (picked on landing)', () => {
    const s = forced((g) => delete g.section.tiles.L!.revealedCard);
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(CARDS[s.challenge!.replaced!.cardId]?.kind).toBe('challenge');
  });

  it('asks before the card leaves the tile', () => {
    const s = game(ALWAYS);
    const tile = s.section.tiles.L!;
    expect(monsterWaits(s, tile, CARDS['bee-attack']!)).toBe('dodge');
    expect(monsterWaits(s, tile, CARDS['bee-attack']!, 'squirrel-attack')).toBeUndefined();
    expect(monsterWaits(s, tile, CARDS[WOODS_MONSTER_ID]!)).toBeUndefined();
  });
});

describe('53 section 17: his card', () => {
  it('is in no pool: not in the challenge list, never placed', () => {
    expect(CHALLENGES.some((c) => c.id === WOODS_MONSTER_ID)).toBe(false);
    const hikers = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
    for (let seed = 1; seed <= 25; seed++) {
      const s = createGame({ seed, hikers, startingResources: false });
      expect(s.section.pool).not.toContain(WOODS_MONSTER_ID);
      const placed = Object.values(s.section.tiles).map((t) => t.revealedCard?.cardId);
      expect(placed).not.toContain(WOODS_MONSTER_ID);
    }
  });

  it('plays Dodge’s boss, with the words from 53-game-text', () => {
    const card = CARDS[WOODS_MONSTER_ID] as ChallengeDef;
    expect(card.kind).toBe('challenge');
    expect(card.minigame).toMatchObject({ game: 'dodge', settings: { animal: 'monster' } });
    expect(card.description).toBe(
      'Something big was waiting where the challenge should have been.',
    );
    expect(card.descriptionPlaceholder).toBeUndefined();
  });
});

describe('53 section 17: the debug panel', () => {
  it('turns the push on and off, and the monster uses it up', () => {
    let s = run(game(seedWhere((l) => l >= WM.chance.night)), {
      type: 'debug',
      op: { kind: 'forceMonster', on: true },
    });
    expect(s.debugMonster).toBe(true);
    s = run(s, { type: 'debug', op: { kind: 'forceMonster', on: false } });
    expect(s.debugMonster).toBeUndefined();
    s = run(s, { type: 'debug', op: { kind: 'forceMonster', on: true } });
    land(s);
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(s.debugMonster).toBeUndefined();
    expect(s.woodsMonsterDay).toBe(1);
  });
});
