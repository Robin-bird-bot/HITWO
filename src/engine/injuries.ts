/**
 * Where injuries come from, and Black Diamond's party injuries
 * (59-injuries-slots-and-black-diamond.md, sections 1 and 3).
 *
 * - Every injury says where it came from (`InjurySource`), as data: the
 *   injury flash picks its icon and words from it.
 * - On Black Diamond the party shares a few injury slots (the level's
 *   `partyInjuries`). While one is empty, an injury fills it instead of
 *   reaching the hiker. With every slot full, the hiker takes it as usual
 *   (and Black Diamond's limit of 1 knocks them out). Each new area, and each
 *   Endless loop, empties one.
 */
import { difficultyOf } from '../config/difficulty';
import { pushEvent } from './log';
import type { GameState, Hiker, InjurySource } from './types';

/** A card's source: its minigame's (the game's icon), or the card's own. */
export function cardSource(card: {
  readonly id: string;
  readonly minigame?: { readonly game: string } | undefined;
}): InjurySource {
  return card.minigame
    ? { kind: 'minigame', id: card.minigame.game }
    : { kind: 'card', id: card.id };
}

/** The hike's party injury rule (Black Diamond's), or null. */
export const partyInjuryRule = (state: GameState) => difficultyOf(state).partyInjuries;

/** The party's injury slots on this hike: 0 when it has none. */
export const partySlots = (state: GameState): number => partyInjuryRule(state)?.slots ?? 0;

/** How many of the party's slots are filled. */
export const partyFilled = (state: GameState): number =>
  partyInjuryRule(state) ? (state.partyInjuries?.filled ?? 0) : 0;

/** Every party slot is filled: the next injury reaches its hiker (and knocks them out). */
export function partyInjuriesFull(state: GameState): boolean {
  const slots = partySlots(state);
  return slots > 0 && partyFilled(state) >= slots;
}

/**
 * Fills an empty party slot with this hiker's injury, if the hike has them.
 * True when it did: the hiker's own injuries don't change.
 */
export function fillPartySlot(
  state: GameState,
  hiker: Hiker,
  cause: string,
  source: InjurySource,
): boolean {
  const slots = partySlots(state);
  if (slots <= 0) return false;
  const party = (state.partyInjuries ??= { filled: 0 });
  if (party.filled >= slots) return false;
  party.filled += 1;
  pushEvent(state, {
    kind: 'partyInjury',
    hikerId: hiker.id,
    filled: party.filled,
    slots,
    cause,
    source,
  });
  return true;
}

/** A new area, or Endless's next loop: the party gets back a filled slot (or the level's number). */
export function healPartyInjury(state: GameState): void {
  const rule = partyInjuryRule(state);
  const party = state.partyInjuries;
  if (!rule || !party || party.filled <= 0 || rule.backEachArea <= 0) return;
  party.filled = Math.max(0, party.filled - rule.backEachArea);
  pushEvent(state, { kind: 'partyInjuryHealed', filled: party.filled, slots: rule.slots });
}
