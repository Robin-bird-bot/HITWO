/**
 * What the trade window holds (97-co-op-changes.md, section 5.2), pure so it
 * can be tested without a page: whose hikers, what goes each way, and which
 * hikers are in reach. The engine says whether it can happen (`swapReason`).
 */
import {
  canTrade,
  isEmptySide,
  swapReason,
  type GameState,
  type Hiker,
  type HikerId,
  type ResourceId,
  type TradeSide,
} from '../../engine';
import { isOnline, ownerOf, playerUp, type PlayerIndex } from '../../engine/coop';
import { swapOf, type TradeOffer } from '../../net/trades';
import { meOf } from '../online/translate';

/** A trade from one player's side. */
export interface TradeDraft {
  /** The offer's id: a new one's, or the one being changed. */
  id: string;
  me: PlayerIndex;
  them: PlayerIndex;
  myHiker: HikerId;
  theirHiker: HikerId;
  give: TradeSide;
  get: TradeSide;
}

/** Something from a pack: a bag item, or some of a resource. */
export type TradeThing = { item: string } | { resource: ResourceId; n: number };

const NONE: TradeSide = { items: [], resources: {} };

/** Who's trading on this screen: this device's player, or the one whose turn it is. */
export const traderOf = (state: GameState): PlayerIndex =>
  isOnline(state) ? meOf(state) : playerUp(state);

/** Can take part now: on the trail and awake, or at the station with everyone. */
const about = (state: GameState, h: Hiker): boolean =>
  h.status === 'active' || (!!state.station && h.status === 'checkedIn');

const inReach = (state: GameState, a: Hiker, b: Hiker): boolean =>
  about(state, a) &&
  about(state, b) &&
  ((a.status === 'checkedIn' && b.status === 'checkedIn') || canTrade(state, a, b));

/** A player's hikers who can trade with this one where they stand, in the party's order. */
export function tradersFor(state: GameState, hikerId: HikerId, player: PlayerIndex): Hiker[] {
  const other = state.hikers.find((h) => h.id === hikerId);
  if (!other) return [];
  return state.hikers.filter(
    (h) => h.id !== hikerId && ownerOf(state, h.id) === player && inReach(state, h, other),
  );
}

/** Another player's hiker, as this screen can trade with them: not at all, out of reach, or now. */
export function tradeReach(state: GameState, hikerId: HikerId): 'no' | 'far' | 'ok' {
  const me = traderOf(state);
  const h = state.hikers.find((x) => x.id === hikerId);
  if (!state.coop || !h || ownerOf(state, hikerId) === me || !about(state, h)) return 'no';
  if (state.coop.left?.includes(ownerOf(state, hikerId))) return 'no';
  return tradersFor(state, hikerId, me).length ? 'ok' : 'far';
}

/** They aren't on the same tile (nor at the station together): a Walkie-Talkie reaches. */
export function byWalkie(state: GameState, a: HikerId, b: HikerId): boolean {
  const [x, y] = [a, b].map((id) => state.hikers.find((h) => h.id === id));
  return (
    !!x && !!y && x.tileId !== y.tileId && !(x.status === 'checkedIn' && y.status === 'checkedIn')
  );
}

/** A new trade with this hiker, for `mine` (or whoever of this player's is nearest to hand). */
export function newDraft(
  state: GameState,
  id: string,
  theirHiker: HikerId,
  { mine, thing }: { mine?: HikerId | null | undefined; thing?: TradeThing } = {},
): TradeDraft | null {
  const me = traderOf(state);
  if (tradeReach(state, theirHiker) !== 'ok') return null;
  const mineAll = tradersFor(state, theirHiker, me);
  const my = mineAll.find((h) => h.id === mine) ?? mineAll[0];
  if (!my) return null;
  const draft: TradeDraft = {
    id,
    me,
    them: ownerOf(state, theirHiker),
    myHiker: my.id,
    theirHiker,
    give: NONE,
    get: NONE,
  };
  return thing ? put(draft, 'get', thing) : draft;
}

/** The offer that came, turned round: from the side of the player it's for. */
export const draftOf = (o: TradeOffer): TradeDraft => ({
  id: o.id,
  me: o.to,
  them: o.from,
  myHiker: o.toHiker,
  theirHiker: o.fromHiker,
  give: o.gets,
  get: o.gives,
});

/** The offer this player sent, from their own side. */
export const sentOf = (o: TradeOffer): TradeDraft => ({
  id: o.id,
  me: o.from,
  them: o.to,
  myHiker: o.fromHiker,
  theirHiker: o.toHiker,
  give: o.gives,
  get: o.gets,
});

/** What goes to the other player. `changed`: it's an offer of theirs, sent back. */
export const offerOf = (d: TradeDraft, changed: boolean): TradeOffer => ({
  id: d.id,
  from: d.me,
  to: d.them,
  fromHiker: d.myHiker,
  toHiker: d.theirHiker,
  gives: d.give,
  gets: d.get,
  ...(changed ? { changed: true as const } : {}),
});

/** Why it can't happen as it stands, in the engine's words, or null. */
export const draftWhy = (state: GameState, d: TradeDraft): string | null =>
  swapReason(state, swapOf(offerOf(d, false), d.me));

export const isEmptyDraft = (d: TradeDraft): boolean => isEmptySide(d.give) && isEmptySide(d.get);

export type DraftSide = 'give' | 'get';

/** Puts a thing in (its count set to `n`; 0 takes it out). */
export function put(d: TradeDraft, side: DraftSide, thing: TradeThing): TradeDraft {
  const s = d[side];
  if ('item' in thing) {
    return s.items.includes(thing.item)
      ? d
      : { ...d, [side]: { ...s, items: [...s.items, thing.item] } };
  }
  const { [thing.resource]: _was, ...rest } = s.resources;
  void _was;
  const resources = thing.n > 0 ? { ...s.resources, [thing.resource]: thing.n } : rest;
  return { ...d, [side]: { ...s, resources } };
}

export const takeOut = (d: TradeDraft, side: DraftSide, uid: string): TradeDraft => ({
  ...d,
  [side]: { ...d[side], items: d[side].items.filter((x) => x !== uid) },
});

/** Another hiker for one side: theirs or mine. What was picked from that pack goes back. */
export function withHiker(d: TradeDraft, side: DraftSide, hikerId: HikerId): TradeDraft {
  const now = side === 'give' ? d.myHiker : d.theirHiker;
  if (now === hikerId) return d;
  return side === 'give'
    ? { ...d, myHiker: hikerId, give: NONE }
    : { ...d, theirHiker: hikerId, get: NONE };
}

/** Without what's left the packs since (something was eaten, or used). */
export function trimmed(state: GameState, d: TradeDraft): TradeDraft {
  const side = (id: HikerId, s: TradeSide): TradeSide => {
    const pack = state.hikers.find((h) => h.id === id)?.inventory;
    const items = s.items.filter((uid) => pack?.bag.some((i) => i.uid === uid));
    const held = (r: ResourceId) => pack?.resources[r] ?? 0;
    const over = Object.entries(s.resources).some(([r, n]) => (n ?? 0) > held(r));
    if (items.length === s.items.length && !over) return s;
    return {
      items,
      resources: Object.fromEntries(
        Object.entries(s.resources).flatMap(([r, n]) => {
          const now = Math.min(n ?? 0, held(r));
          return now ? [[r, now]] : [];
        }),
      ),
    };
  };
  const [give, get] = [side(d.myHiker, d.give), side(d.theirHiker, d.get)];
  return give === d.give && get === d.get ? d : { ...d, give, get };
}
