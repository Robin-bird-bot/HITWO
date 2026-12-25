/**
 * Sort Resource's tables (89-co-op-games.md, section 3.6): the prototype's
 * check (docs/mockups/dec24/tests/sort-tables.js), 300 tables at every tier
 * and player count, 4,500 in all.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { TIERS } from '../../types';
import { flaw, makeTable, matches, needsTool, solve, tryTable, type Table } from './table';
import { binLabel, THING_COLORS } from './words';

const SR = BALANCE.coopGames.sortResource;
const TABLES = 300;
const PLAYERS = [2, 3, 4];

describe('4,500 tables', () => {
  for (const tier of TIERS)
    for (const players of PLAYERS)
      it(`Tier ${tier}, ${players} players: each can be sorted, never alone, with every tool`, () => {
        let again = 0;
        for (let seed = 1; seed <= TABLES; seed++) {
          const t = makeTable(tier, players, seed);
          expect(flaw(t), `seed ${seed}`).toBeNull();
          if (flaw(tryTable(tier, players, seed))) again++;
          check(t);
        }
        // The next seed is for the odd table, not most of them.
        expect(again / TABLES).toBeLessThan(0.2);
      });
});

/** The rules again, worked out here from the notes. */
function check(t: Table) {
  const T = SR.tiers[t.tier];
  expect(t.bins).toHaveLength(T.bins[t.players - 2]! * t.players);
  expect(t.things).toHaveLength(T.items + SR.perExtraPlayer.items * (t.players - 2));
  const owner = (bin: string) => t.bins.find((b) => b.label === bin)!.owner;
  // Every note is in one player's notes.
  expect(t.notes.flat().sort((a, b) => a - b)).toEqual(t.lines.map((l) => l.id));
  t.notes.forEach((n, p) => n.forEach((id) => expect(t.lines[id]!.owner).toBe(p)));
  for (const l of t.lines) if (l.type === 'bin') expect(l.owner).not.toBe(owner(l.bin));
  for (const it of t.things) {
    expect(solve(it, t.lines)).toEqual({ bin: it.bin, why: it.why });
    // Nobody has every note a thing needs and its bin too.
    const holders = new Set(it.why.map((id) => t.lines[id]!.owner));
    expect(holders.size === 1 && holders.has(owner(it.bin))).toBe(false);
    expect(it.x >= 0 && it.x <= 1 && it.y >= 0 && it.y <= 1).toBe(true);
    if (it.color === 'purple') expect(it.shows.pipette).toBe(false);
  }
  // Two that look the same are told apart by a tool someone has.
  t.things.forEach((a, i) =>
    t.things.slice(i + 1).forEach((b) => {
      if (a.kind !== b.kind || a.color !== b.color || a.mark !== b.mark) return;
      expect(t.tools.some((tool) => a.shows[tool] !== b.shows[tool])).toBe(true);
    }),
  );
  for (const tool of t.tools) expect(t.things.some((it) => needsTool(t, it, tool))).toBe(true);
}

describe('who has what', () => {
  it('tools: none, the same one, one each, and all four shared out', () => {
    const hands = (tier: 1 | 2 | 3 | 4 | 5, players: number) =>
      makeTable(tier, players, 5).hands.map((h) => h.length);
    expect(hands(1, 2)).toEqual([0, 0]);
    expect(makeTable(2, 3, 5).tools).toHaveLength(1);
    expect(hands(2, 3)).toEqual([1, 1, 1]);
    expect(hands(3, 2)).toEqual([1, 1]);
    expect(makeTable(3, 4, 5).tools).toHaveLength(4);
    expect(hands(4, 2)).toEqual([2, 2]);
    expect(hands(4, 3)).toEqual([2, 1, 1]);
    expect(hands(5, 4)).toEqual([1, 1, 1, 1]);
  });

  it('no bin is named after an item color', () => {
    const names = [0, 1, 2, 3].flatMap((p) => [0, 1, 2, 3].map((i) => binLabel(p, i)));
    for (const c of THING_COLORS) expect(names.map((n) => n.toLowerCase())).not.toContain(c);
    expect(new Set(names).size).toBe(16);
  });

  it('Tiers I and II list the facts first; Tier III has a useless note each', () => {
    const t = makeTable(1, 2, 9);
    for (const n of t.notes) {
      const types = n.map((id) => t.lines[id]!.type === 'bin');
      expect(types).toEqual([...types].sort((a, b) => Number(a) - Number(b)));
    }
    const useless = makeTable(3, 2, 9).lines.filter((l) => l.type === 'useless').length;
    expect(useless).toBeGreaterThan(0);
    expect(makeTable(4, 2, 9).lines.some((l) => l.type === 'useless')).toBe(false);
  });

  it('ever purple: purple already, or once the pipette’s on it', () => {
    const it0 = { kind: 'leaf', color: 'red', mark: 'plain' } as const;
    const shows = { pipette: true, glass: false, lamp: false, scale: false };
    expect(matches({ ...it0, shows }, { ever: 'purple' })).toBe(true);
    expect(matches({ ...it0, shows: { ...shows, pipette: false } }, { ever: 'purple' })).toBe(
      false,
    );
    expect(
      matches({ ...it0, color: 'purple', shows: { ...shows, pipette: false } }, { ever: 'purple' }),
    ).toBe(true);
  });
});
