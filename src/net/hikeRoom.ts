/**
 * A room playing its hike (87-online-co-op.md, section 5): the session's
 * messages to and from this device's copy in the game store. The host starts
 * it once the hike is made (or opened again); a joiner's starts by itself
 * when the whole hike arrives.
 *
 * On the way to it, everyone packs (section 3.2; packRoom.ts).
 *
 * With no hike on, it runs the Gallery with friends (88, section 8): the host
 * keeps the game that's on, whose frame goes round like a hike's.
 */
import { BALANCE } from '../config/balance';
import type { PlayerIndex } from '../engine/coop';
import type { Action } from '../engine/types';
import type { GameStore } from '../store/gameStore';
import { dealHikers, galHike, type GalGame, type GalPick } from './gallery';
import { hostSync, joinerSync, type HostSync, type JoinerSync } from './hikeSync';
import {
  goDue,
  mgHikeOf,
  mgStep,
  newFrame,
  started,
  type LiveKind,
  type MgFrame,
  type MgHike,
  type MgOp,
} from './mg';
import { isPackMsg } from './packMsgs';
import { packRoom, type PackRoom } from './packRoom';
import type { Msg } from './protocol';
import { isTradeMsg, tradeRoom, type TradeRoom } from './trades';
import { hostHere, onTheWay, type Session } from './session';

export interface HikeRoomNews {
  /** A joiner has the hike: the first time, and each time they're back. */
  started?(): void;
  /** The host said no to a tap. */
  refused?(why: string, action: Action): void;
  /** The host is waiting for this player. */
  nudged?(): void;
  /** A player's copy had drifted, and they got the hike again (debug only). */
  resynced?(seat: number): void;
}

/** Something from another player's device, mid-game: what, whose (their seat), and when it came. */
export type LiveListener = (kind: LiveKind, data: unknown, seat: number, at: number) => void;

export interface HikeRoom {
  /** The host: the hike is in the store. Everyone gets it. */
  start(): void;
  /** The host: a sound on this player's device. False while it's too soon for another. */
  nudge(seat: number, now: number): boolean;
  /** The minigame everyone's in (88, section 1): how it stands, and what this player did. */
  mg: {
    get(): MgFrame | null;
    send(op: MgOp): void;
    subscribe(fn: () => void): () => void;
    /** What goes past the frame: this device's, to everyone else in it. */
    live(kind: LiveKind, data: unknown): void;
    onLive(fn: LiveListener): () => void;
  };
  /** The Gallery with friends (88, section 8), while everyone's in the lobby. */
  gallery: {
    /** The game that's on for everyone, or none. `subscribe` above says when it changes. */
    get(): GalGame | null;
    /** This player's hikers, for the next game. */
    picks(ids: readonly string[]): void;
    /** Starts a game on every device. Nothing, with no one else here or a game already on. */
    play(pick: GalPick): void;
    /** It's over, or someone stopped it: it closes on every device. */
    stop(): void;
  };
  /** Trades between players (97, section 5). */
  trades: TradeRoom;
  /** Packing for the hike, everyone at once (87, section 3.2). */
  pack: PackRoom;
  /** Leaves the hike (a joiner's copy goes with it). */
  stop(): void;
}

export function hikeRoom({
  session,
  store,
  news = {},
}: {
  session: Session;
  store: Pick<GameStore, 'online' | 'setPort' | 'dispatch' | 'close'>;
  news?: HikeRoomNews;
}): HikeRoom {
  let host: HostSync | null = null;
  let joiner: JoinerSync | null = null;
  const nudged = new Map<number, number>();
  const copy = store.online;
  let frame: MgFrame | null = null;
  const watching = new Set<() => void>();
  const setFrame = (next: MgFrame | null) => {
    if (next === frame) return;
    frame = next;
    for (const fn of [...watching]) fn();
  };
  const liveFns = new Set<LiveListener>();
  const amHost = () => session.get().role === 'host';
  const pack = packRoom({
    host: amHost,
    mySeat: () => session.get().mySeat,
    send: (seat, msg) => session.send(seat, msg),
    toAll: (msg) => session.toAll(msg),
    left: (seat) => session.gone(seat),
  });
  const trades = tradeRoom({
    host: amHost,
    mySeat: () => session.get().mySeat,
    send: (seat, msg) => session.send(seat, msg),
  });
  // ── The Gallery with friends ──
  let gal: GalGame | null = null;
  let galN = 0;
  /** The joiners' hikers from Who's Playing?, by link (the host's to know): seats move up in the lobby. */
  const picks = new Map<number, readonly string[]>();
  let myPicks: readonly string[] = [];
  const setGal = (next: GalGame | null) => {
    if (next === gal) return;
    gal = next;
    frame = null;
    for (const fn of [...watching]) fn();
  };
  /** The minigame that's open on this device: the Gallery's, or the hike's challenge. */
  const mgNow = (): MgHike | null => (gal ? galHike(gal) : mgHikeOf(copy.get()));
  /** The host: the open challenge, and who can't be waited for to start it. */
  const openNow = (): MgHike | null => {
    const hike = mgNow();
    if (!hike) return null;
    const away = session.get().seats.flatMap((x, i) => (x.away || x.gone ? [i] : []));
    return { ...hike, away };
  };
  /** The host: the frame, to one player. How long until it starts allows for the trip there. */
  const tellFrame = (seat: number) => {
    if (!frame) return;
    const trip = (session.get().seats[seat]?.ping ?? 0) / 2;
    session.send(seat, {
      t: 'mgIs',
      frame,
      ...(frame.goAt === null ? {} : { goIn: Math.round(frame.goAt - Date.now() - trip) }),
    });
  };
  /** The host: the frame changed, so everyone has it. Once everyone's set, it says when to start. */
  const say = (next: MgFrame | null, hike: MgHike | null) => {
    const goes =
      next && hike && goDue(next, hike)
        ? { ...next, goAt: Date.now() + BALANCE.online.minigames.goLeadMs }
        : next;
    if (goes === frame) return;
    setFrame(goes);
    session.get().seats.forEach((x, seat) => {
      if (x.conn !== null) tellFrame(seat);
    });
  };
  /** The host: what this player did, in the challenge that's open now. */
  const mgOp = (op: MgOp, by: number, id?: string) => {
    const hike = openNow();
    if (!hike || (id !== undefined && id !== hike.id)) return;
    const from = frame?.id === hike.id ? frame : newFrame(hike.id, hike.mode);
    const next = mgStep(from, op, by, hike);
    if (next !== from) say(next, hike);
  };
  /** The host: the hike moved on, so the frame goes with its challenge, or starts without who left. */
  const mgAfter = () => {
    if (!frame) return;
    const hike = openNow();
    if (hike?.id === frame.id) say(started(frame, hike), hike);
    else setFrame(null);
  };
  /** The host: a game for everyone, with everyone's own hikers. */
  const galPlay = (pick: GalPick) => {
    const s = session.get();
    const here = s.seats.length > 1 && s.seats.every((x, i) => i === 0 || x.conn !== null);
    if (gal || s.screen !== 'lobby' || !here) return;
    galN += 1;
    const seed = Math.floor(Math.random() * 2 ** 31);
    const next: GalGame = {
      ...pick,
      id: `gallery:${galN}:${seed}`,
      seed,
      players: s.seats.map((x) => ({ name: x.card.name, colorId: x.card.colorId })),
      turns: dealHikers(
        s.seats.map((x, i) => (i === 0 ? myPicks : (picks.get(x.conn ?? -1) ?? []))),
      ),
    };
    setGal(next);
    session.toAll({ t: 'gal', game: next });
  };
  const galStop = () => {
    if (!gal) return;
    if (!amHost()) {
      session.send(0, { t: 'galStop' });
      return;
    }
    setGal(null);
    session.toAll({ t: 'gal', game: null });
  };
  /** The room changed: a game goes with anyone who's gone, and a joiner's picks go to a new host. */
  let told: number | null = null;
  const galAfter = () => {
    const s = session.get();
    if (gal && (s.screen !== 'lobby' || s.seats.length !== gal.players.length)) {
      if (s.role === 'host') galStop();
      else setGal(null);
    }
    if (s.role === 'joiner' && s.screen === 'lobby' && s.conn !== null) {
      if (told === s.conn) return;
      told = s.conn;
      session.send(0, { t: 'galHikers', ids: [...myPicks] });
    } else told = null;
  };
  /** The minigame that `live` is about: the one that's open, before anyone's READY too (94, section 2.5). */
  const liveId = (): string | undefined => mgNow()?.id ?? frame?.id;
  /** Something mid-game: the host passes a joiner's on to the other joiners. */
  const hearLive = (msg: Extract<Msg, { t: 'mgLive' }>, seat: number) => {
    if (msg.id !== liveId()) return;
    // (What they did in a shared game is only the host's to hear: it tells everyone in order.)
    if (amHost() && msg.k !== 'act') {
      session.get().seats.forEach((x, i) => {
        if (x.conn !== null && i !== seat) session.send(i, { ...msg, p: seat });
      });
    }
    const from = amHost() ? seat : (msg.p ?? 0);
    const at = Date.now();
    for (const fn of [...liveFns]) fn(msg.k, msg.d, from, at);
  };

  const joined = (): JoinerSync => {
    if (joiner) return joiner;
    const me = session.get().mySeat as PlayerIndex;
    joiner = joinerSync({
      me,
      copy: {
        ...copy,
        apply(action, by) {
          const step = copy.apply(action, by);
          trades.swapped(action);
          return step;
        },
      },
      send: (msg) => session.send(0, msg),
      onRefused: (why, action) => news.refused?.(why, action),
      onState: () => {
        session.act('hikeOn');
        news.started?.();
      },
    });
    const sync = joiner;
    // The host's hike never goes in a slot that's open here.
    store.close();
    store.setPort({
      me,
      act: (action, then) =>
        hostHere(session.get())
          ? sync.act(action, then)
          : 'Your hike waits for the host to come back.',
    });
    return joiner;
  };

  session.onHike({
    msg(msg, seat) {
      if (isPackMsg(msg)) {
        pack.hear(msg, seat);
      } else if (isTradeMsg(msg)) {
        trades.hear(msg, seat);
      } else if (msg.t === 'mg') {
        if (amHost()) mgOp(msg.op, seat, msg.id);
      } else if (msg.t === 'mgLive') {
        hearLive(msg, seat);
      } else if (msg.t === 'mgIs') {
        if (amHost()) return;
        // The start is on this device's clock, and stays where it first was.
        const had = frame?.id === msg.frame.id ? frame.goAt : null;
        const goAt = msg.goIn === undefined ? null : (had ?? Date.now() + msg.goIn);
        setFrame({ ...msg.frame, goAt });
      } else if (msg.t === 'gal') {
        if (!amHost()) setGal(msg.game);
      } else if (msg.t === 'galHikers') {
        const conn = session.get().seats[seat]?.conn;
        if (amHost() && typeof conn === 'number') picks.set(conn, msg.ids);
      } else if (msg.t === 'galPlay') {
        if (amHost()) galPlay(msg.pick);
      } else if (msg.t === 'galStop') {
        if (amHost()) galStop();
      } else if (session.get().role === 'host') host?.hear(msg, seat);
      else if (msg.t === 'nudge') news.nudged?.();
      else if (joiner || msg.t === 'state') joined().hear(msg, seat);
    },
    back(seat) {
      pack.back(seat);
      if (!host) return;
      host.sendState(seat);
      // A game the host has only just opened again starts over for them too.
      const open = openNow();
      if (open && frame?.id !== open.id) setFrame(newFrame(open.id, open.mode));
      tellFrame(seat);
      // Their hikers are theirs again.
      if (copy.get()?.coop?.out?.includes(seat as PlayerIndex)) {
        store.dispatch({ type: 'handBack', player: seat as PlayerIndex });
      }
    },
  });
  // What was on its way when the host went won't be answered.
  let here = true;
  const off = session.subscribe(() => {
    const now = hostHere(session.get());
    if (here && !now) joiner?.lost();
    here = now;
    // The hike is on, or everyone's back at Hiker Select (or the link is lost).
    if (!onTheWay(session.get())) pack.end();
    galAfter();
    const lost = session.get().seats.flatMap((x, i) => (x.away || x.gone ? [i] : []));
    if (lost.length) trades.gone(lost);
    // Someone the start was waiting for has dropped out.
    if (amHost() && frame) mgAfter();
  });

  return {
    pack,
    trades,
    start() {
      host = hostSync({
        copy: {
          ...copy,
          check: (action, by) => trades.check(action, by) ?? copy.check(action, by),
          apply(action, by) {
            const step = copy.apply(action, by);
            trades.swapped(action);
            if (action.type === 'leaveHike') session.gone(action.player);
            mgAfter();
            return step;
          },
        },
        send: (seat, msg) => session.send(seat, msg),
        toAll: (msg) => session.toAll(msg),
        onResync: (seat) => news.resynced?.(seat),
      });
      const sync = host;
      store.setPort({ me: 0, act: (action, then) => sync.act(action, then) });
      session.act('hikeOn');
      session.get().seats.forEach((x, seat) => {
        if (x.conn !== null) sync.sendState(seat);
      });
    },
    nudge(seat, now) {
      const last = nudged.get(seat);
      if (last !== undefined && now - last < BALANCE.online.nudgeEverySec * 1000) return false;
      nudged.set(seat, now);
      session.send(seat, { t: 'nudge' });
      return true;
    },
    mg: {
      get: () => frame,
      send(op) {
        if (amHost()) {
          mgOp(op, 0);
          return;
        }
        const hike = mgNow();
        if (hike) session.send(0, { t: 'mg', id: hike.id, op });
      },
      subscribe(fn) {
        watching.add(fn);
        return () => watching.delete(fn);
      },
      live(k, d) {
        const id = liveId();
        if (id === undefined) return;
        const msg: Msg = { t: 'mgLive', id, k, d };
        if (amHost()) session.toAll({ ...msg, p: 0 });
        else session.send(0, msg);
      },
      onLive(fn) {
        liveFns.add(fn);
        return () => liveFns.delete(fn);
      },
    },
    gallery: {
      get: () => gal,
      picks(ids) {
        myPicks = ids;
        told = null;
        galAfter();
      },
      play(pick) {
        if (amHost()) galPlay(pick);
        else session.send(0, { t: 'galPlay', pick });
      },
      stop: galStop,
    },
    stop() {
      session.onHike(null);
      pack.end();
      setGal(null);
      setFrame(null);
      host = null;
      joiner = null;
      off();
      store.setPort(null);
    },
  };
}
