/** Playing Sort Resource (89-co-op-games.md, sections 3.3 to 3.7). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { seedRng } from '../../../engine/rng';
import { TIERS, type Tier } from '../../types';
import { playOut } from '../playOut.testing';
import { sortBot } from './bot';
import {
  cooling,
  newSort,
  passed,
  radioCall,
  showing,
  SORT_RULES,
  sortedCount,
  sortSec,
  taken,
  type SortAct,
  type SortState,
} from './logic';
import { solve } from './table';

const SR = BALANCE.coopGames.sortResource;
const { act, step } = SORT_RULES;
const game = (tier: Tier, players = 2, seed = 3) =>
  newSort(tier, players, seed, sortSec(tier, players));
const run = (s: SortState, sec: number) => {
  let out = s;
  for (let t = 0; t < sec - 1e-9; t += SORT_RULES.sec) out = step(out, SORT_RULES.sec);
  return out;
};
const ownerOf = (s: SortState, bin: string) => s.table.bins.find((b) => b.label === bin)!.owner;
const right = (s: SortState, thing: number): [SortAct, number] => {
  const { bin } = s.table.things[thing]!;
  return [{ k: 'drop', thing, bin }, ownerOf(s, bin)];
};
const wrong = (s: SortState, thing: number): [SortAct, number] => {
  const b = s.table.bins.find((x) => x.label !== s.table.things[thing]!.bin)!;
  return [{ k: 'drop', thing, bin: b.label }, b.owner];
};

describe('sorting', () => {
  it('a player drops things into their own bins only', () => {
    const s = game(1);
    const [a, place] = right(s, 0);
    expect(act(s, a, 1 - place)).toBe(s);
    const next = act(s, a, place);
    expect(next.sorted[0]).toEqual({ by: place, at: 0 });
    // It's off the table now.
    expect(act(next, a, place)).toBe(next);
    expect(act(next, { k: 'point', thing: 0 }, place)).toBe(next);
  });

  it('a mistake costs [5] s at Tiers I to III, and the thing stays', () => {
    const s = game(3);
    const next = act(s, ...wrong(s, 0));
    expect(next.sorted[0]).toBeNull();
    expect(next.left).toBe(s.left - 5);
    expect(next.mistakes).toBe(1);
    expect(next.end).toBeNull();
  });

  it('the third mistake ends it at Tiers IV and V', () => {
    let s = game(4);
    for (const i of [0, 1]) s = act(s, ...wrong(s, i));
    expect(s.left).toBe(s.total);
    expect(s.end).toBeNull();
    s = act(s, ...wrong(s, 2));
    expect(s.end?.why).toBe('mistakes');
    // Where the rest goes shows for a moment first, and nothing counts any more.
    expect(s.over).toBe(false);
    expect(act(s, ...right(s, 0))).toBe(s);
    expect(run(s, SR.answerSec + 0.2).over).toBe(true);
  });

  it('everything sorted passes at once', () => {
    let s = game(2);
    s.table.things.forEach((_, i) => (s = act(s, ...right(s, i))));
    expect(s.end?.why).toBe('sorted');
    expect(s.over && passed(s)).toBe(true);
  });

  it('time runs out', () => {
    const s = run(game(1), sortSec(1, 2) + 0.2);
    expect(s.end?.why).toBe('time');
    expect(passed(s)).toBe(false);
  });

  it('each player past the second adds 15 s, and Prepare adds its own', () => {
    expect(TIERS.map((t) => sortSec(t, 2))).toEqual([120, 130, 150, 170, 190]);
    expect(sortSec(1, 4)).toBe(150);
    expect(sortSec(1, 2, { 'prep.extraSec': 20 })).toBe(140);
  });
});

describe('pointing and tools', () => {
  it('a ring shows for everyone, one on a thing, and goes', () => {
    let s = act(game(1), { k: 'point', thing: 2 }, 0);
    s = act(s, { k: 'point', thing: 2 }, 1);
    expect(s.points.map((p) => [p.thing, p.by])).toEqual([[2, 1]]);
    expect(run(s, SR.pointSec + 0.2).points).toEqual([]);
  });

  it('a tool shows what it finds for [3] s, then cools down for [3] s', () => {
    const s = game(3);
    const tool = s.table.hands[0]![0]!;
    const next = act(s, { k: 'use', tool, thing: 1 }, 0);
    expect(showing(next, 1)).toMatchObject({ tool, yes: s.table.things[1]!.shows[tool] });
    expect(cooling(next, 0, tool)).toBe(3);
    // Not again yet, and never the other player's.
    expect(act(next, { k: 'use', tool, thing: 2 }, 0)).toBe(next);
    expect(act(s, { k: 'use', tool, thing: 1 }, 1)).toBe(s);
    const later = run(next, 3.1);
    expect(showing(later, 1)).toBeNull();
    expect(act(later, { k: 'use', tool, thing: 2 }, 0)).not.toBe(later);
  });
});

describe('moving things round the table (3.9)', () => {
  const spot = (s: SortState, i: number) => ({ x: s.spots[i]!.x, y: s.spots[i]!.y });

  it('a thing stays where it’s let go, for everyone, and the last one moved is on top', () => {
    const s = game(2);
    let next = act(s, { k: 'carry', thing: 0, x: 0.2, y: 0.3 }, 1);
    // Where it was, until it's let go.
    expect(spot(next, 0)).toEqual(spot(s, 0));
    expect(next.carried[0]).toEqual({ by: 1, x: 0.2, y: 0.3 });
    next = act(next, { k: 'move', thing: 0, x: 0.4, y: 0.6 }, 1);
    expect(next.spots[0]).toEqual({ x: 0.4, y: 0.6, move: 1 });
    expect(next.carried[0]).toBeNull();
    next = act(next, { k: 'move', thing: 3, x: 0.4, y: 0.6 }, 0);
    expect(next.spots[3]!.move).toBe(2);
    // Nobody's sorted anything, and it cost nothing.
    expect(sortedCount(next)).toBe(0);
    expect(next.left).toBe(s.left);
  });

  it('it can’t leave the table', () => {
    const s = act(game(2), { k: 'move', thing: 1, x: -3, y: 7 }, 0);
    expect(spot(s, 1)).toEqual({ x: 0, y: 1 });
    expect(act(s, { k: 'move', thing: 1, x: NaN, y: 0 }, 0)).toBe(s);
  });

  it('two hands on one thing: the first has it until they let go', () => {
    const s = act(game(2), { k: 'carry', thing: 2, x: 0.5, y: 0.5 }, 0);
    expect(taken(s, 2, 1)).toBe(true);
    expect(taken(s, 2, 0)).toBe(false);
    const { bin } = s.table.things[2]!;
    for (const a of [
      { k: 'carry', thing: 2, x: 0.1, y: 0.1 },
      { k: 'move', thing: 2, x: 0.1, y: 0.1 },
      { k: 'letGo', thing: 2 },
      { k: 'drop', thing: 2, bin },
    ] as const) {
      expect(act(s, a, 1)).toBe(s);
    }
    // Pointing and tools are still for everyone.
    expect(act(s, { k: 'point', thing: 2 }, 1).points).toHaveLength(1);
    const free = act(s, { k: 'letGo', thing: 2 }, 0);
    expect(free.spots).toBe(s.spots);
    expect(act(free, { k: 'carry', thing: 2, x: 0.1, y: 0.1 }, 1).carried[2]!.by).toBe(1);
  });

  it('dropped on your bin it’s sorted; on another player’s, nothing happens', () => {
    const s0 = game(2);
    const [a, place] = right(s0, 0);
    const s = act(s0, { k: 'carry', thing: 0, x: 0.5, y: 1 }, place);
    const sorted = act(s, a, place);
    expect(sorted.sorted[0]).toEqual({ by: place, at: 0 });
    expect(sorted.carried[0]).toBeNull();
    const theirs = s.table.bins.find((b) => b.owner !== place)!;
    const back = act(s, { k: 'drop', thing: 0, bin: theirs.label }, place);
    expect(back.sorted[0]).toBeNull();
    expect(back.mistakes).toBe(0);
    expect(back.carried[0]).toBeNull();
    expect(back.spots).toBe(s.spots);
  });

  it('a player who leaves with something in hand lets go of it', () => {
    const s = act(game(2), { k: 'carry', thing: 4, x: 0.5, y: 0.5 }, 1);
    expect(sortBot(s, 1, {}, seedRng(1), 0)).toEqual({ k: 'letGo', thing: 4 });
  });
});

describe('the radio (Tier V)', () => {
  it('halfway, one kind is something else: the old note is crossed out, the new one is another player’s', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = run(game(5, 2 + (seed % 3), seed), sortSec(5, 2 + (seed % 3)) / 2 + 0.2);
      if (!s.radio) continue;
      const line = s.table.lines[s.radio.line]!;
      const old = s.table.lines.find((l) => l.crossed)!;
      expect(line.owner).not.toBe(old.owner);
      expect(s.table.notes[line.owner]![0]).toBe(line.id);
      expect(line.text).toMatch(/^RADIO: \w+ are [\w]+ now, not \w+\.$/);
      for (const it of s.table.things) {
        // Everything still has a bin, and nobody can sort it alone.
        expect(solve(it, s.table.lines)).toEqual({ bin: it.bin, why: it.why });
        const holders = new Set(it.why.map((id) => s.table.lines[id]!.owner));
        expect(holders.size === 1 && holders.has(ownerOf(s, it.bin))).toBe(false);
      }
    }
  });

  it('comes in every table, and what’s sorted stays sorted', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = game(5, 2, seed);
      const first = act(s, ...right(s, 0));
      const next = radioCall(first);
      expect(next).not.toBe(first);
      expect(next.table.things[0]).toEqual(first.table.things[0]);
    }
  });

  it('only at Tier V', () => {
    expect(run(game(4), sortSec(4, 2) / 2 + 1).radio).toBeNull();
  });
});

describe('the bot', () => {
  for (const tier of TIERS)
    for (const players of [2, 3, 4])
      it(`sorts it all in every place: Tier ${tier}, ${players} players`, () => {
        const bots = Array.from({ length: players }, () => sortBot);
        const s = playOut(game(tier, players), SORT_RULES, bots, {
          // Its state is plain: it can be sent to another device at any moment.
          each: (x) => JSON.parse(JSON.stringify(x)) as SortState,
        });
        expect(s.mistakes).toBe(0);
        expect(passed(s)).toBe(true);
      });

  it('moves a thing to a corner now and then', () => {
    let moves = 0;
    for (let seed = 1; seed <= 6; seed++) {
      playOut(game(3, 2, seed), SORT_RULES, [sortBot, sortBot], {
        seed,
        each: (x) => {
          moves = Math.max(moves, ...x.spots.map((p) => p.move));
          return x;
        },
      });
    }
    expect(moves).toBeGreaterThan(1);
  });

  it('with one player doing nothing, time runs out', () => {
    for (const idle of [0, 1]) {
      const s = playOut(
        game(2),
        SORT_RULES,
        [0, 1].map((p) => (p === idle ? null : sortBot)),
      );
      expect(s.end?.why).toBe('time');
      expect(sortedCount(s)).toBeGreaterThan(0);
    }
  });
});
