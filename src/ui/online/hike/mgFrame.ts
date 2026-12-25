/**
 * What an online hike's screens read from the minigame's shared frame
 * (88-minigames-online.md, section 1; the frame itself is `net/mg.ts`).
 */
import { useMemo } from 'react';
import type { GameState } from '../../../engine';
import { isOnline, playerAt, type PlayerIndex } from '../../../engine/coop';
import { hashText } from '../../../engine/rng';
import { playerColor } from '../../../content/playerColors';
import type { CoopTeams } from '../../../minigames/coop';
import type { MinigameInfo } from '../../../minigames/types';
import { allIn, mgHikeOf, newFrame, turnNow, turnOf, type MgFrame } from '../../../net/mg';
import { useMgFrame } from '../onlineStore';
import { meOf, nameOfPlayer } from '../trail';
import type { ReadyChip } from './ReadyStrip';

/** The game's seed: the same on every device, and another for each player's go. */
export function mgSeed(id: string, seed: number, turn = 0): number {
  return hashText(`${seed}|${id}|${turn}`) >>> 1;
}

/** The frame of the challenge that's open, or a new one until the host's comes. */
export function useFrame(state: GameState): { frame: MgFrame; hike: ReturnType<typeof mgHikeOf> } {
  const got = useMgFrame();
  const hike = useMemo(() => (isOnline(state) ? mgHikeOf(state) : null), [state]);
  const id = hike?.id ?? '';
  const mode = hike?.mode;
  const frame = useMemo(() => (got?.id === id ? got : newFrame(id, mode)), [got, id, mode]);
  return { frame, hike };
}

/** The frame's strip: who's READY in the pop-up, and who has pressed CONTINUE at the end. */
export function frameChips(
  state: GameState,
  frame: MgFrame,
  hike: NonNullable<ReturnType<typeof mgHikeOf>>,
): ReadyChip[] | null {
  const chip = (seat: number, ready: boolean): ReadyChip => ({
    name: nameOfPlayer(state, seat as PlayerIndex),
    colorId: playerAt(state.coop!, seat as PlayerIndex).colorId,
    ready,
    me: seat === meOf(state),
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
export function myGo(state: GameState, frame: MgFrame): boolean {
  if (!frame.turns) return false;
  if (frame.mode === 'one') return !allIn(frame);
  const me = meOf(state);
  if (frame.mode === 'each') return frame.results[turnOf(frame, me)] === null;
  return frame.turns[turnNow(frame)]?.seat === me;
}

/**
 * One player's hikers as pass and play's teams (72, section 7.4): they share
 * their player's color, so a game that counts by color counts them together.
 * With one player in it, nothing is handed over and no time is split.
 */
export function oneTeam(state: GameState, seat: PlayerIndex, hikers: readonly string[]): CoopTeams {
  const side = {
    name: nameOfPlayer(state, seat),
    color: playerColor(playerAt(state.coop!, seat).colorId).shade,
  };
  return {
    owners: Object.fromEntries(hikers.map((id) => [id, 0 as const])),
    first: 0,
    players: [side, side],
  };
}
