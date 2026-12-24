/**
 * A room playing its hike (87-online-co-op.md, section 5): the session's
 * messages to and from this device's copy in the game store. The host starts
 * it once the hike is made (or opened again); a joiner's starts by itself
 * when the whole hike arrives.
 */
import { BALANCE } from '../config/balance';
import type { PlayerIndex } from '../engine/coop';
import type { GameStore } from '../store/gameStore';
import { hostSync, joinerSync, type HostSync, type JoinerSync } from './hikeSync';
import { hostHere, type Session } from './session';

export interface HikeRoomNews {
  /** A joiner has the hike: the first time, and each time they're back. */
  started?(): void;
  /** The host said no to a tap. */
  refused?(why: string): void;
  /** The host is waiting for this player. */
  nudged?(): void;
  /** A player's copy had drifted, and they got the hike again (debug only). */
  resynced?(seat: number): void;
}

export interface HikeRoom {
  /** The host: the hike is in the store. Everyone gets it. */
  start(): void;
  /** The host: a sound on this player's device. False while it's too soon for another. */
  nudge(seat: number, now: number): boolean;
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

  const joined = (): JoinerSync => {
    if (joiner) return joiner;
    const me = session.get().mySeat as PlayerIndex;
    joiner = joinerSync({
      me,
      copy,
      send: (msg) => session.send(0, msg),
      onRefused: (why) => news.refused?.(why),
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
      if (session.get().role === 'host') host?.hear(msg, seat);
      else if (msg.t === 'nudge') news.nudged?.();
      else if (joiner || msg.t === 'state') joined().hear(msg, seat);
    },
    back(seat) {
      if (!host) return;
      host.sendState(seat);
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
  });

  return {
    start() {
      host = hostSync({
        copy: {
          ...copy,
          apply(action, by) {
            const step = copy.apply(action, by);
            if (action.type === 'leaveHike') session.gone(action.player);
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
    stop() {
      session.onHike(null);
      host = null;
      joiner = null;
      off();
      store.setPort(null);
    },
  };
}
