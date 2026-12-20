/**
 * Pass and play's spots in Hiker Select (74-stamps-daily-and-pass-and-play.md,
 * section 1.3): a hiker goes only in a spot whose player has them, when
 * placing, swapping, adding (ADD TO PARTY, Enter), RANDOM and the Team
 * Builder; and GROUP BY PLAYER.
 */
import { describe, expect, it } from 'vitest';
import { baseOf, ROSTER } from '../../content/roster';
import type { PlayerIndex } from '../../engine/coop';
import { spotFitsOf, type HasHiker } from '../coop/coopSetup';
import { addFromLift, liftButtonFor, spotsFullWords } from './liftButton';
import { add, canPlace, fillRandom, place, type Party } from './selection';
import { groupHere, groupsFor, listHikers, paintOf } from './sorting';
import { pickTeam } from './teamBuilder';

// Four hikers who don't keep each other out: Ana has A and B, Bo has C, both have D.
const [A, B, C, D] = ROSTER.filter((h) => !h.wip && baseOf(h.id) === h.id).map((h) => h.id) as [
  string,
  string,
  string,
  string,
];
const HAS: HasHiker = (p, id) => id === D || (p === 0 ? id === A || id === B : id === C);
const OWNERS: PlayerIndex[] = [0, 0, 1, 1];
const fits = spotFitsOf(OWNERS, HAS);
const isOpen = (id: string) => [A, B, C, D].includes(id);
const party = (...ids: (string | null)[]): Party => [...ids, null, null, null, null].slice(0, 4);
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length]!;
};

describe('74 section 1.3: each spot takes its player’s hikers', () => {
  it('placing from the list, and swapping between spots', () => {
    expect(canPlace(party(), A, 0, isOpen, fits)).toBe(true);
    expect(canPlace(party(), A, 2, isOpen, fits)).toBe(false);
    expect(canPlace(party(), D, 3, isOpen, fits)).toBe(true);
    // Without the rule (single player), any spot.
    expect(canPlace(party(), A, 2, isOpen)).toBe(true);
    // D (both) in spot 3 swapping with A in spot 1 would send A to Bo's spot.
    const p = party(A, null, D, null);
    expect(canPlace(p, D, 0, isOpen, fits)).toBe(false);
    expect(place(p, D, 0, isOpen, fits)).toBe(p);
    // D moving into an empty spot of Ana's is fine.
    expect(place(p, D, 1, isOpen, fits)).toEqual([A, D, null, null]);
  });

  it('Enter and ADD TO PARTY: the first empty spot whose player has them', () => {
    expect(add(party(), C, isOpen, fits)).toEqual([null, null, C, null]);
    expect(add(party(A, B), D, isOpen, fits)).toEqual([A, B, D, null]);
    expect(liftButtonFor(party(), C, 'open', isOpen, fits, 'Bo')).toEqual({
      kind: 'add',
      spot: 2,
    });
    expect(addFromLift(party(), {}, C, undefined, false, isOpen, fits).spot).toBe(2);
  });

  it('only the other player has them and their spots are full: {PLAYER}’S SPOTS ARE FULL', () => {
    // Ana's spots full, Bo's empty, and only Ana has B.
    expect(liftButtonFor(party(A, D), B, 'open', isOpen, fits, 'Ana')).toEqual({
      kind: 'spotsFull',
      player: 'Ana',
    });
    expect(spotsFullWords('Ana')).toBe('ANA’S SPOTS ARE FULL');
    // D (both players') takes Bo's empty spot instead.
    expect(liftButtonFor(party(A, B), D, 'open', isOpen, fits, 'Ana')).toEqual({
      kind: 'add',
      spot: 2,
    });
    // Every spot taken: PARTY’S FULL, as today.
    expect(liftButtonFor([A, B, C, D], 'x', 'open', isOpen, fits)).toEqual({ kind: 'full' });
  });

  it('RANDOM fills each spot from its player’s hikers', () => {
    for (let k = 0; k < 20; k++) {
      const next = fillRandom(party(), seq(k / 20, 0.3, 0.7, 0.9), isOpen, fits);
      next.forEach((id, spot) => {
        if (id) expect(fits(id, spot), `${id} in spot ${spot}`).toBe(true);
      });
      // Bo has C at least, whatever Ana's spots took.
      expect(next[2] ?? next[3]).toBeTruthy();
    }
  });

  it('the Team Builder fills each spot from its player’s hikers', () => {
    for (let k = 0; k < 20; k++) {
      const pick = pickTeam([null, null, null, null], isOpen, seq(k / 20, 0.5, 0.1), fits);
      pick.party.forEach((id, spot) => {
        if (id) expect(fits(id, spot), `${id} in spot ${spot}`).toBe(true);
      });
    }
  });
});

describe('74 section 1.3: GROUP BY PLAYER', () => {
  const players = [
    { name: 'Ana', color: '#E06A3B', has: (id: string) => HAS(0, id) },
    { name: 'Bo', color: '#4A90D9', has: (id: string) => HAS(1, id) },
  ] as const;
  const lock = (id: string) =>
    HAS(0, id) || HAS(1, id)
      ? ('open' as const)
      : ROSTER.find((h) => h.id === id)?.wip
        ? ('wip' as const)
        : ('locked' as const);
  const rows = (showLocked: boolean) =>
    listHikers(ROSTER, {
      order: 'unlock',
      group: 'player',
      perPath: false,
      showLocked,
      lock,
      players,
    });

  it('BOTH, each player ONLY, and NEITHER with SHOW LOCKED on', () => {
    const { groups, categories } = rows(true);
    expect(categories.map((c) => c.name.toUpperCase())).toEqual([
      'BOTH',
      'ANA ONLY',
      'BO ONLY',
      'NEITHER',
    ]);
    const cards = (key: string) => groups.find((g) => g.key === key)?.cards.map((c) => c.hiker.id);
    expect(cards('both')).toEqual([D]);
    expect([...(cards('p1') ?? [])].sort()).toEqual([A, B].sort());
    expect(cards('p2')).toEqual([C]);
    expect(categories.find((c) => c.key === 'neither')?.hikers).toBe(0);
    expect(categories.map((c) => c.glyph)).toEqual([
      { kind: 'players', colors: ['#E06A3B', '#4A90D9'] },
      { kind: 'players', colors: ['#E06A3B'] },
      { kind: 'players', colors: ['#4A90D9'] },
      { kind: 'unknown' },
    ]);
    // BOTH is painted in both colors; the others in one.
    expect(categories[0]?.split).toEqual(['#E06A3B', '#4A90D9']);
    expect(paintOf(categories[0]!)).toBe('linear-gradient(135deg, #E06A3B 50%, #4A90D9 50%)');
    expect(paintOf(categories[0]!, true)).toBe('linear-gradient(90deg, #E06A3B, #4A90D9)');
    expect(paintOf(categories[1]!)).toBe('#E06A3B');
  });

  it('SHOW LOCKED off leaves NEITHER out', () => {
    expect(rows(false).categories.map((c) => c.key)).toEqual(['both', 'p1', 'p2']);
  });

  it('outside pass and play: not offered, and a saved PLAYER reads as NONE', () => {
    expect(groupsFor(false).map(([id]) => id)).not.toContain('player');
    expect(groupsFor(true).map(([id]) => id)).toContain('player');
    expect(groupHere('player', false)).toBe('none');
    expect(groupHere('player', true)).toBe('player');
    expect(groupHere('class', false)).toBe('class');
    // With no players, it's one list, as NONE.
    const solo = listHikers(ROSTER, { order: 'unlock', group: 'player', perPath: false });
    expect(solo.groups.map((g) => g.key)).toEqual(['all']);
  });
});
