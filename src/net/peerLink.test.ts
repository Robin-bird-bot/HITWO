/**
 * The link through PeerJS (65-play-together-fix.md, sections 3, 4 and 6), on
 * a made-up `Peer` that does what PeerJS 1.5's does, so `peerjs` never loads:
 * the host stays findable under the same code, and joining tells its steps
 * and fails for the right reason.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../config/balance';
import { peerIdOf, readRoomCode } from './roomCode';
import type { LinkDetails, RoomState, Transport } from './transport';

const T = BALANCE.together;
const R = T.reconnectSec;
const S = 1000;
const CODE = readRoomCode('MAPLE 42')!;
const ICE = [{ urls: ['stun:made-up.example'] }];

class Emitter {
  private fns = new Map<string, ((arg?: unknown) => void)[]>();
  on(event: string, fn: (arg?: unknown) => void) {
    this.fns.set(event, [...(this.fns.get(event) ?? []), fn]);
    return this;
  }
  emit(event: string, arg?: unknown) {
    for (const fn of this.fns.get(event) ?? []) fn(arg);
  }
}

/** The link's own connection: its ICE state, and stats with one way of each kind. */
class FakePc {
  iceConnectionState = 'new';
  private fns = new Set<() => void>();
  addEventListener(_: string, fn: () => void) {
    this.fns.add(fn);
  }
  removeEventListener(_: string, fn: () => void) {
    this.fns.delete(fn);
  }
  listeners = () => this.fns.size;
  go(state: string) {
    this.iceConnectionState = state;
    for (const fn of [...this.fns]) fn();
  }
  getStats = async () =>
    new Map(
      ['host', 'host', 'srflx', 'relay'].map((candidateType, i) => [
        `L${i}`,
        { id: `L${i}`, type: 'local-candidate', candidateType },
      ]),
    );
}

class FakeConn extends Emitter {
  open = false;
  peerConnection: FakePc | null = null;
  send = vi.fn();
  close = vi.fn(() => {
    if (!this.open) return;
    this.open = false;
    this.emit('close');
  });
  opens() {
    this.open = true;
    this.emit('open');
  }
}

/** Every `Peer` made, newest last. */
const peers: FakePeer[] = [];
class FakePeer extends Emitter {
  id: string | undefined;
  options: unknown;
  disconnected = false;
  destroyed = false;
  conns: { id: string; conn: FakeConn }[] = [];
  /** It has been through to the server, so an error only disconnects it. */
  private had = false;
  constructor(a?: unknown, b?: unknown) {
    super();
    this.id = typeof a === 'string' ? a : undefined;
    this.options = typeof a === 'string' ? b : a;
    peers.push(this);
  }
  reconnect = vi.fn(() => {
    if (!this.disconnected || this.destroyed) throw new Error('not disconnected');
    this.disconnected = false;
  });
  connect(id: string) {
    const conn = new FakeConn();
    this.conns.push({ id, conn });
    return conn;
  }
  /** Through to the server. */
  opens() {
    this.had = true;
    this.emit('open', this.id);
  }
  /** Loses the server. */
  drops() {
    if (this.disconnected) return;
    this.disconnected = true;
    this.emit('disconnected');
  }
  /** An error that ends it: destroyed if it never got through, else only disconnected. */
  fails(type: string) {
    this.emit('error', { type });
    if (this.had) this.drops();
    else this.destroy();
  }
  destroy() {
    if (this.destroyed) return;
    this.drops();
    this.destroyed = true;
  }
}

vi.mock('peerjs', () => ({ Peer: FakePeer }));
vi.mock('./iceServers', () => ({
  getIceServers: async () => ({ iceServers: ICE, relayServers: [], relay: 'set' }),
}));

const { hostPeer, joinPeer } = await import('./peerLink');

const last = () => peers[peers.length - 1]!;
const wait = (sec: number) => vi.advanceTimersByTimeAsync(sec * S);

/** The page: hidden, then shown again, as a phone that locks is. */
const page = { visibilityState: 'visible', fns: new Set<() => void>() };
const wake = () => {
  page.visibilityState = 'visible';
  for (const fn of [...page.fns]) fn();
};

beforeEach(() => {
  vi.useFakeTimers();
  peers.length = 0;
  page.fns.clear();
  vi.stubGlobal('document', {
    get visibilityState() {
      return page.visibilityState;
    },
    addEventListener: (_: string, fn: () => void) => page.fns.add(fn),
    removeEventListener: (_: string, fn: () => void) => page.fns.delete(fn),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the host stays findable', () => {
  async function hosting() {
    const rooms: [RoomState, string | null][] = [];
    const details: Partial<LinkDetails>[] = [];
    const joined: Transport[] = [];
    const taken = vi.fn();
    const room = hostPeer(CODE, {
      join: (t) => joined.push(t),
      taken,
      room: (state, error) => rooms.push([state, error]),
      details: (d) => details.push(d),
    });
    await wait(0);
    return { room, rooms, details, joined, taken };
  }

  it('asks for the code with our ICE servers, and says when it’s ready', async () => {
    const h = await hosting();
    expect(peers).toHaveLength(1);
    expect(last().id).toBe(peerIdOf(CODE));
    expect(last().options).toEqual({ config: { iceServers: ICE } });
    expect(h.rooms).toEqual([['starting', null]]);
    last().opens();
    expect(h.rooms.at(-1)).toEqual(['ready', null]);
    expect(h.details).toContainEqual({ relay: 'set' });
  });

  it('losing the server: reconnects after 2 s, then every 3 s, with the same peer', async () => {
    const h = await hosting();
    const p = last();
    p.opens();
    p.drops();
    expect(h.rooms.at(-1)).toEqual(['retrying', null]);
    await wait(R.first - 0.1);
    expect(p.reconnect).not.toHaveBeenCalled();
    await wait(0.2);
    expect(p.reconnect).toHaveBeenCalledTimes(1);
    // It didn't get through.
    p.fails('network');
    expect(h.rooms.at(-1)).toEqual(['retrying', 'network']);
    await wait(R.every);
    expect(p.reconnect).toHaveBeenCalledTimes(2);
    p.opens();
    expect(h.rooms.at(-1)).toEqual(['ready', null]);
    await wait(20);
    expect(p.reconnect).toHaveBeenCalledTimes(2);
    expect(peers).toHaveLength(1);
    expect(h.room.alive()).toBe(true);
  });

  it('never through to the server: a new peer with the same code', async () => {
    const h = await hosting();
    last().fails('network');
    expect(h.rooms.at(-1)).toEqual(['retrying', 'network']);
    await wait(R.first + 0.1);
    expect(peers).toHaveLength(2);
    expect(last().id).toBe(peerIdOf(CODE));
    last().opens();
    expect(h.rooms.at(-1)).toEqual(['ready', null]);
    expect(h.taken).not.toHaveBeenCalled();
  });

  it('a phone that wakes reconnects at once', async () => {
    await hosting();
    const p = last();
    p.opens();
    page.visibilityState = 'hidden';
    p.drops();
    wake();
    expect(p.reconnect).toHaveBeenCalledTimes(1);
    // One that never dropped has nothing to do.
    p.opens();
    wake();
    expect(p.reconnect).toHaveBeenCalledTimes(1);
  });

  it('a code in use at the start is another code at once', async () => {
    const h = await hosting();
    last().fails('unavailable-id');
    expect(h.taken).toHaveBeenCalledTimes(1);
  });

  it('after being ready it keeps its code for 30 s, then takes another', async () => {
    const h = await hosting();
    const p = last();
    p.opens();
    p.drops();
    // The server still holds the old one: refused on every try.
    p.reconnect.mockImplementation(() => {
      p.disconnected = false;
      setTimeout(() => p.fails('unavailable-id'), 50);
    });
    await wait(R.first + R.keepCode - 1);
    expect(h.taken).not.toHaveBeenCalled();
    expect(p.reconnect.mock.calls.length).toBeGreaterThan(8);
    expect(h.rooms.at(-1)).toEqual(['retrying', 'unavailable-id']);
    await wait(R.every + 1.1);
    expect(h.taken).toHaveBeenCalledTimes(1);
  });

  it('a device that connects joins, and the panel hears how its link is doing', async () => {
    const h = await hosting();
    last().opens();
    const conn = new FakeConn();
    last().emit('connection', conn);
    const pc = (conn.peerConnection = new FakePc());
    await wait(0.2);
    pc.go('checking');
    pc.go('connected');
    conn.opens();
    expect(h.joined).toHaveLength(1);
    await wait(0);
    expect(h.details).toContainEqual({ ice: 'connected' });
    expect(h.details).toContainEqual({ ways: { wifi: 2, internet: 1, relay: 1 } });
    conn.close();
    expect(h.details.at(-1)).toEqual({ ice: 'closed' });
    expect(pc.listeners()).toBe(0);
  });

  it('closing it stops everything', async () => {
    const h = await hosting();
    last().opens();
    last().drops();
    const said = h.rooms.length;
    h.room.close();
    await wait(60);
    expect(last().destroyed).toBe(true);
    expect(last().reconnect).not.toHaveBeenCalled();
    expect(h.rooms).toHaveLength(said);
    expect(h.room.alive()).toBe(false);
    expect(page.fns.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('joining in steps', () => {
  async function joining() {
    const found = vi.fn();
    const rooms: [RoomState, string | null][] = [];
    const details: Partial<LinkDetails>[] = [];
    let end: Transport | string | null = null;
    const attempt = joinPeer(CODE, {
      found,
      room: (state, error) => rooms.push([state, error]),
      details: (d) => details.push(d),
    });
    attempt.result.then(
      (t) => (end = t),
      (e: { why: string }) => (end = e.why),
    );
    await wait(0);
    return { attempt, found, rooms, details, end: () => end };
  }

  /** Through to the server, and asked for the room. */
  async function asking() {
    const j = await joining();
    last().opens();
    const { id, conn } = last().conns[0]!;
    expect(id).toBe(peerIdOf(CODE));
    const pc = (conn.peerConnection = new FakePc());
    await wait(0.2);
    return { ...j, conn, pc };
  }

  it('links, telling when the room was found', async () => {
    const j = await asking();
    expect(last().options).toEqual({ config: { iceServers: ICE } });
    expect(j.found).not.toHaveBeenCalled();
    j.pc.go('checking');
    expect(j.found).toHaveBeenCalledTimes(1);
    j.pc.go('connected');
    j.conn.opens();
    await wait(0);
    expect(j.end()).toMatchObject({ close: expect.any(Function) as unknown });
    expect(j.found).toHaveBeenCalledTimes(1);
    // The link's up: it doesn't need the server.
    last().drops();
    await wait(20);
    expect(last().reconnect).not.toHaveBeenCalled();
    expect((j.end() as unknown as Transport).kind).toBeNull();
    (j.end() as unknown as Transport).close();
    expect(last().destroyed).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('no room by that code', async () => {
    const j = await asking();
    last().emit('error', { type: 'peer-unavailable' });
    await wait(0);
    expect(j.end()).toBe('noRoom');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('the room server doesn’t answer, or can’t be reached: serverDown after 6 s', async () => {
    const quiet = await joining();
    await wait(T.serverWaitSec - 0.1);
    expect(quiet.end()).toBeNull();
    await wait(0.2);
    expect(quiet.end()).toBe('serverDown');
    expect(quiet.rooms.at(-1)).toEqual(['retrying', 'no answer']);

    const offline = await joining();
    const before = peers.length;
    last().fails('network');
    expect(offline.rooms.at(-1)).toEqual(['retrying', 'network']);
    await wait(R.first + 0.1);
    expect(peers.length).toBe(before + 1);
    last().fails('network');
    await wait(T.serverWaitSec);
    expect(offline.end()).toBe('serverDown');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gets in on another try', async () => {
    const j = await joining();
    last().fails('socket-error');
    await wait(R.first + 0.1);
    last().opens();
    expect(j.rooms.at(-1)).toEqual(['ready', null]);
    expect(last().conns).toHaveLength(1);
    // Dropped and back while linking: it doesn't ask for the room twice.
    last().drops();
    await wait(R.first + 0.1);
    expect(last().reconnect).toHaveBeenCalledTimes(1);
    last().opens();
    expect(last().conns).toHaveLength(1);
    await wait(T.serverWaitSec);
    expect(j.end()).toBeNull();
    j.attempt.cancel();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('found, but the two can’t link: noPath, and LINK says FAILED', async () => {
    const j = await asking();
    j.pc.go('checking');
    // PeerJS closes the connection as it gives the error.
    j.pc.iceConnectionState = 'closed';
    j.conn.emit('error', { type: 'negotiation-failed' });
    await wait(0);
    expect(j.end()).toBe('noPath');
    expect(j.details.filter((d) => d.ice).at(-1)).toEqual({ ice: 'failed' });
  });

  it('anything else is unreachable', async () => {
    const broke = await asking();
    broke.conn.emit('error', { type: 'webrtc' });
    await wait(0);
    expect(broke.end()).toBe('unreachable');
    const odd = await joining();
    last().emit('error', { type: 'browser-incompatible' });
    await wait(0);
    expect(odd.end()).toBe('unreachable');
  });

  it('CANCEL stops it', async () => {
    const j = await asking();
    j.attempt.cancel();
    expect(last().destroyed).toBe(true);
    await wait(30);
    expect(j.end()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
