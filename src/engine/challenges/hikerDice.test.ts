/**
 * Hiker Dice in a hike (49-tutorial-gallery-and-rewards.md, section 5): the
 * card, an item of the card's tier (Tier IV at most) while the other item
 * prizes stay as they were, and its Prepare spent like a challenge's.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { ITEMS } from '../../content/items';
import { validateAction } from '../applyAction';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { GameState } from '../types';
import type { ChallengeDef } from './types';

/** Ash and Birch on L, with Hiker Dice open there at a tier. */
function opened(tier = 1): GameState {
  const s = fixtureGame({ seed: 4, challenges: true });
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 5, appetite: 5, morale: 5 });
    hiker(s, id).inventory.bag = [];
  }
  const open = run(s, {
    type: 'debug',
    op: { kind: 'openChallenge', cardId: 'hiker-dice', tileId: 'L', tier },
  });
  expect(open.challenge?.cardId).toBe('hiker-dice');
  return open;
}

/** The tiers of the items a hiker carries. */
const tiersIn = (s: GameState, id: string) =>
  hiker(s, id).inventory.bag.map((i) => ITEMS[i.itemId]?.tier);

describe('Hiker Dice on a card', () => {
  it('is an opportunity on any node from Tier I, with the game text’s words', () => {
    const c = CARDS['hiker-dice'] as ChallengeDef;
    expect(c.name).toBe('Hiker Dice');
    expect(c.kind).toBe('opportunity');
    expect(c.minigame?.game).toBe('hikerDice');
    expect(c.tier).toBe(1);
    expect(c.nodes).toBe('any');
    expect(c.scope).toBe('each');
    expect(c.rewardText).toEqual(['Roll for prizes, and stop before the dice turn on you.']);
  });
});

describe('an item of the card’s tier', () => {
  it('is of the tier the card shows', () => {
    for (const tier of [1, 2, 3, 4]) {
      const after = run(opened(tier), {
        type: 'resolveMinigameOpportunity',
        wins: { ash: { items: ['ofTier', 'ofTier'] } },
      });
      expect(tiersIn(after, 'ash')).toEqual([tier, tier]);
      expect(after.challenge).toBeUndefined();
    }
  });

  it('is Tier IV at most while Tier V items are placeholders', () => {
    expect(BALANCE.opportunities.itemTierMax).toBe(4);
    const after = run(opened(5), {
      type: 'resolveMinigameOpportunity',
      wins: { birch: { items: ['ofTier'] } },
    });
    expect(tiersIn(after, 'birch')).toEqual([4]);
  });

  it('comes at the Quality the game won it at (Cairn Stacker’s Big prize, 50 section 4)', () => {
    const after = run(opened(3), {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { items: ['ofTier'], itemQuality: 5 } },
    });
    const [item] = hiker(after, 'ash').inventory.bag;
    expect(ITEMS[item!.itemId]?.tier).toBe(3);
    expect(item!.quality).toBe(5);
  });

  it('leaves the other item prizes as they were (any item: Tier I)', () => {
    const after = run(opened(4), {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { items: ['any'] }, birch: { items: ['tier3'] } },
    });
    expect(tiersIn(after, 'ash')).toEqual([1]);
    expect(tiersIn(after, 'birch')).toEqual([3]);
  });
});

describe('Prepare in an opportunity', () => {
  it('spends what Prepare used, and refuses what the hiker doesn’t have', () => {
    const s = opened();
    hiker(s, 'ash').inventory.resources = { shell: 2 };
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { energy: 1 } },
      spent: [{ hiker: 'ash', kind: 'resource', id: 'shell', count: 1 }],
    });
    expect(hiker(after, 'ash').inventory.resources.shell).toBe(1);
    expect(hiker(after, 'ash').stats.energy).toBe(6);
    expect(
      validateAction(s, {
        type: 'resolveMinigameOpportunity',
        wins: {},
        spent: [{ hiker: 'birch', kind: 'resource', id: 'shell', count: 1 }],
      }),
    ).toMatch(/doesn’t have/);
    // Without Prepare, nothing is spent.
    const none = run(s, { type: 'resolveMinigameOpportunity', wins: {} });
    expect(hiker(none, 'ash').inventory.resources.shell).toBe(2);
  });
});
