import { describe, expect, it } from 'vitest';
import { ITEMS } from '../content/items';
import { pushEvent } from './log';
import { END, fixtureGame, hiker, run, toNight } from './test/fixtures';
import { countAction, countEvents, totalsOf } from './totals';
import type { GameState } from './types';

const food = Object.values(ITEMS).find((d) => d.type === 'food' && !d.drink)!;

/** A fresh game with nothing counted yet (its start's events already behind the cursor). */
function game(): GameState {
  const s = fixtureGame();
  countEvents(s);
  return s;
}

describe('the results table’s running totals (55, section 7.3)', () => {
  it('counts tiles walked for the mover and each hiker brought along, not one carried', () => {
    const s = run(fixtureGame(), {
      type: 'moveAll',
      hikerId: 'ash',
      toTileId: 'M',
      bring: ['birch'],
    });
    expect(totalsOf(s, 'ash').tiles).toBe(1);
    expect(totalsOf(s, 'birch').tiles).toBe(1);
    expect(totalsOf(s, 'cedar').tiles).toBe(0);

    const c = game();
    pushEvent(c, {
      kind: 'move',
      hikerId: 'ash',
      from: 'T',
      to: 'L',
      brought: [],
      carried: ['dot'],
    });
    countEvents(c);
    expect(totalsOf(c, 'ash').tiles).toBe(1);
    expect(totalsOf(c, 'dot').tiles).toBe(0);
  });

  it('counts scavenges, the resources and caps they found, and nothing for a dropped card', () => {
    const s = game();
    const base = { kind: 'scavenge', hikerId: 'ash', tileId: 'T', card: 'resource' } as const;
    pushEvent(s, { ...base, resources: ['wood', 'stone'], caps: 2 });
    pushEvent(s, { ...base, resources: ['wood'], dropped: true });
    // A card kept as the deal landed isn't a scavenge of its own, but its finds count.
    pushEvent(s, { ...base, resources: ['grass'], kept: true });
    countEvents(s);
    expect(totalsOf(s, 'ash')).toMatchObject({ scavenges: 2, resources: 3, caps: 2 });
  });

  it('counts resources and caps a card gave a hiker by name', () => {
    const s = game();
    pushEvent(s, {
      kind: 'gained',
      hikerId: 'birch',
      resources: ['wood', 'wood'],
      items: [],
      caps: 3,
      cause: 'Trail Magic',
    });
    pushEvent(s, { kind: 'sold', hikerId: 'birch', caps: 4 });
    countEvents(s);
    expect(totalsOf(s, 'birch')).toMatchObject({ resources: 2, caps: 7 });
  });

  it('counts food eaten, injuries taken (healing doesn’t lower it), watches and Lost', () => {
    const s = game();
    pushEvent(s, { kind: 'ate', hikerId: 'cedar', itemId: food.id, bitesLeft: 1 });
    pushEvent(s, { kind: 'ate', hikerId: 'cedar', itemId: food.id, bitesLeft: 0 });
    pushEvent(s, {
      kind: 'injury',
      hikerId: 'cedar',
      injuries: 1,
      cause: 'Bees',
      source: { kind: 'other' },
    });
    pushEvent(s, { kind: 'healed', hikerId: 'cedar', healed: 1, injuries: 0, cause: 'Bandage' });
    pushEvent(s, { kind: 'stormCaught', hikerId: 'cedar', lost: 1 });
    pushEvent(s, { kind: 'stormCaught', hikerId: 'cedar', lost: 2 });
    countEvents(s);
    expect(totalsOf(s, 'cedar')).toMatchObject({ food: 2, injuries: 1, lost: 2 });

    const night = run(toNight(fixtureGame()), { type: 'keepWatch', hikerId: 'dot' });
    expect(totalsOf(night, 'dot').watches).toBe(1);
  });

  it('counts each event once, however often it’s asked', () => {
    const s = game();
    pushEvent(s, { kind: 'ate', hikerId: 'ash', itemId: food.id, bitesLeft: 0 });
    countEvents(s);
    countEvents(s);
    expect(totalsOf(s, 'ash').food).toBe(1);
  });

  it('counts the Energy a hiker spends on their turn, not what ending a phase takes', () => {
    const s = game();
    const before = structuredClone(s);
    hiker(s, 'ash').stats.energy -= 2;
    countAction(s, before, { type: 'scavenge', hikerId: 'ash' });
    expect(totalsOf(s, 'ash').energy).toBe(2);

    const night = structuredClone(s);
    hiker(s, 'ash').stats.energy -= 3;
    countAction(s, night, END);
    expect(totalsOf(s, 'ash').energy).toBe(2);
  });

  it('gives the rest of the purse’s rise to the hikers who passed a challenge, else the actor', () => {
    const s = game();
    let before = structuredClone(s);
    s.caps += 4;
    pushEvent(s, {
      kind: 'challenge',
      cardId: 'bobcat',
      tileId: 'M',
      party: true,
      results: [
        { hikerId: 'ash', passed: true },
        { hikerId: 'birch', passed: false },
        { hikerId: 'cedar', passed: true },
      ],
    });
    pushEvent(s, { kind: 'gained', resources: [], items: [], caps: 4, cause: 'Bobcat' });
    countAction(s, before, { type: 'endPhase' });
    expect(totalsOf(s, 'ash').caps).toBe(4);
    expect(totalsOf(s, 'cedar').caps).toBe(4);
    expect(totalsOf(s, 'birch').caps).toBe(0);

    // No challenge: the hiker who acted. What they got by name isn't counted twice.
    before = structuredClone(s);
    s.caps += 5;
    pushEvent(s, { kind: 'sold', hikerId: 'dot', caps: 3 });
    countAction(s, before, { type: 'sleep', hikerId: 'dot' });
    expect(totalsOf(s, 'dot').caps).toBe(5);

    // Spending isn't finding.
    before = structuredClone(s);
    s.caps -= 2;
    countAction(s, before, { type: 'sleep', hikerId: 'dot' });
    expect(totalsOf(s, 'dot').caps).toBe(5);
  });

  it('puts each hiker’s totals in every snapshot, Lost from the hiker', () => {
    const s = fixtureGame();
    hiker(s, 'ash').lost = 3;
    const after = run(s, { type: 'move', hikerId: 'birch', toTileId: 'L' }, END);
    const snap = after.history?.[0];
    expect(snap?.hikers.birch?.totals).toMatchObject({ tiles: 1, caps: 0 });
    expect(snap?.hikers.ash?.totals).toMatchObject({ tiles: 0, lost: 3 });
  });
});
