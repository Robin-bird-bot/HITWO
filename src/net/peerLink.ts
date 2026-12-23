/**
 * Two devices through PeerJS (61-play-together-test.md, sections 1 and 4;
 * 65-play-together-fix.md, sections 2 to 4). Its free cloud server, the room
 * server, introduces the two browsers; then they talk directly (WebRTC), or
 * through our relay when a network blocks that (iceServers.ts: PeerJS's own
 * relay closed in 2024).
 *
 * The only file that imports `peerjs`, and it's loaded with `import()` where
 * it's used (session.ts), so the menu's bundle never loads it. Its test gives
 * it a made-up `Peer`; real links need real browsers.
 */
import { Peer, type DataConnection } from 'peerjs';
import { BALANCE } from '../config/balance';
import { getIceServers } from './iceServers';
import { countWays, linkKind } from './linkKind';
import { parseMsg } from './protocol';
import { peerIdOf, type RoomCode } from './roomCode';
import { JoinFailure, type LinkKind, type LinkNews, type Transport } from './transport';

const T = BALANCE.together;

/** A data connection as a transport; its kind is read from its stats every few seconds. */
function wrap(conn: DataConnection, afterClose: () => void): Transport {
  const messages = new Set<(msg: Parameters<Transport['send']>[0]) => void>();
  const closes = new Set<() => void>();
  let kind: LinkKind | null = null;
  let over = false;
  const read = () => {
    conn.peerConnection
      ?.getStats()
      .then((stats) => {
        kind = linkKind(stats) ?? kind;
      })
      .catch(() => {});
  };
  read();
  const timer = setInterval(read, T.kindEverySec * 1000);
  const end = () => {
    if (over) return false;
    over = true;
    clearInterval(timer);
    afterClose();
    return true;
  };
  conn.on('data', (data) => {
    const msg = parseMsg(data);
    if (msg && !over) for (const fn of [...messages]) fn(msg);
  });
  const broke = () => {
    if (end()) for (const fn of [...closes]) fn();
  };
  conn.on('close', broke);
  conn.on('error', broke);
  return {
    get kind() {
      return kind;
    },
    send(msg) {
      if (over || !conn.open) return;
      try {
        void conn.send(msg);
      } catch {
        // A channel that just broke: its close is on its way.
      }
    },
    onMessage(fn) {
      messages.add(fn);
      return () => messages.delete(fn);
    },
    onClose(fn) {
      closes.add(fn);
      return () => closes.delete(fn);
    },
    close() {
      if (end()) conn.close();
    },
  };
}

/** The room server's errors: worth trying again (65-play-together-fix.md, section 3). */
const SERVER_ERRORS: readonly string[] = [
  'network',
  'server-error',
  'socket-error',
  'socket-closed',
];

/**
 * Tries the room server again after it's lost (65 §3): after `first` s, then
 * every `every` s until `stop`. The same peer keeps its id; one PeerJS gave
 * up on (it never got through) is made again with `remake`. A page that shows
 * again (a phone unlocked) tries at once.
 */
function reconnecting(peer: () => Peer, remake: () => void) {
  const R = T.reconnectSec;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const attempt = () => {
    timer = setTimeout(attempt, R.every * 1000);
    const p = peer();
    if (p.destroyed) remake();
    else if (p.disconnected) p.reconnect();
    // Else it's still asking.
  };
  const onShow = () => {
    if (document.visibilityState !== 'visible' || !timer) return;
    if (!peer().destroyed && !peer().disconnected) return;
    clearTimeout(timer);
    attempt();
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onShow);
  const settle = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return {
    /** Lost it: starts trying, unless it already is. */
    lost(afterSec: number = R.first) {
      timer ??= setTimeout(attempt, afterSec * 1000);
    },
    trying: () => timer !== null,
    /** Through again. */
    settle,
    stop() {
      settle();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onShow);
    },
  };
}

interface Watch {
  /** `ended`: the link was up and is over. */
  stop(ended?: boolean): void;
}

/** Tells the Details panel how a link is doing (65 §4, §5): its ICE state and this device's ways. */
function watchLink(conn: DataConnection, on: LinkNews): Watch {
  let pc: RTCPeerConnection | null = null;
  let over = false;
  let last = '';
  const count = () => {
    // One that never opened closes without a word (the other side gave up).
    if (pc?.iceConnectionState === 'closed') {
      stop(true);
      return;
    }
    pc?.getStats()
      .then((stats) => {
        if (!over) on.details?.({ ways: countWays(stats) });
      })
      .catch(() => {});
  };
  const read = () => {
    if (over || !pc) return;
    last = pc.iceConnectionState;
    on.details?.({ ice: last });
    if (last === 'checking' || last === 'connected' || last === 'completed') on.found?.();
    count();
  };
  const look = setInterval(() => {
    // PeerJS makes the connection as it goes: it may not be there yet.
    pc = conn.peerConnection ?? null;
    if (!pc) return;
    clearInterval(look);
    pc.addEventListener('iceconnectionstatechange', read);
    read();
  }, T.watchEveryMs);
  const again = setInterval(count, T.pingEverySec * 1000);
  const stop = (ended = false) => {
    if (over) return;
    over = true;
    clearInterval(look);
    clearInterval(again);
    pc?.removeEventListener('iceconnectionstatechange', read);
    // One that dropped keeps saying so: it's why it ended.
    if (ended && last !== 'disconnected') on.details?.({ ice: 'closed' });
  };
  conn.on('error', (err) => {
    if (over || err.type !== 'negotiation-failed') return;
    // PeerJS closes the link as it says this: its own state would read as closed.
    stop();
    on.details?.({ ice: 'failed' });
  });
  return { stop };
}

export interface PeerRoom {
  close(): void;
  alive(): boolean;
}

/**
 * Hosts the room on PeerJS as `hitwo-<code>`. Each device that connects is
 * handed to `join`. It stays findable (65 §3): losing the room server, it
 * tries again with the same id. If the id is taken, `taken` (the host picks
 * another code): at once for a new room, but for one that was ready only
 * after `keepCode` s, as the server can hold the old one for a moment.
 */
export function hostPeer(
  code: RoomCode,
  on: { join(t: Transport): void; taken(): void } & LinkNews,
): PeerRoom {
  let peer: Peer | null = null;
  let closed = false;
  let wasReady = false;
  let takenAt: number | null = null;
  let watched: Watch | null = null;
  let servers: RTCIceServer[] = [];

  const tries = reconnecting(
    () => peer!,
    () => open(),
  );
  const lose = (error: string | null, afterSec?: number) => {
    on.room?.('retrying', error);
    tries.lost(afterSec);
  };

  function open() {
    const p = new Peer(peerIdOf(code), { config: { iceServers: servers } });
    peer = p;
    let lastError: string | null = null;
    // A peer that was replaced has nothing more to say.
    const old = () => closed || peer !== p;
    p.on('open', () => {
      if (old()) return;
      wasReady = true;
      takenAt = null;
      lastError = null;
      tries.settle();
      on.room?.('ready', null);
    });
    p.on('connection', (conn) => {
      if (old()) {
        conn.close();
        return;
      }
      watched?.stop();
      const watch = watchLink(conn, on);
      watched = watch;
      conn.on('open', () => {
        if (closed) conn.close();
        else on.join(wrap(conn, () => watch.stop(true)));
      });
    });
    p.on('disconnected', () => {
      if (!old()) lose(lastError);
    });
    p.on('error', (err) => {
      if (old()) return;
      if (err.type === 'unavailable-id') {
        takenAt ??= Date.now();
        if (!wasReady || Date.now() - takenAt >= T.reconnectSec.keepCode * 1000) {
          takenAt = null;
          on.taken();
        } else {
          lastError = err.type;
          lose(err.type, T.reconnectSec.every);
        }
      } else if (SERVER_ERRORS.includes(err.type)) {
        lastError = err.type;
        lose(err.type);
      }
    });
  }

  on.room?.('starting', null);
  void getIceServers().then((setup) => {
    if (closed) return;
    servers = setup.iceServers;
    on.details?.({ relay: setup.relay });
    open();
  });

  return {
    close() {
      closed = true;
      tries.stop();
      watched?.stop();
      peer?.destroy();
    },
    // It keeps trying until it's closed.
    alive: () => !closed,
  };
}

/**
 * Joins `hitwo-<code>` from a new peer (any id), telling each step (65 §4).
 * It fails with `serverDown` when the room server doesn't let it in within
 * `serverWaitSec` (trying again meanwhile), `noRoom` if there's no such peer,
 * `noPath` when the room was found but the two couldn't link, and
 * `unreachable` for anything else; the session gives up after `joinGiveUpSec`
 * on its own.
 */
export function joinPeer(
  code: RoomCode,
  on: LinkNews = {},
): { result: Promise<Transport>; cancel(): void } {
  let peer: Peer | null = null;
  let conn: DataConnection | null = null;
  let watch: Watch | null = null;
  let done = false;
  let found = false;
  let waited: ReturnType<typeof setTimeout> | undefined;
  let servers: RTCIceServer[] = [];
  let open = () => {};

  const tries = reconnecting(
    () => peer!,
    () => open(),
  );
  /** It's settled, one way or the other: nothing more to tell. */
  const finish = () => {
    done = true;
    clearTimeout(waited);
    tries.stop();
  };

  const result = new Promise<Transport>((resolve, reject) => {
    const fail = (why: JoinFailure['why']) => {
      if (done) return;
      finish();
      watch?.stop();
      peer?.destroy();
      reject(new JoinFailure(why));
    };

    const connect = (p: Peer) => {
      const c = p.connect(peerIdOf(code), { serialization: 'json', reliable: true });
      conn = c;
      const watching = watchLink(c, {
        ...on,
        found: () => {
          if (found || done) return;
          found = true;
          on.found?.();
        },
      });
      watch = watching;
      c.on('open', () => {
        if (done) {
          c.close();
          return;
        }
        finish();
        resolve(
          wrap(c, () => {
            watching.stop(true);
            p.destroy();
          }),
        );
      });
      const broke = () => fail(found ? 'noPath' : 'unreachable');
      c.on('error', broke);
      c.on('close', broke);
    };

    open = () => {
      const p = new Peer({ config: { iceServers: servers } });
      peer = p;
      let lastError: string | null = null;
      const old = () => done || peer !== p;
      p.on('open', () => {
        if (old()) return;
        clearTimeout(waited);
        lastError = null;
        tries.settle();
        on.room?.('ready', null);
        // Back after a drop while linking: the link is already on its way.
        if (!conn) connect(p);
      });
      p.on('disconnected', () => {
        if (old()) return;
        on.room?.('retrying', lastError);
        tries.lost();
      });
      p.on('error', (err) => {
        if (old()) return;
        if (err.type === 'peer-unavailable') fail('noRoom');
        else if (SERVER_ERRORS.includes(err.type)) {
          lastError = err.type;
          on.room?.('retrying', err.type);
          tries.lost();
        } else fail('unreachable');
      });
    };

    on.room?.('starting', null);
    void getIceServers().then((setup) => {
      if (done) return;
      servers = setup.iceServers;
      on.details?.({ relay: setup.relay });
      waited = setTimeout(() => {
        if (!tries.trying()) on.room?.('retrying', 'no answer');
        fail('serverDown');
      }, T.serverWaitSec * 1000);
      open();
    });
  });

  return {
    result,
    cancel() {
      if (done) return;
      finish();
      watch?.stop();
      peer?.destroy();
    },
  };
}
