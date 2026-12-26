/**
 * Getting a section's land onto the screen (Phase 10.5, section 8):
 *
 * - In a Web Worker with OffscreenCanvas where there is one; otherwise on the
 *   main thread, behind a short "Drawing the map…" overlay.
 * - Only the current section's land is kept; the previous one's images are
 *   let go when the next section's land is asked for.
 * - Past its time ([15] s) the map shows Classic, and the land keeps drawing
 *   (`late`; 97-co-op-changes.md, section 1). Once it's ready it waits for
 *   SHOW IT, or for the next phase to start.
 * - If it fails, it's tried once more with a new worker. Failing again, that
 *   section uses the classic map: it's logged, and the screen shows a toast.
 * - The time it took is kept for the debug panel.
 *
 * Nothing is saved: the land comes from the run seed, the section and its
 * tiles, so a reload makes the same one.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { MAP_STYLE } from '../../../config/mapStyle';
import { generate, type LandResult } from './generate';
import type { LandInput } from './land/model';

export type LandStatus =
  | { status: 'idle' }
  | { status: 'drawing'; onMain: boolean }
  /** Past its time: Classic is on screen, and it's still drawing. */
  | { status: 'late' }
  /** `waiting`: it came late, and it isn't on the map until `showLand`. */
  | { status: 'ready'; result: LandResult; waiting?: true }
  | { status: 'failed'; error: string };

export interface LandRequest {
  key: string;
  input: LandInput;
  scale: number;
}

const IDLE: LandStatus = { status: 'idle' };
/** The give-up timer ticks every 250 ms; one tick never counts more than this. */
const TICK_MAX = 500;
const statuses = new Map<string, LandStatus>();
const listeners = new Set<() => void>();
let currentKey: string | undefined;
/** Debug: the next request fails on purpose (the fallback test). */
let failNext = false;
/**
 * The last generation's time, for the debug panel: the parts, and the whole
 * wait from asking to ready (`wall`), with the section's middle rows and its
 * give-up time.
 */
export type LandTimingView = LandResult['timings'] & { wall: number; rows: number; giveUp: number };
let lastTimings: LandTimingView | undefined;

/** A section's middle rows, from its land input (the highest row less the checkpoint). */
export const middleRowsOf = (input: LandInput): number =>
  Math.max(1, ...(input.tiles ?? []).map((t) => t.row ?? 0)) - 1;

/**
 * How long to wait before showing the classic map (56, section 11.5): the
 * budget's seconds × max(1, middle rows ÷ 7).
 */
export const giveUpSecondsFor = (input: LandInput): number =>
  MAP_STYLE.budget.giveUpSeconds * Math.max(1, middleRowsOf(input) / MAP_STYLE.budget.giveUpRows);

function set(key: string, status: LandStatus) {
  statuses.set(key, status);
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const landStatus = (key: string | undefined): LandStatus =>
  (key && statuses.get(key)) || IDLE;

export const lastLandTimings = () => lastTimings;

export function failNextLand(): void {
  failNext = true;
}

// ── The worker ───────────────────────────────────────────────────────────────

let worker: Worker | null | undefined;
let nextId = 1;
const pending = new Map<number, { resolve(r: LandResult): void; reject(e: Error): void }>();

/** Can a worker draw land here (OffscreenCanvas and ImageBitmaps)? */
export function workerSupported(): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    'transferToImageBitmap' in OffscreenCanvas.prototype
  );
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (!workerSupported()) return (worker = null);
  try {
    worker = new Worker(new URL('./landWorker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (e: MessageEvent) => {
      const msg = e.data as { id: number; ok: boolean; result?: LandResult; error?: string };
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.ok && msg.result) p.resolve(msg.result);
      else p.reject(new Error(msg.error ?? 'The land worker failed'));
    });
    worker.addEventListener('error', (e) => {
      for (const p of pending.values()) p.reject(new Error(e.message || 'The land worker failed'));
      pending.clear();
      worker?.terminate();
      worker = null;
    });
  } catch {
    worker = null;
  }
  return worker;
}

/** Stops the worker (stuck, or busy with land nobody wants now); a new one starts on the next request. */
function restartWorker(why: string) {
  worker?.terminate();
  worker = undefined;
  for (const p of pending.values()) p.reject(new Error(why));
  pending.clear();
}

/** The request being made right now (one at a time: a newer one replaces it). */
let inFlight: { key: string } | undefined;

function viaWorker(w: Worker, req: LandRequest, fail: boolean): Promise<LandResult> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, key: req.key, input: req.input, scale: req.scale, fail });
  });
}

async function onMain(req: LandRequest, fail: boolean): Promise<LandResult> {
  // Let the "Drawing the map…" overlay show before the work starts.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  if (fail) throw new Error('Asked to fail (debug)');
  const g = await generate(req.key, req.input, req.scale);
  return { ...g.result, painted: g.painted, sketch: g.sketch };
}

/** Lets go of a land's two images. */
export function closeLand(result: LandResult): void {
  for (const img of [result.painted, result.sketch]) {
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) img.close();
  }
}

function release(status: LandStatus | undefined) {
  if (status?.status === 'ready') closeLand(status.result);
}

/** Asks for a section's land; does nothing if it's already ready, drawing or failed. */
export function requestLand(req: LandRequest): void {
  if (statuses.has(req.key)) return;
  // Only the current section's land is kept.
  if (currentKey && currentKey !== req.key) {
    release(statuses.get(currentKey));
    statuses.delete(currentKey);
  }
  currentKey = req.key;
  // One at a time: land for an older request is no longer wanted.
  if (inFlight && inFlight.key !== req.key) restartWorker('Replaced by newer land');
  const mine = { key: req.key };
  inFlight = mine;
  const fail = failNext;
  failNext = false;
  const started = performance.now();
  const giveUpSeconds = giveUpSecondsFor(req.input);
  const giveUp = giveUpSeconds * 1000;
  // The time only counts while the page is on screen: a background tab runs slowly on purpose.
  // Each tick counts at most TICK_MAX, so a late tick (a throttled tab, or the page busy for a
  // moment) can't add a long gap that the worker spent waiting, not working.
  let spent = 0;
  let last = started;
  let late = false;
  const timer = setInterval(() => {
    const now = performance.now();
    if (typeof document === 'undefined' || !document.hidden)
      spent += Math.min(now - last, TICK_MAX);
    last = now;
    if (spent < giveUp) return;
    clearInterval(timer);
    late = true;
    // Classic for now. The worker isn't stopped: it switches in once it's ready.
    if (inFlight === mine) set(req.key, { status: 'late' });
  }, 250);
  const draw = (): Promise<LandResult> => {
    const w = getWorker();
    if (statuses.get(req.key)?.status !== 'late') set(req.key, { status: 'drawing', onMain: !w });
    return w ? viaWorker(w, req, fail) : onMain(req, fail);
  };
  draw()
    // Once more, with a new worker (nobody wants it any more: straight to the end).
    .catch((err: unknown) => {
      if (inFlight !== mine) throw err;
      console.warn(`Illustrated map failed; trying once more. ${words(err)}`);
      restartWorker('Trying again');
      return draw();
    })
    .then((result) => {
      if (inFlight !== mine) return release({ status: 'ready', result });
      const ms = performance.now() - started;
      lastTimings = {
        ...result.timings,
        wall: ms,
        rows: middleRowsOf(req.input),
        giveUp: giveUpSeconds,
      };
      console.info(
        `Illustrated map: ${ms.toFixed(0)} ms (land ${result.timings.land.toFixed(0)}, features ${result.timings.features.toFixed(0)}, paint ${result.timings.paint.toFixed(0)})${worker ? ' in a worker' : ' on the main thread'}.`,
      );
      set(req.key, { status: 'ready', result, ...(late ? { waiting: true as const } : {}) });
    })
    .catch((err: unknown) => {
      // Replaced by a newer request: not a failure, nobody is waiting for it.
      if (inFlight !== mine) return;
      const error = words(err);
      console.warn(`Illustrated map failed for this section; using the classic map. ${error}`);
      set(req.key, { status: 'failed', error });
    })
    .finally(() => {
      clearInterval(timer);
      if (inFlight === mine) inFlight = undefined;
    });
}

const words = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** Puts a land that came late on the map (97, section 1.2): SHOW IT, or the next phase. */
export function showLand(key: string | undefined): void {
  const status = landStatus(key);
  if (!key || status.status !== 'ready' || !status.waiting) return;
  set(key, { status: 'ready', result: status.result });
}

let phaseSeen: string | undefined;

/**
 * The phase the map is in now, by any name that's its own. As another one
 * starts, a land that's waiting goes on the map by itself: never in the
 * middle of one, under someone's move.
 */
export function landPhase(phase: string): void {
  if (phase === phaseSeen) return;
  phaseSeen = phase;
  showLand(currentKey);
}

/** The last generation's time, followed as it changes (the debug panel). */
export const useLandTimings = (): LandTimingView | undefined =>
  useSyncExternalStore(subscribe, lastLandTimings, lastLandTimings);

/** Debug: draws the current section's land again (with `failNextLand`, the fallback test). */
export function redrawLand(): void {
  if (currentKey) forgetLand(currentKey);
}

/** Forgets a land (debug: draw it again). */
export function forgetLand(key: string): void {
  release(statuses.get(key));
  statuses.delete(key);
  if (currentKey === key) currentKey = undefined;
  // Still drawing: it starts over, and the first one's land isn't wanted.
  if (inFlight?.key === key) {
    inFlight = undefined;
    restartWorker('Drawn again');
  }
  for (const l of listeners) l();
}

/** A section's land for the screen: asked for when needed, followed as it changes. */
export function useLand(req: LandRequest | null): LandStatus {
  const key = req?.key;
  const status = useSyncExternalStore(
    subscribe,
    () => landStatus(key),
    () => IDLE,
  );
  useEffect(() => {
    if (req) requestLand(req);
    // The request object changes every render; its key says what it asks for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, status.status]);
  return status;
}
