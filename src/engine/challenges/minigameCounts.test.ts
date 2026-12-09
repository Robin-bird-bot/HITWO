/**
 * The hike's minigame counts for the pass's unlocks (58-hikers-unlocks-and-
 * crafters.md, section 17): each hiker failing a minigame challenge is a
 * failure; a Tier V one that anyone passed is a Tier V win; SKIP IT is
 * neither.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState } from '../types';
import type { MinigameOutcome } from './minigame';

/** Ash and Birch on L, with a minigame challenge open there at this tier. */
function opened(tier: number): GameState {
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

const TOP = BALANCE.unlocks.tierVWins.tier;

describe('the hike’s minigame counts (58, section 17)', () => {
  it('a new hike starts with none', () => {
    const s = fixtureGame();
    expect(s.counters.minigameFails).toBe(0);
    expect(s.counters.tierVWins).toBe(0);
  });

  it('each hiker who fails is a failure', () => {
    const one = run(opened(2), finish({ passed: ['ash'] }));
    expect(one.counters.minigameFails).toBe(1);
    const both = run(opened(2), finish({ passed: [] }));
    expect(both.counters.minigameFails).toBe(2);
    const none = run(opened(2), finish({ passed: ['ash', 'birch'] }));
    expect(none.counters.minigameFails).toBe(0);
  });

  it('a Tier V challenge anyone passed is one win; below Tier V, or nobody passing, none', () => {
    const s = opened(TOP);
    expect(s.challenge?.shownTier ?? s.challenge?.tier).toBe(TOP);
    expect(run(s, finish({ passed: ['ash'] })).counters.tierVWins).toBe(1);
    expect(run(s, finish({ passed: ['ash', 'birch'] })).counters.tierVWins).toBe(1);
    expect(run(s, finish({ passed: [] })).counters.tierVWins).toBe(0);
    expect(run(opened(TOP - 1), finish({ passed: ['ash'] })).counters.tierVWins).toBe(0);
  });

  it('SKIP IT is neither a failure nor a win', () => {
    const after = run(opened(TOP), finish({ passed: [], skipped: true }));
    expect(after.counters.minigameFails).toBe(0);
    expect(after.counters.tierVWins).toBe(0);
  });

  it('an older hike with no counts starts from here', () => {
    const s = opened(TOP);
    delete s.counters.minigameFails;
    delete s.counters.tierVWins;
    const after = run(s, finish({ passed: ['ash'] }));
    expect(after.counters.minigameFails).toBe(1);
    expect(after.counters.tierVWins).toBe(1);
  });
});
