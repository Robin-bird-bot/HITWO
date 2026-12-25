/**
 * Reading Trail Crew's arenas (89-co-op-games.md, section 5.3). They're in
 * `arenas.ts`, as rows of text; each is played as it is or mirrored.
 *
 * | | |
 * | --- | --- |
 * | `#` `.` | brush, trail |
 * | `1`–`4` | where each place in line starts |
 * | `L` `I` | a log lying across, or up and down |
 * | `R` `P` `C` | a rock, a puddle, a critter |
 * | `q` `l` | a rock in a puddle, a log on a rock |
 * | `W` `X` `Y` `Z` | a gate tied in the 1st to 4th place's color |
 * | `a` `k` `b` `w` | a stump with an axe, a pickaxe, a bucket or a whistle |
 */
import { nextFloat, seedRng } from '../../../engine/rng';
import type { Tier } from '../../types';
import type { Spot } from '../walk';
import { ARENAS } from './arenas';
import type { CrewTool, Stump } from './logic';

export type Layer = 'log' | 'rock' | 'puddle' | 'critter' | 'gate';
export type Layout = readonly string[];
export interface ArenaBlock extends Spot {
  layers: readonly Layer[];
  across: boolean;
  owner: number | null;
}
export interface Arena {
  rows: readonly string[];
  starts: readonly Spot[];
  blocks: readonly ArenaBlock[];
  stumps: readonly Stump[];
}

const BLOCKS: Readonly<Record<string, readonly Layer[]>> = {
  L: ['log'],
  I: ['log'],
  R: ['rock'],
  P: ['puddle'],
  C: ['critter'],
  q: ['puddle', 'rock'],
  l: ['log', 'rock'],
};
const GATES = 'WXYZ';
const STUMPS: Readonly<Record<string, CrewTool>> = {
  a: 'axe',
  k: 'pickaxe',
  b: 'bucket',
  w: 'whistle',
};

export function readLayout(layout: Layout, players: number): Arena {
  const starts: Spot[] = [];
  const blocks: ArenaBlock[] = [];
  const stumps: Stump[] = [];
  // Nobody has a whistle and there's none to find: no critters.
  const whistles = players > 3 || layout.some((row) => row.includes('w'));
  const rows = layout.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === '#') return '#';
        const gate = GATES.indexOf(ch);
        if (gate >= 0) blocks.push({ x, y, layers: ['gate'], across: true, owner: gate % players });
        else if (BLOCKS[ch] && (ch !== 'C' || whistles))
          blocks.push({ x, y, layers: BLOCKS[ch], across: ch !== 'I', owner: null });
        else if (STUMPS[ch])
          // The 4th in line brings the whistle: a second pickaxe is there instead.
          stumps.push({
            x,
            y,
            tool: ch === 'w' && players > 3 ? 'pickaxe' : STUMPS[ch],
          });
        else if (+ch >= 1 && +ch <= players) starts[+ch - 1] = { x, y };
        return '.';
      })
      .join(''),
  );
  return { rows, starts, blocks, stumps };
}

/** The same arena, left for right or top for bottom. */
export const mirrored = (layout: Layout, across: boolean, down: boolean): Layout => {
  const rows = across ? layout.map((row) => [...row].reverse().join('')) : [...layout];
  return down ? rows.reverse() : rows;
};

/** This game's arena: one of its tier's, for its number of players, mirrored or not. */
export function layoutFor(tier: Tier, players: number, seed: number): Layout {
  const rng = seedRng(seed ^ 0x7c3e);
  const all = ARENAS[tier][players > 2 ? 'more' : 'two'];
  const layout = all[Math.floor(nextFloat(rng) * all.length)]!;
  return mirrored(layout, nextFloat(rng) < 0.5, nextFloat(rng) < 0.5);
}
