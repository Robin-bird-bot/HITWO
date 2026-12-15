/**
 * Text that shrinks to fit (hiker cards): a name or title to its band's width,
 * a back row's text to its row's height.
 *
 * Every element waiting to fit is handled in one pass after React's commit,
 * with all the reads and writes grouped, so a screen of 40 cards lays out a
 * few times instead of hundreds. Again once the fonts finish loading.
 *
 * A job runs only when its text or its box's size changes (69-hiker-select-
 * tap-and-drag.md, section 3): the text by its key, the size by one shared
 * `ResizeObserver` (the parent's width in `width` mode, its own box in
 * `height` mode). A re-render with the same text measures nothing, and a card
 * moved or scaled by `transform` (the dragged ghost) never measures again.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';

export interface FitJob {
  el: HTMLElement;
  /** `width`: fit the parent's width (minus `pad`); `height`: fit its own box. */
  mode: 'width' | 'height';
  /** The size to start from; its CSS size when not given. */
  base?: number;
  /** Never smaller than this (px). */
  min: number;
  /** Width mode: room kept free across the parent. */
  pad?: number;
  /** The text it was last fitted for. */
  key?: string;
  /** The size of the box it fits (`w×h`), as last seen. */
  size?: string;
}

const waiting = new Set<FitJob>();
const mounted = new Set<FitJob>();
let scheduled = false;

function schedule(job: FitJob) {
  waiting.add(job);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(run);
}

/** How much too big it is: 1 or less fits. */
function over(job: FitJob): number {
  const { el } = job;
  if (job.mode === 'width') {
    const room = (el.parentElement?.clientWidth ?? 0) - (job.pad ?? 0);
    return room > 0 ? el.scrollWidth / room : 1;
  }
  return el.clientHeight > 0 ? el.scrollHeight / (el.clientHeight + 0.5) : 1;
}

function run() {
  scheduled = false;
  const jobs = [...waiting].filter((j) => j.el.isConnected);
  waiting.clear();
  // Back to full size, all at once; then one read.
  for (const j of jobs) j.el.style.fontSize = j.base ? `${j.base}px` : '';
  const sized = jobs.map((j) => ({
    j,
    size: j.base ?? parseFloat(getComputedStyle(j.el).fontSize),
    over: over(j),
  }));
  const tooBig = sized.filter((s) => s.over > 1);
  // A width shrinks in step with the font; a block of lines about with its square.
  for (const s of tooBig) {
    const k = s.j.mode === 'width' ? 1 / s.over : 0.98 / Math.sqrt(s.over);
    s.size = Math.max(s.j.min, s.size * k);
    s.j.el.style.fontSize = `${s.size}px`;
  }
  // The few blocks still too tall step down until they fit.
  let left = tooBig.filter((s) => s.j.mode === 'height' && s.size > s.j.min && over(s.j) > 1);
  while (left.length) {
    for (const s of left) {
      s.size = Math.max(s.j.min, s.size - 0.25);
      s.j.el.style.fontSize = `${s.size}px`;
    }
    left = left.filter((s) => s.size > s.j.min && over(s.j) > 1);
  }
}

let fontsHooked = false;
function refitWhenFontsLoad() {
  if (fontsHooked || typeof document === 'undefined' || !document.fonts) return;
  fontsHooked = true;
  void document.fonts.ready.then(() => {
    for (const job of mounted) schedule(job);
  });
}

/** The box a job fits: the parent's (width mode) or its own (height mode). */
const boxOfJob = (job: FitJob): Element | null =>
  job.mode === 'width' ? job.el.parentElement : job.el;

/** Each watched box and the jobs that fit inside it. */
const byBox = new Map<Element, Set<FitJob>>();
let observer: ResizeObserver | null | undefined;
function sizeObserver(): ResizeObserver | null {
  if (observer === undefined) {
    observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver((entries) => {
            for (const e of entries) {
              for (const job of byBox.get(e.target) ?? []) {
                resized(job, e.contentRect);
              }
            }
          });
  }
  return observer;
}

/**
 * The job's box is this size now: it fits again only if the size changed.
 * The first size seen is the one it was fitted at, when it mounted.
 */
export function resized(job: FitJob, box: { width: number; height: number }): void {
  const size = `${Math.round(box.width)}×${Math.round(box.height)}`;
  if (job.size === undefined) {
    job.size = size;
    return;
  }
  if (job.size === size) return;
  job.size = size;
  schedule(job);
}

/** The job's text is this now: it fits again only if the text changed. */
export function retext(job: FitJob, key: string): void {
  if (job.key === key) return;
  job.key = key;
  schedule(job);
}

/** Starts fitting a job: once now, then on a new text (`retext`) or size (`resized`). */
export function watchFit(job: FitJob): () => void {
  mounted.add(job);
  schedule(job);
  refitWhenFontsLoad();
  const box = boxOfJob(job);
  const ro = sizeObserver();
  if (box && ro) {
    const jobs = byBox.get(box) ?? new Set<FitJob>();
    if (!jobs.size) ro.observe(box);
    jobs.add(job);
    byBox.set(box, jobs);
  }
  return () => {
    mounted.delete(job);
    waiting.delete(job);
    const jobs = box ? byBox.get(box) : undefined;
    if (!box || !jobs) return;
    jobs.delete(job);
    if (jobs.size) return;
    byBox.delete(box);
    ro?.unobserve(box);
  };
}

/** Fits the element in `ref` when `key` (its text) or its box's size changes. */
export function useFit(
  ref: RefObject<HTMLElement | null>,
  key: string,
  { mode, base, min, pad }: Omit<FitJob, 'el' | 'key' | 'size'>,
) {
  const live = useRef<FitJob | null>(null);
  // One job per element and shape: it measures as it mounts.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const job: FitJob = { el, mode, min, ...(base ? { base } : {}), ...(pad ? { pad } : {}) };
    live.current = job;
    const stop = watchFit(job);
    return () => {
      stop();
      if (live.current === job) live.current = null;
    };
  }, [ref, mode, base, min, pad]);
  // A new text fits again; the same text doesn't.
  useLayoutEffect(() => {
    if (live.current) retext(live.current, key);
  }, [key]);
}
