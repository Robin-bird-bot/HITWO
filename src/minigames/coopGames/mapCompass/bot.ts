/**
 * Map & Compass's bot (89-co-op-games.md, section 8). A walker's follows its
 * trail as if someone were reading it out, listening a moment at each turn. A
 * map reader's can't talk, so it hands the walkers a small map.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat } from '../../../engine/rng';
import type { CoopBot } from '../frame';
import type { Way } from '../walk';
import { along, lengthOf, pointAt } from './forest';
import { walkerAt, type MapAct, type MapState } from './logic';

const BOT = BALANCE.coopGames.mapCompass.bot;

interface Mem {
  handed?: boolean;
  /** The corner it's walking to. */
  corner?: number;
  lostAt?: number | null;
  until?: number;
  ways?: string;
}

export const mapBot: CoopBot<MapState, MapAct> = (s, place, memory, rng, time) => {
  const mem = memory as Mem;
  const i = walkerAt(place);
  if (i === null) {
    if (mem.handed) return null;
    mem.handed = true;
    return { k: 'hand' };
  }
  const w = s.walkers[i];
  const trail = s.forest.trails[i];
  if (!w || !trail || s.end) return null;
  const say = (ways: readonly Way[]): MapAct | null => {
    if (ways.join() === mem.ways) return null;
    mem.ways = ways.join();
    return { k: 'hold', ways };
  };
  if (w.there) return say([]);
  // Lost: it starts again from the landmark it was taken back to.
  if (w.lostAt !== (mem.lostAt ?? null)) {
    mem.lostAt = w.lostAt;
    mem.corner = undefined;
  }
  const { at } = along(trail, w);
  const cornerAt = (k: number) => lengthOf(trail.slice(0, k + 1));
  let corner = mem.corner ?? 1;
  while (corner < trail.length - 1 && cornerAt(corner) < at + 0.45) corner++;
  if (mem.corner !== corner) {
    mem.corner = corner;
    mem.until = time + BOT.turnSec + BOT.turnMore * nextFloat(rng);
  }
  if (time < (mem.until ?? 0)) return say([]);
  const to = pointAt(trail, Math.min(cornerAt(corner), Math.max(cornerAt(corner - 1), at) + 1));
  const [dx, dy] = [to.x - w.x, to.y - w.y];
  // Straight on, unless it's well off the line: it has to be free to go round a tree.
  const ways: Way[] = [];
  if (Math.abs(dx) > 0.55) ways.push(dx > 0 ? 1 : 3);
  if (Math.abs(dy) > 0.55) ways.push(dy > 0 ? 2 : 0);
  if (!ways.length) ways.push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
  return say(ways);
};
