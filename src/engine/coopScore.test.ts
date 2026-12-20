/**
 * Pass and play's score (72-pass-and-play.md, sections 8 and 9): each hiker's
 * own counts, the caps split (a party source is shared), the players'
 * columns adding up to the party's, and single player unchanged.
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from './applyAction';
import { countChallenge, countCrafted } from './counters';
import { coopColumns } from './coopScore';
import { pushEvent } from './log';
import { createGame } from './newGame';
import { deserialize, serialize } from './save';
import { freshScore, scoreCaps } from './score';
import { addInjury } from './stats';
import { COOP_PLAYERS, fixtureGame, fixtureHiker, fixtureSection, run } from './test/fixtures';
import { capsShares } from './totals';
import type { Action, GameEventBody, GameState } from './types';

/** ash, birch, cedar (Ana) and dot (Bo). */
const coop = (): GameState => fixtureGame({ coop: { order: 'normal', owners: [0, 0, 0, 1] } });

/** A challenge on a tile, open so its tries count as faced. */
function open(s: GameState, tileId: string): void {
  s.challenge = { cardId: 'x', tileId, tier: 1, scale: 1, hikerIds: [], rolls: {} as never };
}

/** Plays a little of everything: tries and retries, crafts, injuries, a sale and party caps. */
function playSome(s: GameState): GameState {
  const [ash, birch, cedar, dot] = s.hikers.map((h) => h.id) as [string, string, string, string];
  open(s, 't1');
  countChallenge(s, ash, true);
  countChallenge(s, dot, false);
  // A retry is the hiker's player's (72, section 7.4).
  countChallenge(s, dot, true);
  open(s, 't2');
  countChallenge(s, birch, false);
  countChallenge(s, cedar, true);
  countCrafted(s, ash, 'tool');
  countCrafted(s, dot, 'tool');
  countCrafted(s, dot, 'food');
  addInjury(s, s.hikers[1]!, 'test', { chosen: true, source: { kind: 'choice' } });
  addInjury(s, s.hikers[3]!, 'test', { chosen: true, source: { kind: 'choice' } });
  delete s.challenge;
  // A night event's caps: nobody's.
  scoreCaps(s, 4);
  // Dot sells an item at the station: theirs.
  s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
  s = run(s, { type: 'debug', op: { kind: 'giveItem', hikerId: dot, itemId: 'fieldNotebook' } });
  const item = s.hikers[3]!.inventory.bag.at(-1)!;
  return applyAction(s, { type: 'sell', hikerId: dot, itemUid: item.uid });
}

describe('72 section 8: the score by player', () => {
  it('the players’ counts add up to the party’s', () => {
    const s = playSome(coop());
    s.hikers[2]!.status = 'abandoned';
    const t = s.score!;
    const cols = coopColumns(s)!;
    expect(cols.map((c) => [c.name, c.hikers])).toEqual([
      ['Ana', 3],
      ['Bo', 1],
    ]);
    const sum = (f: (c: (typeof cols)[number]) => number) => cols.reduce((n, c) => n + f(c), 0);
    expect(sum((c) => c.passes)).toBe(t.passes);
    expect(sum((c) => c.attempts)).toBe(t.attempts);
    expect(sum((c) => c.caps + c.shared)).toBe(t.capsGained);
    expect(sum((c) => c.crafted)).toBe(t.crafted);
    expect(sum((c) => c.injuries)).toBe(t.injuries);
    expect(sum((c) => c.abandoned)).toBe(1);
    // Each player's own.
    expect(cols[0]).toMatchObject({ passes: 2, attempts: 3, crafted: 1, injuries: 1, shared: 4 });
    expect(cols[1]).toMatchObject({ passes: 1, attempts: 2, crafted: 2, injuries: 1, shared: 0 });
    expect(cols[1]!.caps).toBeGreaterThan(0);
    expect(cols[0]!.caps).toBe(0);
  });

  it('caps from a party source go to shared; a hiker’s go to their player', () => {
    const s = coop();
    scoreCaps(s, 5);
    expect(s.score?.sharedCaps).toBe(5);
    scoreCaps(s, 3, { dot: 2 });
    expect(s.score?.byHiker?.dot?.capsGained).toBe(2);
    expect(s.score?.sharedCaps).toBe(6);
    // Never more than the rise.
    scoreCaps(s, 2, { ash: 9 });
    expect(s.score?.byHiker?.ash?.capsGained).toBe(2);
    expect(s.score?.capsGained).toBe(10);
    expect(coopColumns(s)!.map((c) => c.shared)).toEqual([6, 0]);
  });

  it('whose an action’s caps were: named, split among passers, the actor, else nobody', () => {
    const before = coop();
    const rise = (caps: number, events: GameEventBody[], action: Action) => {
      const after = structuredClone(before);
      after.caps += caps;
      for (const e of events) pushEvent(after, e);
      return capsShares(after, before, action);
    };
    const passed: GameEventBody = {
      kind: 'challenge',
      cardId: 'x',
      tileId: 't',
      party: true,
      results: [
        { hikerId: 'cedar', passed: true },
        { hikerId: 'ash', passed: true },
        { hikerId: 'birch', passed: false },
      ],
    };
    // Split evenly, the odd one to the first in party order.
    expect(rise(5, [passed], { type: 'endPhase' })).toEqual({ ash: 3, cedar: 2 });
    // Named caps first, then the rest.
    const gained = (caps: number, hikerId?: string): GameEventBody => ({
      kind: 'gained',
      ...(hikerId ? { hikerId } : {}),
      resources: [],
      items: [],
      caps,
      cause: 'test',
    });
    const named = gained(2, 'dot');
    expect(rise(5, [named, passed], { type: 'endPhase' })).toEqual({ dot: 2, ash: 2, cedar: 1 });
    // The actor's, when nobody passed.
    expect(rise(3, [], { type: 'sitByFire', hikerId: 'birch' })).toEqual({ birch: 3 });
    // A party source (a Wonder's caps, a night): nobody's.
    const party = gained(3);
    expect(rise(3, [party], { type: 'endPhase' })).toEqual({});
    // Spending: nothing.
    expect(rise(-4, [], { type: 'sitByFire', hikerId: 'birch' })).toEqual({});
  });

  it('packing caps are the packing hiker’s', () => {
    const hikers = ['ash', 'birch', 'cedar', 'dot'].map((id, i) => ({
      ...fixtureHiker(id),
      player: i < 3 ? (0 as const) : (1 as const),
    }));
    const s = createGame({
      seed: 2,
      section: fixtureSection(),
      hikers,
      startingResources: false,
      packed: hikers.map((_, i) => ({ items: [], resources: [], caps: i === 3 ? 4 : 1 })),
      coop: { players: structuredClone(COOP_PLAYERS), order: 'normal' },
    });
    expect(coopColumns(s)!.map((c) => c.caps)).toEqual([3, 4]);
    expect(s.score?.capsGained).toBe(7);
  });

  it('a save keeps each hiker’s counts', () => {
    const s = playSome(coop());
    const back = deserialize(serialize(s));
    expect(back.ok).toBe(true);
    if (back.ok) expect(coopColumns(back.state)).toEqual(coopColumns(s));
  });

  it('single player keeps none, and its tally is as before', () => {
    const s = playSome(fixtureGame());
    expect(coopColumns(s)).toBeNull();
    expect(s.score).not.toHaveProperty('byHiker');
    expect(s.score).not.toHaveProperty('sharedCaps');
    expect(Object.keys(s.score!).sort()).toEqual(
      Object.keys(freshScore()).concat('triedBy').sort(),
    );
  });
});
