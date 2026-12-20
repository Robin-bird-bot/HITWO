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
 *
 * Width mode reads no layout (71-phone-select-and-audit.md, section 4.4): the
 * room comes from the shared ResizeObserver's numbers, and the text is
 * measured with a canvas's `measureText` in the element's font, letter-spacing
 * and text-transform (read once per job), each result kept by font, text and
 * room. Height mode measures the box as before. While a card is dragged, fits
 * wait until the drop (`holdFit`). Without a ResizeObserver or a canvas (a
 * test's page), width mode measures the box too.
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
  /** Width mode: the parent's width as the ResizeObserver last gave it (padding in), px. */
  room?: number;
  /** Width mode: how its text is drawn, read once. */
  look?: TextLook;
}

/** What `measureText` needs to know about a job's text, read once from its computed style. */
interface TextLook {
  /** The CSS font at a size: `italic 700 24px "Edit Undo"`. */
  font(size: number): string;
  /** Its size with no fitting (px). */
  base: number;
  /** Letter-spacing at that size (px), added after each letter. */
  spacing: number;
  transform: string;
  /** Its own padding across (px). */
  padX: number;
}

const waiting = new Set<FitJob>();
const mounted = new Set<FitJob>();
let scheduled = false;
let held = false;

function schedule(job: FitJob) {
  waiting.add(job);
  if (scheduled || held) return;
  scheduled = true;
  queueMicrotask(run);
}

/**
 * A card is being dragged (true) or was dropped (false): fits wait while one
 * is on, and run once at the drop (71, section 4.6).
 */
export function holdFit(on: boolean): void {
  if (held === on) return;
  held = on;
  if (!on && waiting.size && !scheduled) {
    scheduled = true;
    queueMicrotask(run);
  }
}

// ── Width by measureText (71, section 4.4) ──────────────────────────────────

let pen: CanvasRenderingContext2D | null | undefined;
/** A canvas to measure with; null without one. */
function measurer(): CanvasRenderingContext2D | null {
  if (pen !== undefined) return pen;
  pen = null;
  if (typeof document === 'undefined' || typeof ResizeObserver === 'undefined') return pen;
  try {
    pen = document.createElement('canvas').getContext('2d');
  } catch {
    pen = null;
  }
  return pen;
}

/** Each fitted size, by font, text and room: the same name in the same band is never measured twice. */
const fitted = new Map<string, number>();

const px = (v: string): number => parseFloat(v) || 0;

/** Reads how the job's text is drawn, at its unfitted size (a style read, no layout). */
function lookOf(job: FitJob): TextLook {
  job.el.style.fontSize = job.base ? `${job.base}px` : '';
  const cs = getComputedStyle(job.el);
  const base = job.base ?? px(cs.fontSize);
  const family = cs.fontFamily;
  const head = `${cs.fontStyle} ${cs.fontWeight}`;
  return {
    font: (size) => `${head} ${size}px ${family}`,
    base,
    spacing: cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing),
    transform: cs.textTransform,
    padX: px(cs.paddingLeft) + px(cs.paddingRight),
  };
}

const shown = (text: string, transform: string): string =>
  transform === 'uppercase'
    ? text.toUpperCase()
    : transform === 'lowercase'
      ? text.toLowerCase()
      : text;

/**
 * Fits a width job by measuring its text: its size at its base over the room
 * it has. False when it can't (no canvas, or no room from the observer yet).
 */
function fitByMeasure(job: FitJob): boolean {
  const g = measurer();
  if (!g || job.room === undefined) return false;
  const look = (job.look ??= lookOf(job));
  const text = shown(job.el.textContent ?? '', look.transform);
  const room = job.room - (job.pad ?? 0);
  const at = `${look.font(look.base)}|${look.spacing}|${look.padX}|${job.min}|${room}|${text}`;
  let size = fitted.get(at);
  if (size === undefined) {
    g.font = look.font(look.base);
    const wide = g.measureText(text).width + look.spacing * [...text].length + look.padX;
    const over = room > 0 ? wide / room : 1;
    size = over > 1 ? Math.max(job.min, look.base / over) : look.base;
    fitted.set(at, size);
  }
  job.el.style.fontSize = size === look.base && !job.base ? '' : `${size}px`;
  return true;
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
  if (held) return;
  const all = [...waiting].filter((j) => j.el.isConnected);
  waiting.clear();
  // Width jobs by measuring their text; one still waiting for its room is fitted when the observer gives it.
  const jobs = all.filter(
    (j) =>
      j.mode !== 'width' ||
      (!fitByMeasure(j) && !(j.room === undefined && measurer() && sizeObserver())),
  );
  if (!jobs.length) return;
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
    // Measured before the fonts came: measure again in them.
    fitted.clear();
    for (const job of mounted) {
      delete job.look;
      schedule(job);
    }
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
              const pad = padOf.get(e.target) ?? 0;
              roomOf.set(e.target, e.contentRect.width + pad);
              for (const job of byBox.get(e.target) ?? []) {
                resized(job, e.contentRect, pad);
              }
            }
          });
  }
  return observer;
}

/** Each watched parent's padding across (px), read once: the room is its width with padding in. */
const padOf = new WeakMap<Element, number>();
/** Each watched parent's last room (px), for a job that joins a box already watched. */
const roomOf = new WeakMap<Element, number>();

/**
 * The job's box is this size now: it fits again only if the size changed.
 * The first size seen is the one it was fitted at, when it mounted; a width
 * job measuring its text waits for that first size, and fits then.
 */
export function resized(job: FitJob, box: { width: number; height: number }, pad = 0): void {
  const size = `${Math.round(box.width)}×${Math.round(box.height)}`;
  if (job.mode === 'width') {
    const first = job.room === undefined;
    job.room = box.width + pad;
    if (first && measurer()) {
      job.size = size;
      schedule(job);
      return;
    }
  }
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
    if (job.mode === 'width' && !padOf.has(box) && measurer()) {
      const cs = getComputedStyle(box);
      padOf.set(box, px(cs.paddingLeft) + px(cs.paddingRight));
    }
    if (!jobs.size) ro.observe(box);
    else if (job.mode === 'width' && roomOf.has(box)) job.room = roomOf.get(box);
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
