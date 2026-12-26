/**
 * What an online hike's screens read from the minigame's shared frame
 * (88-minigames-online.md, section 1; the frame itself is `net/mg.ts`).
 */
import { useMemo } from 'react';
import type { GameState } from '../../../engine';
import { isOnline } from '../../../engine/coop';
import { hashText } from '../../../engine/rng';
import { playerColor, type PlayerColorId } from '../../../content/playerColors';
import type { CoopTeams } from '../../../minigames/coop';
import { wayOf } from '../../../minigames/online';
import type { MinigameInfo } from '../../../minigames/types';
import {
  allIn,
  mgHikeOf,
  newFrame,
  turnNow,
  turnOf,
  type MgFrame,
  type MgHike,
} from '../../../net/mg';
import { useMgFrame } from '../onlineStore';
import { meOf } from '../trail';
import type { ReadyChip } from './ReadyStrip';

/**
 * What a minigame's screens need to know of the players: who they are, and
 * who's in the game. A hike's (`hikeMgRoom`), or the Gallery's with friends
 * (`gallery/friends.ts`), which has no hike.
 */
export interface MgRoom {
  /** This device's player (their seat). */
  me: number;
  /** What the game's seed comes from: the same on every device. */
  seed: number;
  /** Everyone, by seat. */
  players: readonly { name: string; colorId: PlayerColorId }[];
  /** Seats someone else plays for now. */
  out: readonly number[];
  /** The minigame that's open: who's in it, and who's here. */
  hike: MgHike | null;
}

/** An online hike's open challenge. */
export const hikeMgRoom = (state: GameState): MgRoom => ({
  me: meOf(state),
  seed: state.seed,
  players: state.coop?.players ?? [],
  out: state.coop?.out ?? [],
  hike: isOnline(state) ? mgHikeOf(state) : null,
});

export const useHikeMgRoom = (state: GameState): MgRoom =>
  useMemo(() => hikeMgRoom(state), [state]);

/** The game's seed: the same on every device, and another for each player's go. */
export function mgSeed(id: string, seed: number, turn = 0): number {
  return hashText(`${seed}|${id}|${turn}`) >>> 1;
}

/**
 * The seed of one turn (`turn`: whose, in the frame's `turns`). In a game
 * everyone's in, and on one map (96, section 1), it's the same for all of them.
 */
export const playSeed = (
  info: Pick<MinigameInfo, 'online'>,
  id: string,
  seed: number,
  turn: number,
): number => mgSeed(id, seed, ['live', 'ghost'].includes(wayOf(info)) ? 0 : turn);

/** The frame of the minigame that's open, or a new one until the host's comes. */
export function useFrame(hike: MgHike | null): MgFrame {
  const got = useMgFrame();
  const id = hike?.id ?? '';
  const mode = hike?.mode;
  return useMemo(() => (got?.id === id ? got : newFrame(id, mode)), [got, id, mode]);
}

/** The frame's strip: who's READY in the pop-up, and who has pressed CONTINUE at the end. */
export function frameChips(
  room: MgRoom,
  frame: MgFrame,
  /** Seats practicing first (94, section 2.5). */
  practicing: readonly number[] = [],
  /** Watches one of them (97, section 4.2). */
  onWatch?: (seat: number) => void,
): ReadyChip[] | null {
  const { hike } = room;
  if (!hike) return null;
  const chip = (seat: number, ready: boolean): ReadyChip => ({
    ...room.players[seat]!,
    ready,
    me: seat === room.me,
    ...(practicing.includes(seat)
      ? { practicing: true, ...(onWatch ? { onWatch: () => onWatch(seat) } : {}) }
      : {}),
  });
  if (!frame.turns) return hike.turns.map((t) => chip(t.seat, frame.ready.includes(t.seat)));
  return allIn(frame) ? hike.here.map((p) => chip(p, frame.seen.includes(p))) : null;
}

/** The bot starts at once: no Line up to wait for, and no 3, 2, 1. */
export function botInfo(info: MinigameInfo): MinigameInfo {
  const bot = { ...info };
  delete bot.lineUp;
  delete bot.countIn;
  return bot;
}

/** Is this device's player in the middle of their go? (In a game everyone's in, everyone is.) */
export function myGo(me: number, frame: MgFrame): boolean {
  if (!frame.turns) return false;
  if (frame.mode === 'one') return !allIn(frame);
  if (frame.mode === 'each') return frame.results[turnOf(frame, me)] === null;
  return frame.turns[turnNow(frame)]?.seat === me;
}

/**
 * One player's hikers as pass and play's teams (72, section 7.4): they share
 * their player's color, so a game that counts by color counts them together.
 * With one player in it, nothing is handed over and no time is split.
 */
export function oneTeam(room: MgRoom, seat: number, hikers: readonly string[]): CoopTeams {
  const player = room.players[seat]!;
  const side = { name: player.name, color: playerColor(player.colorId).shade };
  return {
    owners: Object.fromEntries(hikers.map((id) => [id, 0 as const])),
    first: 0,
    players: [side, side],
  };
}
