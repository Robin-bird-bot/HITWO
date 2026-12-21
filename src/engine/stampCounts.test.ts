/**
 * The stamps' counts during a hike (74-stamps-daily-and-pass-and-play.md,
 * section 3.4): challenges beaten by their shown tier, once each; minigames
 * beaten (not SKIP IT or a free pass); Dodge won clean; crafting by type,
 * tier and id; the lowest Morale; and an older save counting from here.
 */
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../content/items';
import { CHALLENGES } from '../content/challenges';
import { changeStat } from './stats';
import { stampCounts } from './stampCounts';
import { fixtureGame, hiker, place, run } from './test/fixtures';
import type { Action, GameState } from './types';
import type { MinigameOutcome } from './challenges/minigame';

/** Ash and Birch on L, with Bee Attack (a Dodge game) open there at this tier. */
function opened(tier = 2): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  place(s, 'ash', 'L');
  place(s, 'birch', 'L');
  hiker(s, 'ash').cameFrom = 'T';
  hiker(s, 'birch').cameFrom = 'T';
  return run(s, {
    type: 'debug',
    op: { kind: 'openChallenge', cardId: 'bee-attack', tileId: 'L', tier },
  });
}

const finish = (outcome: MinigameOutcome): Action => ({
  type: 'resolveMinigameChallenge',
  outcome,
  spent: [],
});

const GAME = CHALLENGES.find((c) => c.id === 'bee-attack')!.minigame!.game;

describe('the stamps’ counts (74, section 3.4)', () => {
  it('a challenge beaten counts once, at the tier it showed, with its game', () => {
    const s = opened(3);
    const tier = s.challenge?.shownTier ?? s.challenge?.tier ?? 0;
    const after = run(s, finish({ passed: ['ash'] }));
    const c = after.counters.stamps!;
    const byTier = [0, 0, 0, 0, 0];
    byTier[tier - 1] = 1;
    expect(c.beatenByTier).toEqual(byTier);
    expect(c.gamesBeaten).toEqual([GAME]);
    expect(c.dodgeClean).toBe(0);
  });

  it('nobody passing counts nothing; SKIP IT is beaten but not a game', () => {
    const failed = run(opened(), finish({ passed: [] }));
    expect(failed.counters.stamps?.gamesBeaten ?? []).toEqual([]);
    expect((failed.counters.stamps?.beatenByTier ?? []).reduce((a, b) => a + b, 0)).toBe(0);
    const skipped = run(opened(), finish({ passed: [], skipped: true }));
    expect(skipped.counters.stamps?.gamesBeaten ?? []).toEqual([]);
  });

  it('Dodge won with no hit is Untouchable', () => {
    const after = run(opened(), finish({ passed: ['ash', 'birch'], clean: true }));
    expect(after.counters.stamps?.dodgeClean).toBe(1);
  });

  it('crafting counts its type, tier and item', () => {
    let s = fixtureGame();
    hiker(s, 'ash').inventory.resources = { wood: 2, stone: 2, moss: 1 };
    s = run(
      s,
      { type: 'craft', hikerId: 'ash', itemType: 'tool' },
      { type: 'craftFlip', index: 0 },
      { type: 'craftTake', index: 0 },
    );
    const made = ITEMS[hiker(s, 'ash').inventory.bag[0]!.itemId]!;
    const c = s.counters.stamps!;
    expect(c.craftedByType).toEqual({ tool: 1 });
    expect(c.craftedByTier[made.tier - 1]).toBe(1);
    expect(c.craftedIds).toEqual([made.id]);
  });

  it('the lowest Morale follows the party down, never up', () => {
    const s = fixtureGame();
    const start = Math.min(...s.hikers.map((h) => h.stats.morale));
    changeStat(s, hiker(s, 'ash'), 'morale', -3, 'test');
    expect(stampCounts(s).lowMorale).toBe(Math.min(start, hiker(s, 'ash').stats.morale));
    const low = stampCounts(s).lowMorale;
    changeStat(s, hiker(s, 'ash'), 'morale', 5, 'test');
    expect(stampCounts(s).lowMorale).toBe(low);
  });

  it('an older save with no counts starts counting from here', () => {
    const s = opened();
    delete s.counters.stamps;
    const after = run(s, finish({ passed: ['ash'] }));
    expect(after.counters.stamps?.gamesBeaten).toEqual([GAME]);
  });
});
