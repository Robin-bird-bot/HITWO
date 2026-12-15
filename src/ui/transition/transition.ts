/**
 * The spotlight (35-ui-overhaul.md, section 10): every full-screen change
 * closes the screen to a circle around the click (or the thing that
 * matters), holds, closes to black, makes the change, then opens from the
 * middle of the next screen (or the thing that matters there). Checking in
 * at a station (36-phase-12b.md, section 6), the station's sign drops in on
 * black and a clock wipe reveals the station. Reduced motion: a short fade
 * instead.
 *
 * One overlay (`Spotlight.tsx`) draws it; this runs it. Points are window
 * pixels (in the app's frame when it plays sideways anyway: `fromScreen`);
 * `stageToClient` turns a stage point (a tile's middle) into one.
 */
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { lighter } from '../app/device';
import { boxOf, fromScreen, viewSize, type Box } from '../app/fromScreen';
import { coverBackground } from '../select/background/cover';
import { STAGE_WIDTH } from '../stage/fitStage';

const S = BALANCE.ui.overhaul.spotlight;

export interface Point {
  x: number;
  y: number;
}

export interface SpotlightRequest {
  /** Where it closes (window px): the last click when left out, else the middle. */
  from?: Point | null;
  /** The change, made while the screen is black. It may wait (the next screen loading). */
  change(): void | Promise<void>;
  /** Where it opens on the next screen, asked after the change: the middle when left out. */
  to?: () => Point | null;
  /**
   * Checking in (36-phase-12b.md, section 6): on black, the station's sign
   * drops in and swings to a stop, holds, then a clock wipe reveals the station.
   */
  sign?: StationSign;
}

/** The station's sign: its name big, RANGER STATION · CHECKPOINT I small. */
export interface StationSign {
  name: string;
  checkpoint: number;
}

/** The board's room for the name, and the name's size (the prototype's). */
export const SIGN_NAME_BOX = 620;
const NAME_PX = 36;
/** Alfa Slab One's capitals are about 0.68 em wide. */
const CAP_EM = 0.68;
/** Squeezed to fit, at most this much (the prototype squeezes Finn's name to about 86%). */
const MOST_SQUEEZE = 0.84;

/** A long name gets smaller, then squeezed into the board, never much past the prototype's Finn. */
export function signNameFit(name: string): { size: number; squeeze: boolean } {
  const wide = name.length * CAP_EM * NAME_PX;
  const size = Math.min(NAME_PX, (NAME_PX * SIGN_NAME_BOX) / MOST_SQUEEZE / wide);
  return { size, squeeze: (wide * size) / NAME_PX > SIGN_NAME_BOX };
}

export type SpotStep =
  | { kind: 'iris'; r0: number; r1: number; ms: number; ease: 'in' | 'out'; sound?: string }
  | { kind: 'fade'; to: 0 | 1; ms: number; sound?: string; then?: string }
  | { kind: 'wait'; ms: number }
  | { kind: 'change' }
  | { kind: 'sign'; ms: number; landMs: number; sound: string }
  | { kind: 'wipe'; ms: number; sound: string; then: string };

/** The steps of one spotlight, `cover` being a radius that shows the whole screen. */
export function spotlightSteps({
  cover,
  reduced = false,
  sign = false,
  lighter = false,
}: {
  cover: number;
  reduced?: boolean;
  sign?: boolean;
  /**
   * Lighter effects (66-hiker-select-light.md, section 6): a plain fade of the
   * black, with the iris's sounds, in place of the iris, which redraws a
   * full-screen mask every frame. The station's sign stays as it is.
   */
  lighter?: boolean;
}): SpotStep[] {
  if (lighter && !reduced && !sign) {
    return [
      { kind: 'fade', to: 1, ms: S.fadeMs, sound: 'trans.irisIn' },
      { kind: 'change' },
      { kind: 'wait', ms: S.gapMs },
      { kind: 'fade', to: 0, ms: S.fadeMs, sound: 'trans.irisOut' },
    ];
  }
  if (reduced) {
    // Checking in: a slower fade (section 6).
    if (!sign) {
      return [
        { kind: 'fade', to: 1, ms: S.fadeMs },
        { kind: 'change' },
        { kind: 'fade', to: 0, ms: S.fadeMs },
      ];
    }
    const ms = S.signFadeMs;
    return [
      { kind: 'fade', to: 1, ms },
      { kind: 'change' },
      { kind: 'fade', to: 0, ms, then: 'station.enter' },
    ];
  }
  const close: SpotStep[] = [
    { kind: 'iris', r0: cover, r1: S.minR, ms: S.closeMs, ease: 'in', sound: 'trans.irisIn' },
    { kind: 'wait', ms: S.holdMs },
    { kind: 'iris', r0: S.minR, r1: 0, ms: S.blackMs, ease: 'in' },
    { kind: 'change' },
  ];
  if (sign) {
    return [
      ...close,
      { kind: 'sign', ms: S.signDropMs + S.signHoldMs, landMs: S.signLandMs, sound: 'trans.sign' },
      { kind: 'wipe', ms: S.wipeMs, sound: 'trans.wipe', then: 'station.enter' },
    ];
  }
  return [
    ...close,
    { kind: 'wait', ms: S.gapMs },
    { kind: 'iris', r0: 0, r1: cover, ms: S.openMs, ease: 'out', sound: 'trans.irisOut' },
  ];
}

/** How long a spotlight takes, change aside (ms). */
export const spotlightMs = (steps: readonly SpotStep[]): number =>
  steps.reduce((n, s) => n + (s.kind === 'change' ? 0 : s.ms), 0);

/** A radius from this point that reaches every corner of a w × h screen. */
export function coverRadius(p: Point, w: number, h: number): number {
  const dx = Math.max(p.x, w - p.x);
  const dy = Math.max(p.y, h - p.y);
  return Math.ceil(Math.hypot(dx, dy)) + 2;
}

export const ease = {
  in: (t: number) => t * t * t,
  out: (t: number) => 1 - Math.pow(1 - t, 3),
};

/** What the overlay draws. */
export interface SpotlightView {
  active: boolean;
  /** The circle's middle and radius (window px), or a fade's darkness (0–1). */
  x: number;
  y: number;
  r: number;
  fade: number | null;
  /** Checking in: the sign on black, and how far round the clock wipe is (0–1). */
  sign: (StationSign & { wipe: number; rect: Box | null }) | null;
}

const IDLE: SpotlightView = { active: false, x: 0, y: 0, r: 0, fade: null, sign: null };

/** Is the window all black (closed to nothing, or faded all the way)? */
export const spotlightBlack = (v: SpotlightView): boolean =>
  v.active && (v.fade !== null ? v.fade >= 1 : v.r <= 0);

let view = IDLE;
/** While it's black, the swirl and the rays behind hold still (63-phone-patch.md, section 2). */
let uncover: (() => void) | null = null;
const listeners = new Set<() => void>();
const set = (next: Partial<SpotlightView>) => {
  view = { ...view, ...next };
  const black = spotlightBlack(view);
  if (black && !uncover) uncover = coverBackground();
  else if (!black && uncover) {
    uncover();
    uncover = null;
  }
  listeners.forEach((l) => l());
};

export const spotlightView = {
  get: () => view,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

/**
 * The stage's box on the window (in the app's frame, if the game plays sideways anyway), and
 * its width in stage px: 1600, or the phone stage's (70-phone-hike.md, section 2).
 */
function stageRect(): { rect: Box; width: number } | null {
  const el = document.querySelector<HTMLElement>('[data-stage]');
  const rect = boxOf(el);
  return el && rect ? { rect, width: el.offsetWidth || STAGE_WIDTH } : null;
}

/** A stage point (1600 × 1000, or the phone stage's) on the window. */
export function stageToClient(p: Point): Point {
  const stage = stageRect();
  if (!stage) return p;
  const { rect, width } = stage;
  const scale = rect.width / width;
  return { x: rect.left + p.x * scale, y: rect.top + p.y * scale };
}

const middle = (): Point => {
  const v = viewSize();
  return { x: v.width / 2, y: v.height / 2 };
};

// The last click, so a change can close around it.
let lastClick: { p: Point; at: number } | null = null;
const CLICK_FRESH_MS = 1500;

/** Starts noting clicks (once). */
export function noteClicks(): () => void {
  const onDown = (e: PointerEvent) => {
    lastClick = { p: fromScreen(e.clientX, e.clientY), at: performance.now() };
  };
  window.addEventListener('pointerdown', onDown, true);
  return () => window.removeEventListener('pointerdown', onDown, true);
}

const recentClick = (): Point | null =>
  lastClick && performance.now() - lastClick.at < CLICK_FRESH_MS ? lastClick.p : null;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Animates a value; finishes on time even where frames don't come (a hidden tab). */
function tween(ms: number, onFrame: (t: number) => void): Promise<void> {
  return new Promise((done) => {
    const start = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onFrame(1);
      done();
    };
    const frame = (now: number) => {
      if (finished) return;
      const t = Math.min(1, (now - start) / ms);
      if (t >= 1) finish();
      else {
        onFrame(t);
        requestAnimationFrame(frame);
      }
    };
    requestAnimationFrame(frame);
    setTimeout(finish, ms + 40);
  });
}

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

async function run(req: SpotlightRequest): Promise<void> {
  const from = req.from ?? recentClick() ?? middle();
  const v = viewSize();
  const cover = (p: Point) => coverRadius(p, v.width, v.height);
  const reduced = reducedMotion();
  const steps = spotlightSteps({
    cover: cover(from),
    reduced,
    sign: !!req.sign,
    lighter: lighter(),
  });
  const fading = steps[0]?.kind === 'fade';
  set({ active: true, x: from.x, y: from.y, r: cover(from), fade: fading ? 0 : null });
  try {
    for (const step of steps) {
      if (step.kind === 'wait') await wait(step.ms);
      else if (step.kind === 'iris') {
        if (step.sound) sfx(step.sound);
        // Opening: from the middle of the next screen, or the thing that matters there.
        const r1 = step.ease === 'out' ? cover(view) : step.r1;
        await tween(step.ms, (t) => set({ r: step.r0 + (r1 - step.r0) * ease[step.ease](t) }));
      } else if (step.kind === 'fade') {
        if (step.sound) sfx(step.sound);
        const from0 = view.fade ?? 0;
        await tween(step.ms, (t) => set({ fade: from0 + (step.to - from0) * t }));
        if (step.then) sfx(step.then);
      } else if (step.kind === 'change') {
        await req.change();
        // Let the next screen draw before asking where its thing is.
        await wait(30);
        const to = req.to?.() ?? middle();
        set({ x: to.x, y: to.y });
      } else if (step.kind === 'sign' && req.sign) {
        // On black, the sign drops in and swings to a stop, then holds.
        set({ sign: { ...req.sign, wipe: 0, rect: stageRect()?.rect ?? null } });
        window.setTimeout(() => sfx(step.sound), step.landMs);
        await wait(step.ms);
      } else if (step.kind === 'wipe') {
        // The station is there underneath: a hand sweeps round from 12 o'clock.
        sfx(step.sound);
        set({ r: cover(view) });
        await tween(step.ms, (t) => set({ sign: view.sign && { ...view.sign, wipe: t } }));
        sfx(step.then);
      }
    }
  } finally {
    set(IDLE);
  }
}

let queue: Promise<void> = Promise.resolve();
let running = 0;

/** Runs a spotlight (one after another when asked again while one runs). */
export function spotlight(req: SpotlightRequest): Promise<void> {
  running += 1;
  queue = queue
    .then(() => run(req))
    .finally(() => {
      running -= 1;
    });
  return queue;
}

/** Is a spotlight running (or waiting)? */
export const spotlightBusy = () => running > 0;
