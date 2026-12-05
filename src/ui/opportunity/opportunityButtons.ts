/**
 * The one-button window's buttons (47-opportunities-and-new-challenges.md,
 * section 7.1): one big button per hiker, with its words ("TAKE A NAP"), or
 * USED for a hiker who has used it, GOING for Secret Tunnel's, ALREADY ACTED
 * at Hot Springs, and "2 LEFT" on Predator's Den. Pure, so it's tested.
 */
import { CARDS } from '../../content';
import { validateAction, type Action, type GameState, type Hiker, type TileId } from '../../engine';
import { challengeHikers } from '../../engine/challenges/resolve';
import type { ChallengeDef } from '../../engine/challenges/types';

export type ButtonState = 'ready' | 'used' | 'going' | 'acted' | 'gone' | 'blocked';

export interface OpportunityButton {
  hiker: Hiker;
  /** TAKE A NAP, USED, GOING, ALREADY ACTED. */
  label: string;
  state: ButtonState;
  /** Predator's Den: presses left. */
  left?: number;
  /** What a press does (when it can). */
  action?: Action;
  /** Why it can't be pressed (the engine's words). */
  why?: string;
}

/** Which window: the open card, or Hot Springs from the encounter button (no card open). */
export type OpportunityView = { kind: 'open' } | { kind: 'springs'; tileId: TileId };

/** The card the window shows. */
export function viewCard(state: GameState, view: OpportunityView): ChallengeDef | undefined {
  const id =
    view.kind === 'open'
      ? state.challenge?.cardId
      : state.section.tiles[view.tileId]?.revealedCard?.cardId;
  const card = id ? CARDS[id] : undefined;
  return card && card.kind === 'opportunity' ? card : undefined;
}

/** Hot Springs' soaks left. */
export function soaksLeft(state: GameState, view: OpportunityView): number | undefined {
  return view.kind === 'open'
    ? state.challenge?.soaks
    : state.section.tiles[view.tileId]?.revealedCard?.soaks;
}

export function opportunityButtons(state: GameState, view: OpportunityView): OpportunityButton[] {
  const card = viewCard(state, view);
  if (!card) return [];
  const open = view.kind === 'open' ? state.challenge : undefined;
  const hikers = open
    ? challengeHikers(state, open)
    : state.hikers.filter(
        (h) => view.kind === 'springs' && h.tileId === view.tileId && h.status === 'active',
      );
  const button = card.buttons?.[0];
  return hikers.map((h): OpportunityButton => {
    // Hot Springs: a soak is the hiker's action.
    if (card.soaks) {
      const soaks = soaksLeft(state, view) ?? 0;
      if (soaks <= 0) return { hiker: h, label: 'GONE', state: 'gone' };
      if (h.acted) return { hiker: h, label: 'ALREADY ACTED', state: 'acted' };
      return ready(state, h, 'SOAK', { type: 'soak', hikerId: h.id });
    }
    if (!open || !button) return { hiker: h, label: 'USED', state: 'used' };
    const presses = open.presses?.[`${button.id}:${h.id}`] ?? 0;
    if (button.kind === 'go' && open.going?.includes(h.id)) {
      return { hiker: h, label: 'GOING', state: 'going' };
    }
    if (open.usedBy?.includes(h.id) && (button.kind !== 'raiseRandom' || !presses)) {
      return { hiker: h, label: 'USED', state: 'used' };
    }
    const left = button.max !== undefined ? button.max - presses : undefined;
    if (left !== undefined && left <= 0) return { hiker: h, label: 'USED', state: 'used' };
    const press: Action = { type: 'pressButton', button: button.id, hikerId: h.id };
    return {
      ...ready(state, h, button.label, press),
      ...(button.kind === 'raiseRandom' && left !== undefined ? { left } : {}),
    };
  });
}

function ready(state: GameState, h: Hiker, label: string, action: Action): OpportunityButton {
  const why = validateAction(state, action);
  return why
    ? { hiker: h, label, state: 'blocked', why }
    : { hiker: h, label, state: 'ready', action };
}
