// What gen.mjs plays the arenas with: the game's own rules and bot.
import { BALANCE } from '../../src/config/balance';
import { seedRng } from '../../src/engine/rng';
import { crewBot } from '../../src/minigames/coopGames/trailCrew/bot';
import {
  blocksLeft,
  crewIn,
  CREW_RULES,
  isClear,
  type CrewState,
} from '../../src/minigames/coopGames/trailCrew/logic';
import { readLayout, type Layout } from '../../src/minigames/coopGames/trailCrew/layouts';
import type { Tier } from '../../src/minigames/types';

export const TIERS = BALANCE.coopGames.trailCrew.tiers;

/** Bots play it: how long it took, what each did, and how often tools were swapped. */
export function play(layout: Layout, tier: Tier, players: number, on: readonly boolean[]) {
  const arena = readLayout(layout, players);
  let s: CrewState = crewIn(arena, tier, TIERS[tier].sec);
  const mem = arena.starts.map(() => ({}));
  const rng = seedRng(7);
  const cleared = arena.starts.map(() => 0);
  let swaps = 0;
  let since = 0;
  // Someone alone who can't do any more has done what they can.
  while (!s.end && (on.every(Boolean) || s.time - since < 9)) {
    for (let p = 0; p < players; p++) {
      if (!on[p]) continue;
      const a = crewBot(s, p, mem[p]!, rng, s.time);
      if (!a) continue;
      const was = s;
      s = CREW_RULES.act(s, a, p);
      if (s.hikers[p]!.tool !== was.hikers[p]!.tool) swaps++;
      // A critter's off its spot a moment after the whistle.
      const whistled = s.blocks.some(
        (b, i) => b.runs !== null && was.blocks[i]!.runs === null && !isClear(was.blocks[i]!),
      );
      if (whistled || blocksLeft(s) < blocksLeft(was)) {
        cleared[p]!++;
        since = s.time;
      }
    }
    s = CREW_RULES.step(s, CREW_RULES.sec);
  }
  return {
    won: !!s.end?.won,
    sec: s.time,
    left: blocksLeft(s),
    blocks: arena.blocks.length,
    cleared,
    swaps,
    /** What was still in the way, and where everyone was. */
    stuck: { blocks: s.blocks.filter((b) => b.layers.length), hikers: s.hikers },
  };
}
