/**
 * Trail Map's bot, for a player who's gone in an online hike
 * (88-minigames-online.md, section 1): on their hikers' turns it turns one
 * tile at a time, first along that hiker's own trail from the trailhead,
 * then whatever else isn't right yet.
 */
import { BALANCE } from '../../config/balance';
import type { RngState } from '../../engine/types';
import {
  canTurn,
  pieceFor,
  solved,
  trailOrder,
  upNow,
  type TrailMapAct,
  type TrailMapState,
} from './logic';

const ONLINE = BALANCE.online.minigames.trailMap;

export function trailMapBot(
  s: TrailMapState,
  seat: number,
  mem: Record<string, unknown>,
  _rng: RngState,
  time: number,
): TrailMapAct | null {
  if (!canTurn(s, seat)) {
    mem.at = undefined;
    return null;
  }
  const at = (mem.at as number | undefined) ?? time + ONLINE.botSec;
  mem.at = at;
  if (time < at) return null;
  mem.at = time + ONLINE.botSec;
  // The board as it was made, to follow the hiker's own trail through it.
  const tiles = s.tiles.map((t) =>
    t.needs === undefined ? t : { ...t, turn: pieceFor(t.needs).turn },
  );
  const route = trailOrder({ ...s, tiles }, upNow(s) ?? '');
  const wrong = (cell: number) => !solved(s.tiles[cell]!);
  const cell = route.find(wrong) ?? s.tiles.findIndex((_, k) => wrong(k));
  return cell < 0 ? null : { cell, dir: 1 };
}
