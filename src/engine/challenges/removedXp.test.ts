/**
 * Full XP when a challenge is removed or skipped
 * (59-injuries-slots-and-black-diamond.md, section 20; tests from section 23):
 * the Fire Flower, SKIP IT and Minigame Master give every active hiker the
 * pass XP (passXpPerTier × the tier), once. Stepping past one doesn't.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CHALLENGES, OPPORTUNITIES } from '../../content/challenges';
import { learnStep } from '../trails';
import { makeItem } from '../items/make';
import { seedRng } from '../rng';
import { fixtureGame, hiker, place, run, trailGame } from '../test/fixtures';
import type { Action, GameEvent, GameState } from '../types';
import { playable, spaceTier } from './pick';
import { burnedTier } from './removedXp';

const PER_TIER = BALANCE.challenges.passXpPerTier;
const xpOf = (s: GameState) => Object.fromEntries(s.hikers.map((h) => [h.id, h.xp ?? 0]));
const gained = (before: GameState, after: GameState) => {
  const was = xpOf(before);
  return Object.fromEntries(after.hikers.map((h) => [h.id, (h.xp ?? 0) - (was[h.id] ?? 0)]));
};
const partyLines = (s: GameState) =>
  s.log.filter((e): e is Extract<GameEvent, { kind: 'partyXp' }> => e.kind === 'partyXp');
const each = (s: GameState, n: number) => Object.fromEntries(s.hikers.map((h) => [h.id, n]));

/** A plain challenge card (no minigame) at a tier, face down on a tile. */
const plain = CHALLENGES.find((c) => !c.minigame && !c.gates?.length && !c.who)!;
const minigameCard = CHALLENGES.find((c) => !!c.minigame && c.nodes === 'any' && !c.gates?.length)!;

describe('the Fire Flower burns away a challenge: everyone gains its XP', () => {
  const burn = (s: GameState, tileId = 'L'): Action => {
    const item = makeItem(s, 'fireFlower', { quality: 3 });
    hiker(s, 'ash').inventory.bag.push(item);
    return { type: 'useItem', hikerId: 'ash', itemUid: item.uid, targetId: 'ash', choice: tileId };
  };

  it('a card already there: its tier, for every active hiker, with the party’s line', () => {
    const s = fixtureGame({ seed: 3, challenges: true });
    s.section.tiles.L!.revealedCard = { cardId: plain.id, tier: 2, scale: 1, hidden: true };
    hiker(s, 'dot').status = 'passedOut';
    const after = run(s, burn(s));
    expect(gained(s, after)).toEqual({ ...each(s, PER_TIER * 2), dot: 0 });
    expect(partyLines(after)).toEqual([
      expect.objectContaining({ how: 'burned', xp: PER_TIER * 2, hikerId: 'ash' }),
    ]);
  });

  it('no card picked yet: the tier the space would pick at', () => {
    const s = fixtureGame({ seed: 3, challenges: true });
    const tier = playable(spaceTier(s, s.section.tiles.L!)).tier;
    expect(burnedTier(s, s.section.tiles.L!)).toBe(tier);
    const after = run(s, burn(s));
    expect(gained(s, after)).toEqual(each(s, PER_TIER * tier));
  });

  it('nothing for a tile with no challenge: an opportunity, or a quiet tile', () => {
    const s = fixtureGame({ seed: 3, challenges: true });
    s.section.tiles.L!.revealedCard = {
      cardId: OPPORTUNITIES[0]!.id,
      tier: 1,
      scale: 1,
      hidden: true,
    };
    expect(burnedTier(s, s.section.tiles.L!)).toBeUndefined();
    const quiet = fixtureGame({ seed: 3, challenges: true });
    quiet.section.tiles.L!.quiet = true;
    expect(burnedTier(quiet, quiet.section.tiles.L!)).toBeUndefined();
    const after = run(s, burn(s));
    expect(gained(s, after)).toEqual(each(s, 0));
    expect(partyLines(after)).toEqual([]);
  });
});

describe('SKIP IT and Minigame Master: the whole party, once', () => {
  /** Ash and Birch on L, with a minigame challenge open there at a tier. */
  function opened(cardId: string, tier: number): GameState {
    const s = fixtureGame({ seed: 3, challenges: true });
    for (const id of ['ash', 'birch']) {
      place(s, id, 'L');
      hiker(s, id).cameFrom = 'T';
    }
    return run(s, {
      type: 'debug',
      op: { kind: 'openChallenge', cardId, tileId: 'L', tier },
    });
  }

  it('SKIP IT: every active hiker gains the pass XP, not twice for those there', () => {
    const s = opened('gun-bear-attack', 3);
    const tier = s.challenge!.tier;
    const after = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: [], skipped: true },
      spent: [],
    });
    expect(gained(s, after)).toEqual(each(s, PER_TIER * tier));
    expect(partyLines(after)).toEqual([
      expect.objectContaining({ how: 'skipped', xp: PER_TIER * tier }),
    ]);
  });

  it('played and passed: only the hikers there gain it, as before', () => {
    const s = opened('bee-attack', 1);
    const after = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash', 'birch'] },
      spent: [],
    });
    expect(gained(s, after)).toEqual({ ...each(s, 0), ash: PER_TIER, birch: PER_TIER });
    expect(partyLines(after)).toEqual([]);
  });

  it('Minigame Master: everyone gains it, once, with the party’s line', () => {
    let s = trailGame(['wyatt', 'finn', 'ellie', 'pearl'], { challenges: true });
    for (const id of ['wyatt-daredevil-t1', 'wyatt-daredevil-t2', 'wyatt-daredevil-t3']) {
      learnStep(s, hiker(s, 'wyatt'), id);
    }
    hiker(s, 'wyatt').stats.energy = 10;
    s = run(s, { type: 'toggleTrait', hikerId: 'wyatt', traitId: 'wyatt-daredevil-t3' });
    const before = s;
    s = run(s, {
      type: 'debug',
      op: { kind: 'openChallenge', cardId: minigameCard.id, tileId: hiker(s, 'wyatt').tileId },
    });
    expect(s.challenge).toBeUndefined();
    const g = gained(before, s);
    for (const h of s.hikers) expect(g[h.id], h.id).toBeGreaterThanOrEqual(PER_TIER);
    // Once: what each gained is the pass XP with that hiker's own bonuses, not double.
    for (const h of s.hikers) expect(g[h.id], h.id).toBeLessThan(PER_TIER * 2);
    expect(partyLines(s)).toEqual([expect.objectContaining({ how: 'mastered', xp: PER_TIER })]);
  });
});

describe('stepping past a challenge (Trespasser) gives no XP', () => {
  it('Trespasser II slips past: no party line, no challenge XP', () => {
    let slipped = 0;
    for (let seed = 1; seed <= 60 && !slipped; seed++) {
      let s = trailGame([['grandpaSherman', 'sherman-trekker'], 'finn'], { seed });
      learnStep(s, hiker(s, 'grandpaSherman'), 'sherman-trekker-t2');
      s.rng = seedRng(seed);
      place(s, 'grandpaSherman', 'L', { appetite: 10 });
      delete s.noChallenges;
      s.section.tiles.R!.revealedCard = { cardId: plain.id, tier: 1, scale: 1, hidden: true };
      const before = s;
      s = run(s, { type: 'move', hikerId: 'grandpaSherman', toTileId: 'R' });
      if (s.challenge) continue;
      slipped += 1;
      expect(partyLines(s)).toEqual([]);
      expect(gained(before, s)).toEqual(each(s, 0));
    }
    expect(slipped).toBe(1);
  });
});
