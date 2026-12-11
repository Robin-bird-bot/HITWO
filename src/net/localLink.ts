/**
 * Two windows on one computer (61-play-together-test.md, sections 1 and 4):
 * host and join over the room's `BroadcastChannel`, with no network at all.
 *
 * The channel is shared by every window on it, so each link has an id and
 * every post says who it's from and to:
 * - a join **knocks**; the host answers **here** within `localWaitSec`, and
 *   each side then has a `Transport` to the other;
 * - **msg** carries a protocol message; **close** says that end closed.
 *
 * The host gives every window that knocks its own transport; the session
 * lets the first hello in and tells later ones `full`. A window that closes
 * says `bye` first if it can (on `pagehide`).
 */
import { BALANCE } from '../config/balance';
import { parseMsg, type Msg } from './protocol';
import { channelOf, type RoomCode } from './roomCode';
import { linkKind } from './linkKind';
import type { Transport } from './transport';

type Post =
  | { k: 'knock'; from: string }
  | { k: 'here'; from: string; to: string }
  | { k: 'msg'; from: string; to: string; m: unknown }
  | { k: 'close'; from: string; to: string };

const isPost = (v: unknown): v is Post => {
  if (typeof v !== 'object' || v === null) return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p.from === 'string' &&
    (p.k === 'knock' ||
      ((p.k === 'here' || p.k === 'msg' || p.k === 'close') && typeof p.to === 'string'))
  );
};

/** Posts on the channel; a channel already closed (the window is going) takes nothing. */
function post(ch: BroadcastChannel, p: Post): void {
  try {
    ch.postMessage(p);
  } catch {
    // Closed: nothing to say.
  }
}

/** A fresh id for a link on the channel. */
const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** The window's `pagehide`, where there is a window (not in tests). */
function onPageHide(fn: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('pagehide', fn);
  return () => window.removeEventListener('pagehide', fn);
}

interface Peer {
  messages: Set<(msg: Msg) => void>;
  closes: Set<() => void>;
  closed: boolean;
}

/** A transport to `them` over a channel this link already listens on. */
function channelTransport(
  ch: BroadcastChannel,
  me: string,
  them: string,
  peer: Peer,
  onClosed: () => void,
): Transport {
  return {
    kind: linkKind('channel'),
    send(msg) {
      if (peer.closed) return;
      post(ch, { k: 'msg', from: me, to: them, m: msg });
    },
    onMessage(fn) {
      peer.messages.add(fn);
      return () => peer.messages.delete(fn);
    },
    onClose(fn) {
      peer.closes.add(fn);
      return () => peer.closes.delete(fn);
    },
    close() {
      if (peer.closed) return;
      peer.closed = true;
      post(ch, { k: 'close', from: me, to: them });
      onClosed();
    },
  };
}

/** Passes a post meant for this link on to its peer. */
function deliver(peer: Peer | undefined, got: Post, after: () => void): void {
  if (!peer || peer.closed) return;
  if (got.k === 'msg') {
    const msg = parseMsg(got.m);
    if (msg) for (const fn of [...peer.messages]) fn(msg);
  } else if (got.k === 'close') {
    peer.closed = true;
    after();
    for (const fn of [...peer.closes]) fn();
  }
}

/** Says `bye` and closes, for a window going away. */
function byeAndClose(t: Transport): void {
  t.send({ t: 'bye' });
  t.close();
}

export interface LocalRoom {
  close(): void;
  alive(): boolean;
}

/**
 * Hosts a room on its channel: every window that knocks gets a transport,
 * handed to `onJoin`.
 */
export function hostLocal(
  code: RoomCode,
  onJoin: (t: Transport) => void,
  opts: { id?: string } = {},
): LocalRoom {
  const me = opts.id ?? newId();
  const ch = new BroadcastChannel(channelOf(code));
  const peers = new Map<string, { peer: Peer; t: Transport }>();
  let open = true;
  let stopHide = () => {};
  ch.onmessage = (e: MessageEvent) => {
    const got: unknown = e.data;
    if (!open || !isPost(got)) return;
    const from = got.from;
    if (got.k === 'knock') {
      // Every window that knocks gets its own transport (a second knock just hears "here" again).
      if (!peers.has(from)) {
        const peer: Peer = { messages: new Set(), closes: new Set(), closed: false };
        const t = channelTransport(ch, me, from, peer, () => peers.delete(from));
        peers.set(from, { peer, t });
        post(ch, { k: 'here', from: me, to: from });
        onJoin(t);
      } else {
        post(ch, { k: 'here', from: me, to: from });
      }
      return;
    }
    if (got.k === 'here' || got.to !== me) return;
    deliver(peers.get(from)?.peer, got, () => peers.delete(from));
  };
  const close = () => {
    if (!open) return;
    for (const { t } of [...peers.values()]) t.close();
    open = false;
    stopHide();
    ch.close();
  };
  stopHide = onPageHide(() => {
    for (const { t } of [...peers.values()]) byeAndClose(t);
    close();
  });
  return { close, alive: () => open };
}

/**
 * Joins a room on this computer: knocks, and waits `waitMs` for the host's
 * answer. A transport if a window answered, else null (try PeerJS).
 */
export function joinLocal(
  code: RoomCode,
  opts: { waitMs?: number; id?: string; signal?: { cancelled: boolean } } = {},
): Promise<Transport | null> {
  const waitMs = opts.waitMs ?? BALANCE.together.localWaitSec * 1000;
  const me = opts.id ?? newId();
  const ch = new BroadcastChannel(channelOf(code));
  return new Promise((resolve) => {
    let host: string | null = null;
    const peer: Peer = { messages: new Set(), closes: new Set(), closed: false };
    let stopHide = () => {};
    const shut = () => {
      stopHide();
      ch.close();
    };
    const timer = setTimeout(() => {
      if (host) return;
      ch.onmessage = null;
      shut();
      resolve(null);
    }, waitMs);
    ch.onmessage = (e: MessageEvent) => {
      const got: unknown = e.data;
      if (!isPost(got) || got.k === 'knock' || got.to !== me) return;
      if (got.k === 'here') {
        if (host) return;
        clearTimeout(timer);
        if (opts.signal?.cancelled) {
          post(ch, { k: 'close', from: me, to: got.from });
          shut();
          resolve(null);
          return;
        }
        host = got.from;
        const t = channelTransport(ch, me, host, peer, shut);
        stopHide = onPageHide(() => byeAndClose(t));
        resolve(t);
        return;
      }
      if (got.from === host) deliver(peer, got, shut);
    };
    post(ch, { k: 'knock', from: me });
  });
}
