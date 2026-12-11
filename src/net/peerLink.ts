/**
 * Two computers through PeerJS (61-play-together-test.md, sections 1 and 4).
 * Its free cloud server introduces the two browsers; then they talk directly
 * (WebRTC), or through a relay when a network blocks that.
 *
 * The only file that imports `peerjs`, and it's loaded with `import()` where
 * it's used (session.ts), so Vitest and the menu's bundle never load it.
 * Kept small: it needs real browsers, so it isn't unit tested.
 */
import { Peer, type DataConnection } from 'peerjs';
import { BALANCE } from '../config/balance';
import { linkKind } from './linkKind';
import { parseMsg } from './protocol';
import { peerIdOf, type RoomCode } from './roomCode';
import { JoinFailure, type LinkKind, type Transport } from './transport';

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
  const timer = setInterval(read, BALANCE.together.kindEverySec * 1000);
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

export interface PeerRoom {
  close(): void;
  alive(): boolean;
}

/**
 * Hosts the room on PeerJS as `hitwo-<code>`. Each computer that connects
 * is handed to `join`; if the id is taken, `taken` (the host picks another).
 */
export function hostPeer(
  code: RoomCode,
  on: { join(t: Transport): void; taken(): void },
): PeerRoom {
  const peer = new Peer(peerIdOf(code));
  let closed = false;
  peer.on('connection', (conn) => {
    if (closed) {
      conn.close();
      return;
    }
    conn.on('open', () => {
      if (closed) conn.close();
      else on.join(wrap(conn, () => {}));
    });
  });
  peer.on('error', (err) => {
    if (err.type !== 'unavailable-id' || closed) return;
    closed = true;
    peer.destroy();
    on.taken();
  });
  return {
    close() {
      closed = true;
      peer.destroy();
    },
    alive: () => !closed && !peer.destroyed,
  };
}

/**
 * Joins `hitwo-<code>` from a new peer (any id). It fails with `noRoom` if
 * there's no such peer, and `unreachable` for anything else; the session
 * gives up after `joinGiveUpSec` on its own.
 */
export function joinPeer(code: RoomCode): { result: Promise<Transport>; cancel(): void } {
  const peer = new Peer();
  let done = false;
  const result = new Promise<Transport>((resolve, reject) => {
    const fail = (why: JoinFailure['why']) => {
      if (done) return;
      done = true;
      peer.destroy();
      reject(new JoinFailure(why));
    };
    peer.on('open', () => {
      if (done) return;
      const conn = peer.connect(peerIdOf(code), { serialization: 'json', reliable: true });
      conn.on('open', () => {
        if (done) {
          conn.close();
          return;
        }
        done = true;
        resolve(wrap(conn, () => peer.destroy()));
      });
      conn.on('error', () => fail('unreachable'));
    });
    peer.on('error', (err) => fail(err.type === 'peer-unavailable' ? 'noRoom' : 'unreachable'));
  });
  return {
    result,
    cancel() {
      if (done) return;
      done = true;
      peer.destroy();
    },
  };
}
