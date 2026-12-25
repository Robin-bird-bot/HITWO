/**
 * What the host's room starts a hike with (87-online-co-op.md, section 3):
 * everyone's hikers in their players' colors, and the players for
 * `state.coop`. Pure.
 */
import type { PlayerColorId } from '../../content/playerColors';
import type { CoopPlayer, CoopPlayers, PlayerIndex } from '../../engine/coop';
import type { Action } from '../../engine/types';
import type { HikerSetup } from '../../engine/newGame';
import type { SelectShared } from '../../net/selectRules';
import type { RoomSettings } from '../../net/roomSettings';
import type { SessionState } from '../../net/session';
import { spotColorsOf, withPlayers } from '../coop/coopSetup';
import { lengthOn, type LevelPick } from '../levels/howHard';
import { startingParty } from '../select/selection';
import { playerName } from '../together/togetherWords';
import { colorsOf } from './onlineSelect';

/** The hike the host starts: the hikers, and the level with everyone and its slot in it. */
export interface OnlineHike {
  hikers: HikerSetup[];
  level: LevelPick;
}

/** The settings board's pick: a level and its length, or Custom's rules on Medium, as the menu's. */
export function levelOf(board: RoomSettings): LevelPick {
  if (board.level !== 'custom') {
    return { difficulty: board.level, length: lengthOn(board.level, board.length) };
  }
  const preset = board.preset === null ? null : (board.presets[board.preset] ?? null);
  return {
    difficulty: 'medium',
    length: 'normal',
    custom: { rules: board.rules, preset },
  };
}

/** The run's hikers from the room's picks, each with their player, in their color. */
export function hikersOf(shared: SelectShared): HikerSetup[] {
  // A spot with no player has no hiker, so nobody's is never read as the host's.
  const owners = shared.owners.map((o) => o ?? 0) as PlayerIndex[];
  const colors = spotColorsOf(owners, colorsOf(shared));
  return withPlayers(startingParty(shared.party, shared.starts, colors), shared.party, owners);
}

/**
 * CONTINUE HIKE's action (93-co-op-continue-and-resume.md, section 2.4): the
 * room's seats, which are the save's places by now, and who's here.
 */
export function resumeAction(
  state: SessionState,
  hostPass: string,
  room: string,
): Extract<Action, { type: 'resumeOnline' }> {
  return {
    type: 'resumeOnline',
    players: state.seats.map((seat, i): CoopPlayer => ({
      passId: i === 0 ? hostPass : seat.pass,
      name: playerName(seat.card, i + 1),
      colorId: seat.card.colorId as PlayerColorId,
    })) as unknown as CoopPlayers,
    here: state.seats.flatMap((x, i) => (x.away || x.gone ? [] : [i as PlayerIndex])),
    room,
  };
}

/** Everyone for `state.coop`, in the colors they picked. */
export function playersOf(
  state: SessionState,
  shared: SelectShared,
  hostPass: string,
): CoopPlayers {
  return state.seats.map((seat, i): CoopPlayer => ({
    passId: i === 0 ? hostPass : seat.pass,
    name: playerName(seat.card, i + 1),
    colorId: (shared.colors[i] ?? seat.card.colorId) as PlayerColorId,
  })) as unknown as CoopPlayers;
}
