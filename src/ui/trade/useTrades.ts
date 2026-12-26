/**
 * Trades between players, as the game screen has them (97-co-op-changes.md,
 * section 5). Online the room keeps the open offers, and an answer comes over
 * it; pass and play keeps the one offer here, and it's answered on the same
 * screen. Either way ACCEPT is one engine action (`swap`).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import {
  swapReason,
  validateAction,
  type Action,
  type GameState,
  type HikerId,
} from '../../engine';
import { isOnline, ownerOf, playerAt, playerUp } from '../../engine/coop';
import {
  swapOf,
  tradeWith,
  type TradeBook,
  type TradeEnd,
  type TradeOffer,
} from '../../net/trades';
import { gameStore } from '../app/gameStore';
import { useStableCallback } from '../app/useStableCallback';
import { onlineStore, useTradeBook } from '../online/onlineStore';
import {
  draftOf,
  newDraft,
  offerOf,
  sentOf,
  traderOf,
  tradeReach,
  trimmed,
  type TradeDraft,
} from './draft';
import type { TradeWays } from './tradeWays';
import { endedLine, TRADE, type Reading } from './tradeWords';

/** What the window's on: a trade being put together (or changed), or an offer in the book. */
type Open = { kind: 'draft'; draft: TradeDraft; changing: boolean } | { kind: 'offer'; id: string };

export interface TradeView {
  reading: Reading;
  draft: TradeDraft;
  /** The offer has been back and forth: the other player changed it. */
  changed: boolean;
}

export interface TradeChip {
  id: string;
  /** Theirs to answer, or this player's own, waiting. */
  mine: boolean;
  /** The other player. */
  player: string;
  colorId: string;
}

export interface Trades {
  view: TradeView | null;
  /** Online: the open trades that aren't in the window. */
  chips: readonly TradeChip[];
  /** What just happened, for a moment: TRADED, MOM DECLINED. */
  note: { key: number; text: string } | null;
  ways: TradeWays;
  /** The window: what's in it changed, and its buttons. */
  edit(d: TradeDraft): void;
  send(): void;
  accept(): void;
  decline(): void;
  change(): void;
  /** CANCEL: a new trade is dropped, a sent one taken back, a changed one left as it was. */
  cancel(): void;
  /** The ×, Esc or a click outside: like CANCEL, but an open offer stays open (online). */
  close(): void;
  openChip(id: string): void;
}

export function useTrades({
  state,
  on,
  selectedId,
  dispatch,
  onNote,
}: {
  state: GameState;
  /** Trades can show now: not over a game, a loading screen or the night's end. */
  on: boolean;
  selectedId: HikerId | null;
  dispatch(action: Action): boolean;
  /** Something to say where the game screen says why a tap won't do. */
  onNote(text: string): void;
}): Trades {
  const online = isOnline(state);
  const room = useTradeBook();
  const [local, setLocal] = useState<TradeBook>([]);
  const book = online ? room : local;
  const [open, setOpen] = useState<Open | null>(null);
  const [note, setNote] = useState<Trades['note']>(null);
  const me = traderOf(state);
  const nameOf = (p: number) => (state.coop ? playerAt(state.coop, p as 0).name : '');

  // A game or the night's end came over it.
  if (!on && open) setOpen(null);

  const view = useMemo((): TradeView | null => {
    if (!open || !on || !state.coop) return null;
    if (open.kind === 'draft') {
      // The one it changes was taken back.
      if (open.changing && !book.some((o) => o.id === open.draft.id)) return null;
      return {
        reading: open.changing ? 'change' : 'new',
        draft: trimmed(state, open.draft),
        changed: false,
      };
    }
    const offer = book.find((o) => o.id === open.id);
    if (!offer) return null;
    // Pass and play: always the one it's for, on the same screen.
    const sent = online && offer.from === me;
    return {
      reading: sent ? 'sent' : 'reply',
      draft: sent ? sentOf(offer) : draftOf(offer),
      changed: !!offer.changed,
    };
  }, [open, on, state, book, online, me]);

  const noteKey = useRef(0);
  const flash = useStableCallback((text: string) => {
    noteKey.current += 1;
    const key = noteKey.current;
    setNote({ key, text });
    window.setTimeout(() => setNote((n) => (n?.key === key ? null : n)), BALANCE.ui.strips.noteMs);
  });

  /** A trade closed: on this screen's window too. */
  const closed = useStableCallback((o: TradeOffer, line: string | null) => {
    setOpen((v) => (v && (v.kind === 'offer' ? v.id : v.draft.id) === o.id ? null : v));
    if (line) flash(line);
  });
  const other = (o: TradeOffer) => nameOf(o.from === me ? o.to : o.from);

  // Online: what the room says of this player's trades, and a swap the host won't do.
  const heard = useStableCallback((o: TradeOffer, end: TradeEnd | null, by: number) => {
    if (!end) closed(o, TRADE.traded);
    else {
      const line = endedLine(end, by === me, other(o));
      if (line) sfx('ui.toast');
      closed(o, line);
    }
  });
  useEffect(
    () =>
      onlineStore.onNews((n) => {
        if (n.news === 'refused' && n.action.type === 'swap' && n.action.tradeId)
          onlineStore.trades()?.end(n.action.tradeId, 'cant');
        if (n.news !== 'trade') return;
        const { trade } = n;
        if (trade.news === 'offered') sfx('ui.toast');
        else if (trade.news === 'traded') heard(trade.offer, null, 0);
        else heard(trade.offer, trade.end, trade.by);
      }),
    [heard],
  );
  // Pass and play: it's done once the swap is in the hike (a trait's warning may ask first).
  useEffect(
    () =>
      gameStore.listen((action, before) => {
        if (action.type !== 'swap' || !before || isOnline(before)) return;
        setLocal([]);
        setOpen(null);
        flash(TRADE.traded);
      }),
    [flash],
  );

  /** Closes an open offer without a trade. */
  const end = (o: TradeOffer, how: TradeEnd) => {
    if (online) onlineStore.trades()?.end(o.id, how);
    else {
      setLocal([]);
      // Pass and play: both players are at this screen, so it always says.
      closed(o, endedLine(how, false, nameOf(o.to)));
    }
  };
  const offerNow = () => {
    const id = open?.kind === 'offer' ? open.id : open?.draft.id;
    return book.find((o) => o.id === id);
  };

  const reach = useStableCallback((id: HikerId) => tradeReach(state, id));
  const start = useStableCallback<Parameters<TradeWays['open']>, void>((theirs, with_ = {}) => {
    if (!on || !state.coop) return;
    const them = ownerOf(state, theirs);
    if (tradeWith(book, me, them)) {
      flash(TRADE.already(nameOf(them)));
      return;
    }
    const draft = newDraft(state, `${me}-${Date.now().toString(36)}`, theirs, {
      ...with_,
      mine: with_.mine ?? selectedId,
    });
    if (!draft) {
      flash(TRADE.tooFar);
      return;
    }
    sfx('ui.windowOpen');
    setOpen({ kind: 'draft', draft, changing: false });
  });
  // A new object with each state, so the buttons read their reach again.
  const ways = useMemo<TradeWays>(() => {
    void state;
    return { reach, open: start };
  }, [state, reach, start]);

  const chips = useMemo<readonly TradeChip[]>(() => {
    if (!online || !on || view) return [];
    return book.map((o) => {
      const player = playerAt(state.coop!, o.from === me ? o.to : o.from);
      return { id: o.id, mine: o.from !== me, player: player.name, colorId: player.colorId };
    });
  }, [book, online, on, view, state, me]);

  return {
    view,
    chips,
    note,
    ways,
    edit: (draft) => setOpen((v) => (v?.kind === 'draft' ? { ...v, draft } : v)),
    send() {
      if (open?.kind !== 'draft' || !view) return;
      const offer = offerOf(view.draft, open.changing);
      if (!online) {
        setLocal([offer]);
        setOpen({ kind: 'offer', id: offer.id });
      } else {
        if (!onlineStore.trades()?.offer(offer)) flash(TRADE.already(nameOf(offer.to)));
        // It waits as a chip: the hike goes on.
        setOpen(null);
      }
    },
    accept() {
      const o = offerNow();
      if (!o) return;
      const swap = swapOf(o, online ? me : playerUp(state));
      if (swapReason(state, swap)) {
        end(o, 'cant');
        return;
      }
      // Something of this player's own is open (a scavenge): the trade waits.
      const why = validateAction(state, swap);
      if (why) {
        onNote(why);
        flash(why);
        return;
      }
      dispatch(swap);
    },
    decline() {
      const o = offerNow();
      if (o) end(o, 'declined');
    },
    change() {
      const o = offerNow();
      if (o) setOpen({ kind: 'draft', draft: draftOf(o), changing: true });
    },
    cancel() {
      const o = offerNow();
      if (o && open?.kind === 'draft') setOpen({ kind: 'offer', id: o.id });
      else {
        if (o) end(o, 'takenBack');
        setOpen(null);
      }
    },
    close() {
      const o = offerNow();
      if (o && open?.kind === 'draft') setOpen({ kind: 'offer', id: o.id });
      // Pass and play's offer has to be answered.
      else if (!o || online) setOpen(null);
    },
    openChip(id) {
      sfx('ui.windowOpen');
      setOpen({ kind: 'offer', id });
    },
  };
}
