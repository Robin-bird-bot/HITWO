/**
 * Sort Resource's bot (89-co-op-games.md, section 3.7): it knows every
 * answer. It tries its tools on the things that need them first, then drops
 * its own things into its own bins, taking [4 to 7] s over each.
 */
import { BALANCE } from '../../../config/balance';
import type { CoopBot } from '../frame';
import { cooling, type SortAct, type SortState } from './logic';
import { needsTool } from './table';

const { bot: BOT } = BALANCE.coopGames.sortResource;

export const sortBot: CoopBot<SortState, SortAct> = (s, place, mem) => {
  const { table, time } = s;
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
    (x) => !s.sorted[x.id] && table.bins.some((b) => b.owner === place && b.label === x.bin),
  );
  if (!it) return null;
  mem.item = time + itemSec;
  return { k: 'drop', thing: it.id, bin: it.bin };
};
