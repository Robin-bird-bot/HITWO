/**
 * Cocoa Counter's top prize in a hike (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 18): party XP, given as a reward's XP into the party bar, and an
 * item a tier above the card's, Tier IV at most.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { GameState } from '../types';

/** Ash and Birch on L, with Cocoa Counter open there at a tier. */
function opened(tier = 1): GameState {
  const s = fixtureGame({ seed: 4, challenges: true });
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 5, appetite: 5, morale: 5 });
    hiker(s, id).inventory.bag = [];
  }
  const open = run(s, {
    type: 'debug',
    op: { kind: 'openChallenge', cardId: 'cocoa-counter', tileId: 'L', tier },
  });
  expect(open.challenge?.cardId).toBe('cocoa-counter');
  return open;
}

/** The tiers of the items a hiker carries. */
const tiersIn = (s: GameState, id: string) =>
  hiker(s, id).inventory.bag.map((i) => ITEMS[i.itemId]?.tier);

describe('Cocoa Counter’s top prize', () => {
  it('gives party XP, logged as the hiker’s reward', () => {
    const s = opened(2);
    const before = s.party?.xp ?? 0;
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { xp: 8 }, birch: { morale: 1 } },
    });
    expect(after.party!.xp).toBeGreaterThanOrEqual(before + 8);
    const xp = after.log.filter((e) => e.kind === 'xp' && e.hikerId === 'ash');
    expect(xp.length).toBeGreaterThan(0);
    expect(after.log.some((e) => e.kind === 'xp' && e.hikerId === 'birch')).toBe(false);
    expect(after.challenge).toBeUndefined();
  });

  it('gives an item a tier above the card’s', () => {
    for (const tier of [1, 2, 3]) {
      const after = run(opened(tier), {
        type: 'resolveMinigameOpportunity',
        wins: { ash: { items: ['tierUp'], itemTier: tier + 1 } },
      });
      expect(tiersIn(after, 'ash')).toEqual([tier + 1]);
    }
  });

  it('Tier IV at most, and never above the card’s + 1 whatever the game says', () => {
    expect(BALANCE.opportunities.itemTierMax).toBe(4);
    for (const tier of [4, 5]) {
      const after = run(opened(tier), {
        type: 'resolveMinigameOpportunity',
        wins: { ash: { items: ['tierUp'], itemTier: 5 } },
      });
      expect(tiersIn(after, 'ash')).toEqual([4]);
    }
    const asked = run(opened(1), {
      type: 'resolveMinigameOpportunity',
      wins: { birch: { items: ['tierUp'], itemTier: 4 } },
    });
    expect(tiersIn(asked, 'birch')).toEqual([2]);
  });
});
