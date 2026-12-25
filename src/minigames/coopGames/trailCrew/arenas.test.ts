/** Trail Crew's arenas (89-co-op-games.md, sections 5.3 and 13): the bots clear every one, with time to spare. */
import { describe, expect, it, vi } from 'vitest';
import { samples, SLOW_TESTS } from '../../../test/slow';
import { TIERS } from '../../types';
import { playOut } from '../playOut.testing';
import { ARENAS } from './arenas';
import { crewBot } from './bot';
import { layoutFor, mirrored, readLayout, type Layout } from './layouts';
import { crewIn, crewSec, CREW_RULES, isOpen, newCrew, type CrewState } from './logic';

// Whole games by bots take a while on GitHub's slower machine.
vi.setConfig({ testTimeout: 60_000 });

const FLIPS = [
  [false, false],
  [true, true],
  [true, false],
  [false, true],
] as const;
const setsOf = (players: number) => (players > 2 ? 'more' : 'two');

describe('the arenas', () => {
  for (const tier of TIERS)
    it(`Tier ${tier}: four for 2 players and four for 3 and 4, and all of each fits the screen`, () => {
      for (const set of ['two', 'more'] as const) {
        expect(ARENAS[tier][set]).toHaveLength(4);
        for (const rows of ARENAS[tier][set]) {
          expect(rows.length).toBeLessThanOrEqual(15);
          expect(rows[0]!.length).toBeLessThanOrEqual(20);
          expect(new Set(rows.map((r) => r.length)).size).toBe(1);
          expect(rows.join('')).toMatch(/^[#.1-4LIRPCqlWXYZakbw]+$/);
          const edge = [rows[0]!, rows.at(-1)!, ...rows.map((r) => r[0]! + r.at(-1)!)].join('');
          expect(edge).toMatch(/^#+$/);
        }
      }
    });

  for (const tier of TIERS)
    for (const players of [2, 3, 4])
      it(`Tier ${tier}, ${players} players: the bots clear each in under 70% of its time`, () => {
        for (const layout of ARENAS[tier][setsOf(players)])
          for (const [across, down] of SLOW_TESTS ? FLIPS : FLIPS.slice(0, 1)) {
            const total = crewSec(tier);
            const s = playOut(
              crewIn(readLayout(mirrored(layout, across, down), players), tier, total),
              CREW_RULES,
              Array.from({ length: players }, () => crewBot),
            );
            expect(s.end).toMatchObject({ won: true });
            expect(s.end!.at / total).toBeLessThan(0.7);
          }
      }, 60_000);

  it('every part of each can be reached once it’s clear', () => {
    const reached = (layout: Layout, players: number) => {
      const s: CrewState = { ...crewIn(readLayout(layout, players), 1, 60), blocks: [] };
      const seen = new Set<string>();
      const queue: [number, number][] = [[s.hikers[0]!.x, s.hikers[0]!.y]];
      for (const [x, y] of queue) {
        if (seen.has(`${x},${y}`) || !isOpen(s, x, y)) continue;
        seen.add(`${x},${y}`);
        queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
      return seen.size + s.stumps.length === s.rows.join('').replaceAll('#', '').length;
    };
    for (const tier of TIERS)
      for (const players of [2, 4])
        for (const layout of ARENAS[tier][setsOf(players)])
          expect(reached(layout, players)).toBe(true);
  });

  it('nobody can do it alone', () => {
    for (const tier of samples(TIERS, 2)) {
      const layout = ARENAS[tier].two[0]!;
      for (const alone of [0, 1]) {
        const s = playOut(
          crewIn(readLayout(layout, 2), tier, crewSec(tier)),
          CREW_RULES,
          [0, 1].map((p) => (p === alone ? crewBot : null)),
        );
        expect(s.end).toMatchObject({ won: false });
      }
    }
  }, 60_000);

  it('are picked and mirrored by the seed, the same on every device', () => {
    const seen = new Set(Array.from({ length: 60 }, (_, k) => layoutFor(3, 2, k * 13).join('')));
    expect(seen.size).toBeGreaterThan(8);
    expect(newCrew(4, 3, 99)).toEqual(newCrew(4, 3, 99));
  });

  it('its state can be sent to another device at any moment', () => {
    let k = 0;
    const s = playOut(newCrew(5, 3, 8), CREW_RULES, [crewBot, crewBot, crewBot], {
      each: (x) => (k++ % 30 ? x : (JSON.parse(JSON.stringify(x)) as CrewState)),
    });
    expect(s.end).toMatchObject({ won: true });
  });
});
