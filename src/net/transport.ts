/**
 * A link to the other computer (61-play-together-test.md, sections 2 and 4),
 * whichever way it goes: a window on this computer (`localLink.ts`), PeerJS
 * (`peerLink.ts`), or two ends joined in memory (`memoryPair`, for tests and
 * the pretend player).
 */
import { parseMsg, type Msg } from './protocol';

/** Which way the link goes (§4): the chip's words come from this. */
export type LinkKind = 'local' | 'lan' | 'internet' | 'relay';

export interface Transport {
  /** Sends a message; nothing happens once the link is closed. */
  send(msg: Msg): void;
  /** Every message that arrives (already checked: anything malformed was dropped). Returns a stop. */
  onMessage(fn: (msg: Msg) => void): () => void;
  /** The other end closed, or the link broke (not when this end calls `close`). Returns a stop. */
  onClose(fn: () => void): () => void;
  close(): void;
  /** Which way the link goes; null until it's known. It can change (PeerJS reads it every 5 s). */
  readonly kind: LinkKind | null;
}

/** One direction of a memory pair: how late its messages arrive, and which it drops. */
export interface MemoryLeg {
  /** Each message arrives this late (ms)... */
  lagMs?: number;
  /** ...give or take up to this (ms). Late messages can pass earlier ones. */
  wobbleMs?: number;
  /** This share of the messages `dropOnly` picks (all of them, without it) never arrives. */
  drop?: number;
  dropOnly?: (msg: Msg) => boolean;
}

export interface MemoryPairOptions {
  /** What `a` sends, and what `b` sends. */
  a?: MemoryLeg;
  b?: MemoryLeg;
  /** The wobble and drops' random source, numbers in [0, 1) (seed it in tests). */
  random?: () => number;
  kind?: LinkKind;
}

/**
 * Two transports joined in memory. Messages go through JSON and the
 * protocol's check like any link's, and arrive on a timer (fake timers in
 * tests), so they're never handled inside `send`.
 */
export function memoryPair(opts: MemoryPairOptions = {}): [Transport, Transport] {
  const random = opts.random ?? (() => 0.5);
  interface End {
    messages: Set<(msg: Msg) => void>;
    closes: Set<() => void>;
    closed: boolean;
  }
  const ends: [End, End] = [
    { messages: new Set(), closes: new Set(), closed: false },
    { messages: new Set(), closes: new Set(), closed: false },
  ];
  const make = (me: 0 | 1, leg: MemoryLeg): Transport => {
    const self = ends[me];
    const other = ends[me === 0 ? 1 : 0];
    const lag = leg.lagMs ?? 0;
    const wobble = leg.wobbleMs ?? 0;
    return {
      kind: opts.kind ?? 'local',
      send(msg) {
        if (self.closed) return;
        if (leg.drop && (!leg.dropOnly || leg.dropOnly(msg)) && random() < leg.drop) return;
        const wire = JSON.stringify(msg);
        const late = wobble ? (random() * 2 - 1) * wobble : 0;
        setTimeout(
          () => {
            // What was sent before a close still arrives; nothing reaches an end that closed.
            if (other.closed) return;
            const got = parseMsg(JSON.parse(wire));
            if (got) for (const fn of [...other.messages]) fn(got);
          },
          Math.max(0, lag + late),
        );
      },
      onMessage(fn) {
        self.messages.add(fn);
        return () => self.messages.delete(fn);
      },
      onClose(fn) {
        self.closes.add(fn);
        return () => self.closes.delete(fn);
      },
      close() {
        if (self.closed) return;
        self.closed = true;
        // The other end hears of it after everything already on its way.
        setTimeout(
          () => {
            if (other.closed) return;
            other.closed = true;
            for (const fn of [...other.closes]) fn();
          },
          lag + wobble + 1,
        );
      },
    };
  };
  return [make(0, opts.a ?? {}), make(1, opts.b ?? {})];
}

/** Why a join failed before the host answered (§6.4); `full` and `version` come from the host. */
export type JoinFailReason = 'noRoom' | 'unreachable';

/** A join that couldn't reach a host. */
export class JoinFailure extends Error {
  readonly why: JoinFailReason;
  constructor(why: JoinFailReason) {
    super(why);
    this.why = why;
  }
}
