/** Pair tiles (docs/design/89-co-op-games.md, sections 1 and 13). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { COOP_CARDS, PAIR_CARDS } from '../../content/coopCards';
import { createGame } from '../newGame';
import { done, end, game, plan, play } from '../online/testing';
import { cratesOf } from '../online/windows';
import { seedRng } from '../rng';
import { deserialize, serialize } from '../save';
import { COOP_PLAYERS, fixtureHiker, ONLINE_PLAYERS } from '../test/fixtures';
import type { GameState, SpecialSpace, Tile } from '../types';
import { pairOn, placePairs } from './pairs';
import type { ChallengeDef } from './types';

/** Nine cards to stand in for the co-op games', so these don't wait for them. */
const STAND_INS = ['bee-attack', 'rock-climb', 'whaccoon', 'thin-ice', 'safari', 'logjam']
  .map((id) => CARDS[id])
  .filter((c): c is ChallengeDef => c?.kind === 'challenge');

const HIKERS = ['finn', 'mom'].map((id) => fixtureHiker(id));
const online = (seed: number): GameState =>
  createGame({
    seed,
    hikers: HIKERS.map((h, i) => ({ ...h, player: i as 0 | 1 })),
    startingResources: false,
    coop: {
      players: structuredClone(ONLINE_PLAYERS.slice(0, 2)) as never,
      order: 'normal',
      mode: 'online',
    },
  });
const challenges = (s: GameState): Tile[] =>
  Object.values(s.section.tiles).filter(
    (t) => t.revealedCard && CARDS[t.revealedCard.cardId]?.kind === 'challenge',
  );
/** The section's challenge tiles, paired afresh with the stand-ins. */
function paired(seed: number, cards = STAND_INS) {
  const s = online(seed);
  const tiles = challenges(s);
  for (const t of tiles) delete t.together;
  placePairs(s, seedRng(seed), tiles, cards);
  return { s, tiles, pairs: tiles.filter((t) => t.together) };
}

describe('89 section 1: placing pair tiles', () => {
  it('about one challenge tile in three, as far as the games go round', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { tiles, pairs } = paired(seed);
      const can = tiles.filter((t) => t.special === null || t.special === 'challenge').length;
      const want = Math.round(tiles.length * BALANCE.coopGames.pairs.share);
      expect(pairs.length).toBe(Math.min(want, can, STAND_INS.length));
    }
  });

  it('never a Choice or Extreme space, an opportunity or a trial', () => {
    const specials = new Set<SpecialSpace | null>();
    for (let seed = 1; seed <= 40; seed++) {
      for (const t of paired(seed).pairs) {
        specials.add(t.special);
        expect(CARDS[t.revealedCard!.cardId]!.kind).toBe('challenge');
        expect(t.revealedCard!.alternative).toBeUndefined();
      }
    }
    expect([...specials].filter((x) => x !== null && x !== 'challenge')).toEqual([]);
  });

  it('each co-op game is on one tile a section at most', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const ids = paired(seed).pairs.map((t) => t.together!.cardId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('two are joined by a trail line only when no other tile will do', () => {
    let joined = 0;
    let all = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { s, pairs } = paired(seed);
      const on = new Set(pairs.map((t) => t.id));
      joined += s.section.lines.filter((l) => on.has(l.a) && on.has(l.b)).length;
      all += pairs.length;
    }
    expect(joined / all).toBeLessThan(0.15);
  });

  it('TLC Needed has a tile of its own and pairs too, but never on its own tile (98, section 6.1)', () => {
    const tlc = CARDS['tlc-needed'] as ChallengeDef;
    expect(PAIR_CARDS).toContain(tlc);
    expect(COOP_CARDS).not.toContain(tlc);
    let placed = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const s = online(seed);
      const tiles = challenges(s);
      for (const t of tiles) delete t.together;
      const [first, ...rest] = tiles.filter((t) => !t.special);
      first!.revealedCard!.cardId = tlc.id;
      placePairs(s, seedRng(seed), tiles, [tlc]);
      expect(first!.together).toBeUndefined();
      placed += rest.filter((t) => t.together?.cardId === tlc.id).length;
      // Alone with its own card there's nowhere for it.
      for (const t of tiles) delete t.together;
      placePairs(s, seedRng(seed), [first!, first!, first!], [tlc]);
      expect(first!.together).toBeUndefined();
    }
    expect(placed).toBeGreaterThan(15);
  });

  it('a Custom hike that switches TLC Needed off has none on its pair tiles either', () => {
    const tlc = CARDS['tlc-needed'] as ChallengeDef;
    const s = online(2);
    s.custom = { ...s.custom, gamesOff: [tlc.id] } as never;
    const tiles = challenges(s);
    for (const t of tiles) delete t.together;
    placePairs(s, seedRng(2), tiles, [tlc]);
    expect(tiles.some((t) => t.together)).toBe(false);
  });

  it('none alone or in pass and play, and the solo cards are the same with or without them', () => {
    const alone = createGame({ seed: 4, hikers: HIKERS, startingResources: false });
    const handed = createGame({
      seed: 4,
      hikers: HIKERS.map((h, i) => ({ ...h, player: i as 0 | 1 })),
      startingResources: false,
      coop: { players: structuredClone(COOP_PLAYERS), order: 'normal' },
    });
    for (const s of [alone, handed]) {
      const before = structuredClone(s.section);
      placePairs(s, seedRng(1), challenges(s), STAND_INS);
      expect(s.section).toEqual(before);
    }
    const s = online(4);
    const cards = (g: GameState) =>
      Object.values(g.section.tiles).map((t) => [t.id, t.revealedCard?.cardId]);
    expect(cards(s)).toEqual(cards(alone));
    expect(s.rng).toEqual(alone.rng);
  });
});

/** Ana's Ash and Birch, Bo's Cedar and Dot; L holds Bee Attack, with Rock Climb for two players. */
function pairAtL(special: SpecialSpace | null = null, hidden = true): GameState {
  const s = game([0, 0, 1, 1], { seed: 3, challenges: true });
  const t = s.section.tiles.L!;
  t.revealedCard = {
    cardId: 'bee-attack',
    tier: 2,
    scale: 1,
    shownTier: 2,
    ...(hidden ? { hidden: true as const } : {}),
  };
  t.special = special;
  t.together = { cardId: 'rock-climb' };
  return s;
}

describe('89 section 1: landing on one', () => {
  it('two players’ hikers in one round play the co-op game, at the tile’s tier', () => {
    const s = play(pairAtL(), [0, plan('ash', 'L')], [1, plan('cedar', 'L')], done(0), done(1));
    expect(s.challenge).toMatchObject({
      cardId: 'rock-climb',
      hikerIds: ['ash', 'cedar'],
      tier: 2,
      shownTier: 2,
    });
    expect(s.section.tiles.L!.together).toBeUndefined();
    // One result for everyone, and the tile is done.
    const over = play(s, [
      0,
      { type: 'resolveMinigameChallenge', outcome: { passed: ['ash', 'cedar'] }, spent: [] },
    ]);
    expect(over.challenge).toBeUndefined();
    expect(pairOn(over.section.tiles.L!)).toBeUndefined();
  });

  it('everyone who lands plays it, with all their hikers', () => {
    const s = play(
      pairAtL(),
      [0, plan('ash', 'L', ['birch'])],
      [1, plan('cedar', 'L')],
      done(0),
      done(1),
    );
    expect(s.challenge!.cardId).toBe('rock-climb');
    expect([...s.challenge!.hikerIds].sort()).toEqual(['ash', 'birch', 'cedar']);
  });

  it('one player’s two hikers play the tile’s own card, and it’s done', () => {
    const s = play(pairAtL(), [0, plan('ash', 'L', ['birch'])], done(0), done(1));
    expect(s.challenge).toMatchObject({ cardId: 'bee-attack' });
    expect(s.section.tiles.L!.together).toBeUndefined();
  });

  it('a hiker from an earlier round doesn’t count', () => {
    let s = play(pairAtL(), [0, plan('ash', 'L')], done(0), done(1));
    s = play(
      s,
      [0, { type: 'resolveMinigameChallenge', outcome: { passed: ['ash'] }, spent: [] }],
      [1, plan('cedar', 'L')],
      end(0),
      done(1),
    );
    expect(s.challenge).toBeUndefined();
  });

  it('a Challenge space keeps its crates, one set each', () => {
    let s = play(
      pairAtL('challenge'),
      [0, plan('ash', 'L')],
      [1, plan('cedar', 'L')],
      done(0),
      done(1),
    );
    expect(s.challenge).toMatchObject({ cardId: 'rock-climb' });
    s = play(s, [
      0,
      { type: 'resolveMinigameChallenge', outcome: { passed: ['ash', 'cedar'] }, spent: [] },
    ]);
    expect(cratesOf(s, 0)!.pickers).toEqual(['ash']);
    expect(cratesOf(s, 1)!.pickers).toEqual(['cedar']);
  });

  it('a save keeps the pair', () => {
    const s = pairAtL();
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.section.tiles.L!.together).toEqual({ cardId: 'rock-climb' });
  });

  it('a burned tile has no pair left', () => {
    const s = pairAtL();
    s.section.tiles.L!.quiet = true;
    expect(pairOn(s.section.tiles.L!)).toBeUndefined();
  });
});
