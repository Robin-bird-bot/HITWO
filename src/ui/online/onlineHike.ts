/**
 * What the host's room starts a hike with (87-online-co-op.md, section 3):
 * everyone's hikers in their players' colors, and the players for
 * `state.coop`. Pure.
 */
import type { PlayerColorId } from '../../content/playerColors';
import type { CoopPlayer, CoopPlayers, PlayerIndex } from '../../engine/coop';
import type { HikerSetup } from '../../engine/newGame';
import type { SelectShared } from '../../net/selectRules';
import type { SessionState } from '../../net/session';
import { spotColorsOf, withPlayers } from '../coop/coopSetup';
import type { LevelPick } from '../levels/howHard';
import { startingParty } from '../select/selection';
import { playerName } from '../together/togetherWords';
import { colorsOf } from './onlineSelect';

/** The hike the host starts: the hikers, and the level with everyone and its slot in it. */
export interface OnlineHike {
  hikers: HikerSetup[];
  level: LevelPick;
}

/** The run's hikers from the room's picks, each with their player, in their color. */
export function hikersOf(shared: SelectShared): HikerSetup[] {
  const owners = shared.owners as PlayerIndex[];
  const colors = spotColorsOf(owners, colorsOf(shared));
  return withPlayers(startingParty(shared.party, shared.starts, colors), shared.party, owners);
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
