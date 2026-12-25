/**
 * What an online hike says out loud as the others play (87-online-co-op.md,
 * sections 4.3 to 5.4), pure so it can be tested without a page: the toasts
 * one action brings to this player's screen.
 */
import type { Action, GameState } from '../../../engine';
import { ownerOf, playerAt, type PlayerIndex } from '../../../engine/coop';
import { ITEMS } from '../../../content/items';
import { RESOURCES } from '../../../content/resources';
import { gave, HERE_WE_GO, REQUEST, SOLD_OUT, soldOutTo, VOTE, voteKind } from '../onlineWords';
import { answersTo, meOf, nameOfPlayer } from '../trail';

export interface OnlineToast {
  text: string;
  /** In capitals, large, for a moment (HERE WE GO). */
  big?: boolean;
  /** Over the line, in capitals (SOLD OUT). */
  title?: string;
}

const hikerName = (s: GameState, id: string) => s.hikers.find((h) => h.id === id)?.name ?? id;

/** What was given, as the toast names it: `2 Wood`, `Trail Mix`. */
function givenWhat(before: GameState, a: Extract<Action, { type: 'give' }>): string | null {
  if (a.resource) {
    const name = RESOURCES.find((r) => r.id === a.resource)?.name ?? a.resource;
    return `${a.count ?? 1} ${name}`;
  }
  const from = before.hikers.find((h) => h.id === a.fromId);
  const item = from?.inventory.bag.find((i) => i.uid === a.itemUid);
  return item ? (ITEMS[item.itemId]?.name ?? null) : null;
}

/** The toasts for one action, on this device. */
export function toastsFor(
  action: Action,
  before: GameState,
  after: GameState,
  by: PlayerIndex,
): OnlineToast[] {
  if (!before.coop || !after.coop) return [];
  const me = meOf(before);
  const out: OnlineToast[] = [];
  // Everyone's done, and there was a move to make.
  if (action.type === 'done' && Object.keys(before.coop.plans ?? {}).length) {
    const landed = after.log.some(
      (e) =>
        e.id >= before.nextEventId &&
        (e.kind === 'move' || e.kind === 'moved' || e.kind === 'calledOff'),
    );
    if (landed) out.push({ text: HERE_WE_GO, big: true });
  }
  // Someone else's gift to a hiker of mine.
  if (action.type === 'give' && by !== me && ownerOf(before, action.toId) === me) {
    const what = givenWhat(before, action);
    if (what)
      out.push({ text: gave(nameOfPlayer(before, by), hikerName(before, action.toId), what) });
  }
  // What the others said about the hikers I asked for.
  if (action.type === 'answerRequest') {
    for (const { hikerId, coming } of answersTo(before, after)) {
      const name = hikerName(before, hikerId);
      out.push({ text: '', title: coming ? REQUEST.coming(name) : REQUEST.staying(name) });
    }
  }
  // A vote someone turned down (whoever asked can take it back without a word).
  if (action.type === 'vote' && !action.yes && before.coop.vote && before.coop.vote.by !== by) {
    out.push({
      text: VOTE.refused(playerAt(before.coop, by).name, voteKind(before.coop.vote.action)),
    });
  }
  return out;
}

/** One thing in a shop, so two players' reach for the last one can be told apart from any other. */
export function shopKey(action: Action, state: GameState): string | null {
  const at = 'hikerId' in action && state.hikers.find((h) => h.id === action.hikerId)?.tileId;
  switch (action.type) {
    case 'buy':
      return `station:${state.sectionIndex}:${action.offerId}`;
    case 'merchantBuy':
      return `merchant:${at}:${action.offerId}`;
    case 'trade':
      return `trader:${at}:${action.tradeIndex}`;
    default:
      return null;
  }
}

/** Another player got the last one first (section 4.2). */
export const soldOutToast = (state: GameState, by: PlayerIndex): OnlineToast => ({
  title: SOLD_OUT,
  text: soldOutTo(nameOfPlayer(state, by)),
});
