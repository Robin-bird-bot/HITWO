/**
 * SKIP THIS STEP (49-tutorial-gallery-and-rewards.md, section 9.4): "a small
 * SKIP THIS STEP link does it for them". For the game actions it can do in one
 * go (a move, a Move All, ending the phase, tending, sleeping, eating, giving,
 * an ability, a switch, learning a step, buying, picking a crate), the action
 * that does it; otherwise null, and the tutorial just moves on. A box that
 * takes any of a list tries each in turn. Pure.
 */
import { abilitiesFor, validateAction, type Action, type GameState, type HikerId } from '../engine';
import { adjacentTileIds } from '../engine/map';
import { heldTraits, treesOf } from '../engine/trails';
import type { TutWait } from '../content/tutorial/types';
import { actionsOf } from './run';

/** The first of these the game allows, if any. */
const firstAllowed = (state: GameState, actions: readonly Action[]): Action | null =>
  actions.find((a) => validateAction(state, a) === null) ?? null;

type Hiker = GameState['hikers'][number];

/** One action type, done by `who` (the box's hiker, else every hiker in party order). */
function skipOne(state: GameState, type: Action['type'], who: readonly Hiker[]): Action | null {
  const each = (make: (h: Hiker) => Action[]): Action | null =>
    firstAllowed(state, who.flatMap(make));
  switch (type) {
    case 'move':
      return each((h) =>
        adjacentTileIds(state.section, h.tileId).map((toTileId) => ({
          type: 'move',
          hikerId: h.id,
          toTileId,
        })),
      );
    case 'moveAll':
      // The first hiker who can lead, with everyone on their tile.
      return each((lead) => {
        const bring = state.hikers
          .filter((h) => h.id !== lead.id && h.tileId === lead.tileId && h.status === 'active')
          .map((h) => h.id);
        return adjacentTileIds(state.section, lead.tileId).map((toTileId) => ({
          type: 'moveAll',
          hikerId: lead.id,
          toTileId,
          bring,
        }));
      });
    case 'endPhase':
    case 'sleepAll':
    case 'rollLevel':
      return firstAllowed(state, [{ type }]);
    case 'tend':
    case 'sleep':
      return each((h) => [{ type, hikerId: h.id }]);
    case 'eat':
      return each((h) =>
        h.inventory.bag.map((it) => ({ type: 'eat', hikerId: h.id, itemUid: it.uid })),
      );
    case 'give':
      return each((h) =>
        h.inventory.bag.flatMap((it) =>
          state.hikers
            .filter((to) => to.id !== h.id && to.tileId === h.tileId)
            .map((to): Action => ({ type: 'give', fromId: h.id, toId: to.id, itemUid: it.uid })),
        ),
      );
    case 'useAbility':
      // Abilities that need a choice made on screen are left to the player.
      return each((h) =>
        abilitiesFor(state, h)
          .filter((a) => !a.choices)
          .map((a) => ({ type: 'useAbility', hikerId: h.id, abilityId: a.ability.id })),
      );
    case 'toggleTrait':
      return each((h) =>
        heldTraits(h).map((traitId) => ({ type: 'toggleTrait', hikerId: h.id, traitId })),
      );
    case 'learnStep':
      return each((h) =>
        (treesOf(h)?.trees ?? []).flatMap((t) =>
          t.steps.map((s): Action => ({ type: 'learnStep', hikerId: h.id, stepId: s.id })),
        ),
      );
    case 'buy': {
      const st = state.station;
      if (!st) return null;
      const offers = [...st.items, ...st.bundles, ...st.blueprints];
      return each((h) => offers.map((o) => ({ type: 'buy', offerId: o.id, hikerId: h.id })));
    }
    case 'pickCrate': {
      const offer = state.crates;
      if (!offer) return null;
      return each((h) =>
        offer.crates.map((_, index) => ({ type: 'pickCrate', hikerId: h.id, index })),
      );
    }
    default:
      return null;
  }
}

export function skipAction(
  wait: TutWait | undefined,
  state: GameState | null,
  selected?: HikerId | null,
): Action | null {
  if (!state || !wait || wait.kind !== 'action') return null;
  const id = wait.hiker ?? selected;
  const who = id ? state.hikers.filter((h) => h.id === id) : state.hikers;
  for (const type of actionsOf(wait)) {
    const action = skipOne(state, type, who);
    if (action) return action;
  }
  return null;
}
