/**
 * Trades between players (97-co-op-changes.md, section 5): the open offers,
 * and the messages about them. Pure: online each device keeps its own book,
 * and the host's has everyone's, so a trade taken back a moment ago can't be
 * accepted; pass and play keeps one on the screen.
 *
 * An offer goes back and forth as often as they like (CHANGE IT): each time
 * it's the same offer (`id`), from the other player. The swap itself is an
 * engine action (`swap`), sent by whoever accepts.
 */
import type { PlayerIndex } from '../engine/coop';
import type { Action, HikerId, TradeSide } from '../engine/types';

export interface TradeOffer {
  id: string;
  /** Who sent it last, and who answers (their seats). */
  from: PlayerIndex;
  to: PlayerIndex;
  fromHiker: HikerId;
  toHiker: HikerId;
  /** What `fromHiker` hands over, and what they'd like from `toHiker`. */
  gives: TradeSide;
  gets: TradeSide;
  /** It has been changed: a counter-offer. */
  changed?: true;
}

/** How an offer closed without a trade. */
export type TradeEnd = 'declined' | 'takenBack' | 'cant';
const ENDS: readonly TradeEnd[] = ['declined', 'takenBack', 'cant'];

export type TradeMsg =
  /** An offer, or a counter-offer: through the host, to `offer.to`. */
  | { t: 'tradeOffer'; offer: TradeOffer }
  /** It closed. `by`: whose doing (the host puts a joiner's seat in). */
  | { t: 'tradeReply'; id: string; by: number; end: TradeEnd };

export const TRADE_MSGS = ['tradeOffer', 'tradeReply'] as const;
export const isTradeMsg = (m: { t: string }): m is TradeMsg =>
  (TRADE_MSGS as readonly string[]).includes(m.t);

export const otherPlayer = (o: TradeOffer, me: number): PlayerIndex =>
  o.from === me ? o.to : o.from;
const between = (o: TradeOffer, a: number, b: number): boolean =>
  (o.from === a && o.to === b) || (o.from === b && o.to === a);

/** The open offers, at most one for each pair of players. */
export type TradeBook = readonly TradeOffer[];

export const tradeWith = (book: TradeBook, a: number, b: number): TradeOffer | undefined =>
  book.find((o) => between(o, a, b));

/**
 * An offer goes in, over the one it changes. Two players who asked each other
 * at the same moment: the one from the lower seat stands, on every device.
 * The same book back: it doesn't go in.
 */
export function withOffer(book: TradeBook, offer: TradeOffer): TradeBook {
  const was = tradeWith(book, offer.from, offer.to);
  if (offer.from === offer.to) return book;
  // Only the one it's waiting for can change it.
  if (was?.id === offer.id && was.to !== offer.from) return book;
  if (was && was.id !== offer.id && was.from < offer.from) return book;
  return [...book.filter((o) => o !== was), offer];
}

export const withoutOffer = (book: TradeBook, id: string): TradeBook =>
  book.some((o) => o.id === id) ? book.filter((o) => o.id !== id) : book;

/** A player's gone: so are the trades they were in. */
export const withoutPlayers = (book: TradeBook, gone: readonly number[]): TradeBook =>
  book.some((o) => gone.includes(o.from) || gone.includes(o.to))
    ? book.filter((o) => !gone.includes(o.from) && !gone.includes(o.to))
    : book;

/** ACCEPT: the swap, from the side of `player` (whoever's hiker does it). */
export function swapOf(o: TradeOffer, player: number): Extract<Action, { type: 'swap' }> {
  return player === o.from
    ? {
        type: 'swap',
        hikerId: o.fromHiker,
        withId: o.toHiker,
        gives: o.gives,
        gets: o.gets,
        tradeId: o.id,
      }
    : {
        type: 'swap',
        hikerId: o.toHiker,
        withId: o.fromHiker,
        gives: o.gets,
        gets: o.gives,
        tradeId: o.id,
      };
}

const sameSide = (a: TradeSide, b: TradeSide): boolean =>
  a.items.length === b.items.length &&
  a.items.every((uid) => b.items.includes(uid)) &&
  [...Object.keys(a.resources), ...Object.keys(b.resources)].every(
    (r) => (a.resources[r] ?? 0) === (b.resources[r] ?? 0),
  );

/** The host: is this the offer that waits for this player, as it stands now? */
export function isOpenSwap(
  book: TradeBook,
  action: Extract<Action, { type: 'swap' }>,
  by: number,
): boolean {
  const o = book.find((x) => x.id === action.tradeId);
  if (!o || o.to !== by) return false;
  const yes = swapOf(o, by);
  return (
    yes.hikerId === action.hikerId &&
    yes.withId === action.withId &&
    sameSide(yes.gives, action.gives) &&
    sameSide(yes.gets, action.gets)
  );
}

// ── Messages ───────────────────────────────────────────────────────────────

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isSeat = (v: unknown): v is PlayerIndex =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 4;

function parseSide(v: unknown): TradeSide | null {
  if (!isObj(v) || !Array.isArray(v.items) || !v.items.every(isStr) || !isObj(v.resources))
    return null;
  const resources: TradeSide['resources'] = {};
  for (const [r, n] of Object.entries(v.resources)) {
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return null;
    if (n) resources[r] = n;
  }
  return { items: v.items, resources };
}

export function parseTradeMsg(raw: Obj): TradeMsg | null {
  if (raw.t === 'tradeReply') {
    const end = ENDS.find((e) => e === raw.end);
    return end && isStr(raw.id) && isSeat(raw.by)
      ? { t: 'tradeReply', id: raw.id, by: raw.by, end }
      : null;
  }
  const o = raw.offer;
  if (raw.t !== 'tradeOffer' || !isObj(o)) return null;
  const { id, from, to, fromHiker, toHiker, changed } = o;
  const [gives, gets] = [parseSide(o.gives), parseSide(o.gets)];
  if (!isStr(id) || !isSeat(from) || !isSeat(to) || !isStr(fromHiker) || !isStr(toHiker))
    return null;
  if (!gives || !gets) return null;
  return {
    t: 'tradeOffer',
    offer: {
      id,
      from,
      to,
      fromHiker,
      toHiker,
      gives,
      gets,
      ...(changed === true ? { changed: true as const } : {}),
    },
  };
}

// ── The room's ─────────────────────────────────────────────────────────────

/** Something happened to a trade of this player's. */
export type TradeNews =
  /** An offer for them came, or came back changed. */
  | { news: 'offered'; offer: TradeOffer }
  /** It's done, both ways. */
  | { news: 'traded'; offer: TradeOffer }
  /** It closed without one: `by` said so. */
  | { news: 'ended'; offer: TradeOffer; end: TradeEnd; by: number };

export interface TradeRoom {
  /** The open offers this player is in. */
  get(): TradeBook;
  subscribe(fn: () => void): () => void;
  onNews(fn: (n: TradeNews) => void): () => void;
  /** Sends an offer or a counter-offer. False: they have another open with that player. */
  offer(o: TradeOffer): boolean;
  /** DECLINE, CANCEL, or it couldn't be done. */
  end(id: string, end: TradeEnd): void;
  /** A message about a trade, from this seat. */
  hear(msg: TradeMsg, seat: number): void;
  /** The host: why this player's swap can't go in, or null. */
  check(action: Action, by: number): string | null;
  /** A swap has happened on this copy of the hike. */
  swapped(action: Action): void;
  /** Whose link is lost, or who has left. The host being gone closes every one. */
  gone(seats: readonly number[]): void;
}

/** What the engine says of a swap nobody offered (the players' screens say it in their own words). */
export const CLOSED = 'That trade can’t happen now.';

export function tradeRoom({
  host,
  mySeat,
  send,
}: {
  host(): boolean;
  mySeat(): number;
  /** To a seat (a joiner only ever sends to the host's, 0). */
  send(seat: number, msg: TradeMsg): void;
}): TradeRoom {
  /** The host's has everyone's; a joiner's, their own. */
  let book: TradeBook = [];
  let mine: TradeBook = [];
  const subs = new Set<() => void>();
  const heard = new Set<(n: TradeNews) => void>();
  const tell = (n: TradeNews) => {
    for (const fn of [...heard]) fn(n);
  };
  const isMine = (o: TradeOffer) => o.from === mySeat() || o.to === mySeat();
  const set = (next: TradeBook) => {
    if (next === book) return;
    book = next;
    const now = book.filter(isMine);
    if (now.length === mine.length && now.every((o, i) => o === mine[i])) return;
    mine = now;
    for (const fn of [...subs]) fn();
  };
  /** An offer that goes in: on to the player it's for, who may be this one. */
  const take = (o: TradeOffer): boolean => {
    const next = withOffer(book, o);
    if (next === book) return false;
    // One they had open with each other gives way (they asked at the same moment).
    set(next);
    if (o.to === mySeat()) tell({ news: 'offered', offer: o });
    return true;
  };
  const close = (id: string, end: TradeEnd, by: number) => {
    const o = book.find((x) => x.id === id);
    if (!o) return;
    set(withoutOffer(book, id));
    if (isMine(o)) tell({ news: 'ended', offer: o, end, by });
  };
  /** The host passes it on to the players in it, except whose it was. */
  const pass = (o: TradeOffer, msg: TradeMsg, not: number) => {
    for (const seat of [o.from, o.to]) if (seat !== 0 && seat !== not) send(seat, msg);
  };

  return {
    get: () => mine,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    onNews(fn) {
      heard.add(fn);
      return () => heard.delete(fn);
    },
    offer(o) {
      const open = tradeWith(book, o.from, o.to);
      if (o.from !== mySeat() || (open && open.id !== o.id) || !take(o)) return false;
      const msg: TradeMsg = { t: 'tradeOffer', offer: o };
      if (host()) pass(o, msg, 0);
      else send(0, msg);
      return true;
    },
    end(id, end) {
      const o = book.find((x) => x.id === id);
      if (!o) return;
      const msg: TradeMsg = { t: 'tradeReply', id, by: mySeat(), end };
      if (host()) pass(o, msg, 0);
      else send(0, msg);
      close(id, end, mySeat());
    },
    hear(msg, seat) {
      if (msg.t === 'tradeOffer') {
        const { offer } = msg;
        // A joiner speaks for themself only.
        if (host() && offer.from !== seat) return;
        if (take(offer) && host()) pass(offer, msg, seat);
        return;
      }
      const o = book.find((x) => x.id === msg.id);
      const by = host() ? seat : msg.by;
      if (!o || (by !== o.from && by !== o.to)) return;
      if (host()) pass(o, { ...msg, by }, by);
      close(msg.id, msg.end, by);
    },
    check: (action, by) =>
      action.type === 'swap' && !isOpenSwap(book, action, by) ? CLOSED : null,
    swapped(action) {
      if (action.type !== 'swap') return;
      const o = book.find((x) => x.id === action.tradeId);
      if (!o) return;
      set(withoutOffer(book, o.id));
      if (isMine(o)) tell({ news: 'traded', offer: o });
    },
    gone(seats) {
      set(seats.includes(0) || seats.includes(mySeat()) ? [] : withoutPlayers(book, seats));
    },
  };
}
