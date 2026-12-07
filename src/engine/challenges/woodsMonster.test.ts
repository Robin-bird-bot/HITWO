/**
 * The Woods Monster (53-dec-7-fixes-games-and-dodge-weather.md, section 17):
 * a rare surprise in place of a challenge nobody has seen, [4%] by day and
 * [12%] at night, at most once per biome, one tier higher (at most V), with
 * the replaced card's punishment at his tier. Seeded by the tile.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS, CHALLENGES } from '../../content/challenges';
import { WOODS_MONSTER_ID } from '../../content/minigameChallenges';
import { createGame } from '../newGame';
import { deserialize, serialize } from '../save';
import { fixtureGame, fixtureHiker, hiker, place, run } from '../test/fixtures';
import type { GameState, SpecialSpace } from '../types';
import { openMinigameCard } from './minigame';
import { playable } from './pick';
import { revealTile } from './reveal';
import { rangeAt } from './rolls';
import type { ChallengeDef } from './types';
import { monsterChance, monsterRoll, monsterTier, monsterWaits } from './woodsMonster';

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
  }: { cardId?: string; shownTier?: number; night?: boolean; force?: boolean } = {},
): GameState {
  const s = fixtureGame({ seed, challenges: true });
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
    expect(monsterChance({ phase: 'morning' })).toBe(0.04);
    expect(monsterChance({ phase: 'afternoon' })).toBe(0.04);
    expect(monsterChance({ phase: 'night' })).toBe(0.12);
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
    expect(day.section.monsterMet).toBeUndefined();
    const night = land(game(NIGHT_ONLY, { night: true }));
    expect(night.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(night.section.monsterMet).toBe(true);
  });

  it('a tile under both has him by day too; one over both never does', () => {
    expect(land(game(ALWAYS)).challenge?.cardId).toBe(WOODS_MONSTER_ID);
    const never = seedWhere((l) => l >= WM.chance.night);
    expect(land(game(never, { night: true })).challenge?.cardId).toBe('bee-attack');
  });
});

describe('53 section 17: at most once per biome', () => {
  it('after he comes, another tile under the odds opens its own card', () => {
    let s = land(game(BOTH));
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(s.section.monsterMet).toBe(true);
    s = passAll(s);
    expect(s.challenge).toBeUndefined();
    land(s, 'M');
    expect(s.challenge?.cardId).toBe('bee-attack');
  });

  it('the flag is the section’s, so a new biome starts without it', () => {
    const hikers = ['finn', 'mom'].map((id) => fixtureHiker(id));
    expect(createGame({ seed: 3, hikers, startingResources: false }).section.monsterMet).toBe(
      undefined,
    );
    const met = land(game(ALWAYS));
    const next = { ...met, section: { ...game(BOTH).section } };
    expect(next.section.monsterMet).toBeUndefined();
  });

  it('the debug panel’s push brings him even after he came', () => {
    let s = passAll(land(game(BOTH)));
    s = run(s, { type: 'debug', op: { kind: 'forceMonster', on: true } });
    land(s, 'M');
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    expect(s.debugMonster).toBeUndefined();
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
    const without = land(game(NIGHT_ONLY));
    const withHim = land(game(NIGHT_ONLY, { force: true }));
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

  it('opportunities, Mystery, extreme and Choice spaces', () => {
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
    // An opportunity card on a plain tile, and a plain tile that holds opportunities.
    expect(forced(() => {}, 'mysterious-berries').challenge?.cardId).toBe('mysterious-berries');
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
    expect(monsterWaits(s, tile, CARDS['bee-attack']!)).toBe(true);
    expect(monsterWaits(s, tile, CARDS['bee-attack']!, 'squirrel-attack')).toBe(false);
    expect(monsterWaits(s, tile, CARDS[WOODS_MONSTER_ID]!)).toBe(false);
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
    expect(s.section.monsterMet).toBe(true);
  });
});
