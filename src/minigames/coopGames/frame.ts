/**
 * What every co-op game shares (89-co-op-games.md, section 2). Pure.
 *
 * - **Places:** each player has one, by where their hiker is in the line, and
 *   it's their role. A player with two hikers has one place: the first of
 *   theirs in the line plays it, and the other rides along with the same
 *   result.
 * - **Rules:** a co-op game's rules know places (0 is the first), not seats.
 *   `bySeat` makes them the shared engine's (`minigames/shared.ts`), so every
 *   device runs the same game and only what players do is sent.
 * - **Bots:** one for each place. It plays for a player who's gone, and every
 *   place in the pop-up's demo.
 */
import { swap } from '../lineup';
import { DEFAULT_PLAYER_COLORS } from '../../content/playerColors';
import { DEFAULT_PARTY } from '../../content/roster';
import type { RngState } from '../../engine/types';
import { spotHiker } from '../hikers';
import type { SharedRules } from '../shared';
import type { MinigameHiker, MinigameInfo, MinigameSettings } from '../types';

/** Two to four players (section 2). */
export const COOP_PLAYERS_MIN = 2;
export const COOP_PLAYERS_MAX = 4;

export interface CoopPlace {
  /** The player's seat; with pretend players, their number. */
  seat: number;
  /** Who plays it: the first of the player's hikers in the line. */
  hiker: MinigameHiker;
  /** The player's other hikers: they ride along. */
  riders: readonly MinigameHiker[];
}

/**
 * A game that pairs (98-new-games.md, section 6.1) with one player: they have
 * all of it, on one device, and there are no jobs to share out. `seats`: the
 * players in it, or null on one device.
 */
export const playedAlone = (
  info: Pick<MinigameInfo, 'pairs'>,
  settings: MinigameSettings,
  seats: readonly unknown[] | null | undefined,
): boolean => !!info.pairs && (seats ? seats.length < 2 : Number(settings.devices) !== 2);

/** Whose hikers are whose. */
export interface SeatHikers {
  seat: number;
  hikers: readonly string[];
}

/**
 * The places in the line. With no `players` (one device: the demo, or the
 * testing tab) every hiker is a player of their own, and a made-up hiker
 * joins one who's alone.
 */
export function placesOf(
  line: readonly MinigameHiker[],
  players?: readonly SeatHikers[] | null,
  /** One player has all of it (`playedAlone`): the first hiker's place, and the rest ride along. */
  alone = false,
): CoopPlace[] {
  if (!players && alone) {
    const [first = spotHiker(DEFAULT_PARTY[0]!.id, 0, DEFAULT_PLAYER_COLORS), ...riders] = line;
    return [{ seat: 0, hiker: first, riders }];
  }
  if (!players) {
    const each = line.slice(0, COOP_PLAYERS_MAX);
    for (const h of DEFAULT_PARTY) {
      if (each.length >= COOP_PLAYERS_MIN) break;
      if (!each.some((x) => x.id === h.id))
        each.push(spotHiker(h.id, each.length, DEFAULT_PLAYER_COLORS));
    }
    return each.map((hiker, seat) => ({ seat, hiker, riders: [] }));
  }
  const places: CoopPlace[] = [];
  for (const h of line) {
    const seat = players.find((p) => p.hikers.includes(h.id))?.seat;
    if (seat === undefined) continue;
    const at = places.findIndex((p) => p.seat === seat);
    if (at < 0) places.push({ seat, hiker: h, riders: [] });
    else places[at] = { ...places[at]!, riders: [...places[at]!.riders, h] };
  }
  return places;
}

/**
 * A player takes place `to` in the line, and whoever had it takes theirs:
 * they swap jobs. Each player's hikers stay together, in their own order.
 */
export function swapJobs(
  line: readonly string[],
  players: readonly SeatHikers[],
  seat: number,
  to: number,
): string[] {
  const rows: number[] = [];
  for (const id of line) {
    const s = players.find((p) => p.hikers.includes(id))?.seat;
    if (s !== undefined && !rows.includes(s)) rows.push(s);
  }
  const from = rows.indexOf(seat);
  if (from < 0 || to < 0 || to >= rows.length) return [...line];
  return swap(rows, from, to).flatMap((s) =>
    line.filter((id) => players.find((p) => p.hikers.includes(id))?.seat === s),
  );
}

export interface CoopRules<S, A> {
  /** How long a step is (s). */
  sec: number;
  step(s: S, dt: number): S;
  /** What the player in this place did. One that can't be done leaves the game as it was. */
  act(s: S, a: A, place: number): S;
  over(s: S): boolean;
}

/** The same rules by seat, for the shared engine. A player who isn't in it can't do anything. */
export const bySeat = <S, A>(
  rules: CoopRules<S, A>,
  /** Each place's seat. */
  seats: readonly number[],
): SharedRules<S, A> => ({
  sec: rules.sec,
  step: rules.step,
  over: rules.over,
  act: (s, a, seat) => {
    const place = seats.indexOf(seat);
    return place < 0 ? s : rules.act(s, a, place);
  },
});

/** What a bot remembers between looks. */
export type CoopMemory = Record<string, unknown>;

/**
 * A place's bot: what it does now, or null. `time` is seconds since it
 * started. It looks as often as the game is drawn, so it paces itself.
 */
export type CoopBot<S, A> = (
  game: S,
  place: number,
  mem: CoopMemory,
  rng: RngState,
  time: number,
) => A | null;
