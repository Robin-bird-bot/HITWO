/**
 * Remember the Path's bot, for a player who's gone in an online hike
 * (88-minigames-online.md, section 1): it walks their hikers' turns a step at
 * a time, and now and then takes a wrong one.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { canWalk, isNext, sameTile, type RememberPathState, type Tile } from './logic';

const ONLINE = BALANCE.online.minigames.rememberPath;

export function rememberPathBot(
  s: RememberPathState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): Tile | null {
  if (!canWalk(s, seat)) {
    mem.at = undefined;
    return null;
  }
  const at = (mem.at as number | undefined) ?? time + ONLINE.botStepSec;
  mem.at = at;
  if (time < at) return null;
  mem.at = undefined;
  const right = s.path[s.pos + 1]!;
  const wrong: Tile[] = [];
  for (let r = 0; r < s.rows; r++)
    for (let c = 0; c < s.cols; c++)
      if (isNext(s, { c, r }) && !sameTile(right, { c, r })) wrong.push({ c, r });
  return !wrong.length || nextFloat(rng) < ONLINE.botRight ? right : pick(rng, wrong);
}
