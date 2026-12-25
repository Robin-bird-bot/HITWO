/**
 * Sort Resource's bot (89-co-op-games.md, section 3.7): it knows every
 * answer. It tries its tools on the things that need them first, then drops
 * its own things into its own bins, taking [4 to 7] s over each. Now and then
 * it moves one to a corner first (3.9).
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat, roll } from '../../../engine/rng';
import type { CoopBot } from '../frame';
import { cooling, taken, type SortAct, type SortState } from './logic';
import { needsTool } from './table';

const { bot: BOT } = BALANCE.coopGames.sortResource;

export const sortBot: CoopBot<SortState, SortAct> = (s, place, mem, rng) => {
  const { table, time } = s;
  // A player who left with something in hand: it goes back on the table.
  const left = s.carried.findIndex((c, i) => c?.by === place && !s.sorted[i]);
  if (left >= 0) return { k: 'letGo', thing: left };
  const itemSec = BOT.itemSec[table.tier];
  // They don't all start at once.
  const begin = (n: number) => time + n * (1 + place / table.players);
  mem.tool ??= begin(BOT.toolSec);
  mem.item ??= begin(itemSec);
  if (time >= (mem.tool as number)) {
    const tried = (mem.tried ??= {}) as Record<string, true>;
    for (const tool of table.hands[place]!) {
      if (cooling(s, place, tool) > 0) continue;
      const it = table.things.find(
        (x) => !s.sorted[x.id] && !tried[`${tool}|${x.id}`] && needsTool(table, x, tool),
      );
      if (!it) continue;
      tried[`${tool}|${it.id}`] = true;
      mem.tool = time + BOT.toolSec;
      return { k: 'use', tool, thing: it.id };
    }
  }
  if (time < (mem.item as number)) return null;
  const it = table.things.find(
    (x) =>
      !s.sorted[x.id] &&
      !taken(s, x.id, place) &&
      table.bins.some((b) => b.owner === place && b.label === x.bin),
  );
  if (!it) return null;
  if (mem.about !== it.id) {
    mem.about = it.id;
    if (roll(rng, BOT.moveChance)) {
      mem.item = time + BOT.toolSec;
      const near = () => (roll(rng, 0.5) ? 0 : 0.85) + 0.15 * nextFloat(rng);
      return { k: 'move', thing: it.id, x: near(), y: near() };
    }
  }
  mem.item = time + itemSec;
  return { k: 'drop', thing: it.id, bin: it.bin };
};
