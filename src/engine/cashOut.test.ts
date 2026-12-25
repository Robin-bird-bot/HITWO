/**
 * Cashing out (95-injuries-and-cash-out.md, sections 3.2 and 3.3): it ends
 * the hike once, whatever is open, and older saves weren't.
 */
import { describe, expect, it } from 'vitest';
import { STARTING_PARTY } from '../content/characters';
import { validateAction } from './applyAction';
import { isHikeOver } from './health';
import { createGame } from './newGame';
import { applyAs, validateAs } from './online/apply';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { summitReached } from './endless';
import { fixtureGame, reachTheEnd, run } from './test/fixtures';
import type { Action, GameState } from './types';

const CASH_OUT: Action = { type: 'cashOut' };

describe('95 §3.2: the action', () => {
  it('ends the hike once, as an abandoned one', () => {
    const before = fixtureGame({ seed: 5 });
    expect(isHikeOver(before)).toBe(false);
    const after = run(before, CASH_OUT);
    expect(after.cashedOut).toBe(true);
    expect(isHikeOver(after)).toBe(true);
    expect(summitReached(after)).toBe(false);
    // The end is logged once, as any end is.
    expect(after.log.filter((e) => e.kind === 'hikeOver')).toHaveLength(1);
    // Nobody is hurt or sent home by it.
    expect(after.hikers.map((h) => h.status)).toEqual(before.hikers.map((h) => h.status));
    // Refused from then on, and so is everything else.
    expect(validateAction(after, CASH_OUT)).toBe('The hike is over.');
    expect(validateAction(after, { type: 'endPhase' })).toBe('The hike is over.');
  });

  it('works with a window open, which goes with the hike', () => {
    const s = fixtureGame({ seed: 5 });
    for (const h of s.hikers) h.tileId = 'L';
    const open = run(s, { type: 'scavenge', hikerId: s.hikers[0]!.id });
    expect(open.scavenge).toBeDefined();
    expect(validateAction(open, { type: 'endPhase' })).not.toBeNull();
    const after = run(open, CASH_OUT);
    expect(after.scavenge).toBeUndefined();
    expect(isHikeOver(after)).toBe(true);
  });

  it('isn’t for a finished hike, or one at Black Diamond’s summit or past it', () => {
    const top = reachTheEnd(
      createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'blackDiamond' }),
    );
    expect(top.summitChoice).toBe(true);
    expect(validateAction(top, CASH_OUT)).toBe('It reached the summit: end the hike instead.');
    const endless = run(top, { type: 'keepGoing' });
    expect(validateAction(endless, CASH_OUT)).toBe('It reached the summit: end the hike instead.');
  });

  it('is the host’s in an online hike', () => {
    const s = fixtureGame({ seed: 5, online: [0, 0, 1, 1] });
    expect(validateAs(s, CASH_OUT, 1)).toMatch(/^Only .* can do that\.$/);
    const after = applyAs(s, CASH_OUT, 0);
    expect(after.cashedOut).toBe(true);
    expect(after.coop!.windows).toBeUndefined();
    expect(isHikeOver(after)).toBe(true);
  });
});

describe('95 §3.2: saves', () => {
  it('an older save wasn’t cashed out, and a cashed out one comes back so', () => {
    const s = fixtureGame({ seed: 5 });
    const old = deserialize(JSON.stringify({ ...s, saveVersion: SAVE_VERSION - 1 }));
    expect(old.ok && old.state.cashedOut).toBeUndefined();
    const back = deserialize(serialize(run(s, CASH_OUT) as GameState));
    expect(back.ok && back.state.cashedOut).toBe(true);
  });
});
