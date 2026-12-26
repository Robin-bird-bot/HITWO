/**
 * Land for maps beside the hike's (80-trail-recap-icon-costs-and-tier-v.md,
 * section 1.5): the trail recap's sections, and the booklet's boards.
 *
 * `landService` keeps only the current section's land, and a second request
 * throws the first away. This one has its own worker, its own statuses and
 * its own few lands, and never touches the hike's:
 * - one land is drawn at a time; the rest wait in line, and one nobody wants
 *   any more leaves the line;
 * - at most [4] lands are held at once; the next waits until one is let go;
 * - a slow one is `late` and keeps drawing, and one that fails is tried once
 *   more with a new worker (97-co-op-changes.md, section 1);
 * - a land's images are closed when its last user lets go;
 * - with nobody left, the worker stops, so a phone gets its memory back.
 *
 * Without a worker (no OffscreenCanvas) every request fails at once, and the
 * map uses its classic look. It never draws on the main thread.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { MAP_STYLE } from '../../../config/mapStyle';
import type { LandResult } from './generate';
import {
  closeLand,
  giveUpSecondsFor,
  workerSupported,
  type LandRequest,
  type LandStatus,
} from './landService';

const IDLE: LandStatus = { status: 'idle' };
const DRAWING: LandStatus = { status: 'drawing', onMain: false };
const LATE: LandStatus = { status: 'late' };
/** The give-up timer's tick, and the most one late tick counts (as the hike's). */
const TICK_MS = 250;
const TICK_MAX = 500;

/** The part of a Worker this uses (tests give their own). */
export type LandWorkerLike = Pick<Worker, 'postMessage' | 'terminate'> & {
  onmessage: ((e: MessageEvent) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
};

interface Entry {
  req: LandRequest;
  status: LandStatus;
  users: number;
}

export interface SideLand {
  /** Asks for a land, or joins the others using it. Call what it returns to let go. */
  want(req: LandRequest): () => void;
  status(key: string | undefined): LandStatus;
  subscribe(l: () => void): () => void;
}

/** A side land service: `make` starts its worker, or gives null where there can't be one. */
export function createSideLand(make: () => LandWorkerLike | null): SideLand {
  const entries = new Map<string, Entry>();
  const listeners = new Set<() => void>();
  let queue: string[] = [];
  let worker: LandWorkerLike | null = null;
  let running: {
    key: string;
    id: number;
    timer: ReturnType<typeof setInterval>;
    /** Failed once already: the next time is the last. */
    again?: true;
  } | null = null;
  let nextId = 1;

  const tell = () => {
    for (const l of listeners) l();
  };
  const stopWorker = () => {
    worker?.terminate();
    worker = null;
  };
  const held = () => [...entries.values()].filter((e) => e.status.status === 'ready').length;

  /** The running land is done, one way or the other. */
  const finish = (status: LandStatus) => {
    const done = running;
    if (!done) return;
    if (status.status === 'failed' && !done.again && entries.get(done.key)?.users) {
      done.again = true;
      stopWorker();
      ask(done.key);
      return;
    }
    clearInterval(done.timer);
    running = null;
    const e = entries.get(done.key);
    // Nobody waited for it: its images go straight away.
    if (!e || e.users === 0) {
      if (status.status === 'ready') closeLand(status.result);
      entries.delete(done.key);
    } else {
      e.status = status;
    }
    if (status.status === 'failed') {
      stopWorker();
      if (e) console.warn(`Side land failed; using the classic map. ${status.error}`);
    }
    tell();
    pump();
  };

  /** Stops the running land: it's slow, and nobody wants it any more. */
  const drop = () => {
    if (!running) return;
    clearInterval(running.timer);
    entries.delete(running.key);
    running = null;
    stopWorker();
    pump();
  };

  /** Sends the running land to the worker, starting one if there isn't one. */
  const ask = (key: string) => {
    const e = entries.get(key)!;
    const id = nextId++;
    running!.id = id;
    try {
      worker ??= make();
      if (!worker) {
        // There can't be one here: no use asking again.
        running!.again = true;
        throw new Error('No worker here');
      }
      worker.onmessage = (m) => {
        const msg = m.data as { id: number; ok: boolean; result?: LandResult; error?: string };
        if (msg.id !== running?.id) {
          if (msg.ok && msg.result) closeLand(msg.result);
          return;
        }
        finish(
          msg.ok && msg.result
            ? { status: 'ready', result: msg.result }
            : { status: 'failed', error: msg.error ?? 'The land worker failed' },
        );
      };
      worker.onerror = (err) =>
        finish({ status: 'failed', error: err.message || 'The land worker failed' });
      worker.postMessage({ id, key, input: e.req.input, scale: e.req.scale, fail: false });
    } catch (err) {
      finish({ status: 'failed', error: err instanceof Error ? err.message : String(err) });
    }
  };

  const pump = () => {
    if (running) return;
    if (!entries.size) {
      stopWorker();
      return;
    }
    if (held() >= MAP_STYLE.sideLand.keep) return;
    const key = queue.shift();
    const e = key === undefined ? undefined : entries.get(key);
    if (key === undefined || !e) {
      if (queue.length) pump();
      return;
    }
    const limit = giveUpSecondsFor(e.req.input) * 1000;
    let spent = 0;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if (typeof document === 'undefined' || !document.hidden)
        spent += Math.min(now - last, TICK_MAX);
      last = now;
      if (spent < limit) return;
      clearInterval(timer);
      if (!e.users) return drop();
      e.status = LATE;
      tell();
    }, TICK_MS);
    running = { key, id: 0, timer };
    ask(key);
  };

  const letGo = (key: string) => {
    const e = entries.get(key);
    if (!e) return;
    e.users -= 1;
    if (e.users > 0) return;
    // Being drawn: `finish` clears it up, unless someone wants it again first. A late one
    // stops now, so the next can start.
    if (running?.key === key) {
      if (e.status === LATE) drop();
      return;
    }
    queue = queue.filter((k) => k !== key);
    if (e.status.status === 'ready') closeLand(e.status.result);
    entries.delete(key);
    pump();
  };

  return {
    want(req) {
      let e = entries.get(req.key);
      if (!e) {
        e = { req, status: DRAWING, users: 0 };
        entries.set(req.key, e);
        queue.push(req.key);
      }
      e.users += 1;
      pump();
      tell();
      let done = false;
      return () => {
        if (done) return;
        done = true;
        letGo(req.key);
      };
    },
    status: (key) => (key ? entries.get(key)?.status : undefined) ?? IDLE,
    subscribe(l) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

/** The game's own: a second land worker, started when it's first wanted. */
export const sideLand = createSideLand(() =>
  workerSupported()
    ? new Worker(new URL('./landWorker.ts', import.meta.url), { type: 'module' })
    : null,
);

/** A side map's land, followed as it changes: the same shape as `useLand`. Null asks for nothing. */
export function useSideLand(req: LandRequest | null): LandStatus {
  const key = req?.key;
  const status = useSyncExternalStore(
    sideLand.subscribe,
    () => sideLand.status(key),
    () => IDLE,
  );
  useEffect(
    () => (req ? sideLand.want(req) : undefined),
    // The request object can change every render; its key says what it asks for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return status;
}
