/**
 * Cocoa Counter on a phone: its scheme, beside the component (which calls
 * `usePhoneInput(PHONE)`), and MOVE: TAP · STICK.
 *
 * TAP (64-touch-reworks.md, section 6; mock-up `phone-cocoa-tap.png`), the
 * default: no controls in the strips, the hint only.
 *
 * | Touch | Does |
 * | --- | --- |
 * | Tap a brewer (its box, or within [10] units) | Walk to its front |
 * | Tap a counter, anywhere along it (within [10] units above or below) | Walk to its end |
 * | Tap the kitchen floor | Walk there |
 * | Swipe down, at a brewer | Take a mug (E down and up) |
 * | Swipe left, at a counter's end | Slide the tray's first mug down that counter |
 * | Hold a finger (not moving), at a dry brewer | Brew faster while it's held (E held) |
 * | A swipe the wrong way, or with nothing to do | Nothing |
 *
 * Swipes made on the way to a spot are kept (up to [3], in order) and done on
 * arrival; a new tap clears them. Swipes and holds count anywhere, the
 * strips too (`screen`); a tap on a strip picks nothing. Walking still goes
 * around the chef (`walkTo`'s detour).
 *
 * STICK is today's (60-phone-controls.md, section 8): the WALK stick holds
 * the arrows, MUG holds E.
 *
 * Plain functions of the game's state (no DOM): the component keeps the
 * swipes and the holding finger, and runs `holdBrew` before each tick
 * while the finger holds.
 */
import { BALANCE } from '../../../config/balance';
import {
  actAs,
  BREWER_AT,
  BREWER_H,
  BREWER_W,
  counterY,
  eDoes,
  KITCHEN,
  press,
  release,
  type CocoaAct,
  type CocoaCounterState,
} from '../../../minigames/cocoaCounter/logic';
import type { Way } from '../phone/gestures';
import type { PhoneScheme } from '../phone/scheme';
import { inScene } from '../phone/screenTouch';
import { COUNTER_H } from './art';

const T = BALANCE.phone.touch.cocoa;

/** Phone mode (60, section 8; 64, sections 3 and 6; words from 59-60-game-text.md and 64-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'cocoaCounter',
  // STICK: the stick holds the arrows (walking); MUG holds E.
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, when: 'stick' }],
  right: [{ kind: 'button', id: 'mug', label: 'MUG', key: 'e', when: 'stick' }],
  onGame: [
    { gesture: 'tap', does: 'go to a brewer, a counter or the floor', when: 'tap' },
    { gesture: 'swipe', does: 'down takes a mug, left slides it', when: 'tap' },
    { gesture: 'hold', does: 'brew faster', when: 'tap' },
  ],
  screen: ['tap'],
  hint: 'STICK WALKS · MUG POURS AND SLIDES',
  hints: { tap: 'TAP A BREWER OR A COUNTER · SWIPE DOWN FOR A MUG · SWIPE LEFT TO SLIDE IT' },
};

/** What a tap picks: a brewer or a counter (its spot), the kitchen floor (a point), or nothing. */
export type CocoaTarget =
  { what: 'brewer' | 'counter'; spot: number } | { what: 'floor'; x: number; y: number } | null;

/** How far a point is from a box (0 inside it). */
const fromBox = (x: number, y: number, left: number, top: number, w: number, h: number) =>
  Math.hypot(Math.max(left - x, 0, x - (left + w)), Math.max(top - y, 0, y - (top + h)));

/**
 * What a tap at (x, y) picks (scene units). A brewer within [10] of its box
 * (the nearest); left of the rail, the counter within [10] above or below
 * (the nearest, where they overlap at Tiers III–V); else the kitchen floor.
 * Off the scene (a strip) or anywhere else: nothing.
 */
export function tapTarget(
  s: Pick<CocoaCounterState, 'kinds' | 'counters' | 'spots'>,
  x: number,
  y: number,
  reach: number = T.reach,
): CocoaTarget {
  if (!inScene({ x, y })) return null;
  const spotOf = (what: 'brewer' | 'counter', index: number) =>
    s.spots.findIndex((p) => p.what === what && p.index === index);
  let brewer = -1;
  let gap = Infinity;
  for (let kind = 0; kind < Math.min(s.kinds, BREWER_AT.length); kind++) {
    const b = BREWER_AT[kind]!;
    const d = fromBox(x, y, b.x, b.y, BREWER_W, BREWER_H);
    if (d <= reach && d < gap) {
      brewer = kind;
      gap = d;
    }
  }
  if (brewer >= 0) return { what: 'brewer', spot: spotOf('brewer', brewer) };
  if (x < KITCHEN.left) {
    // A counter's top is `counterY`; the counter is drawn from one above it, COUNTER_H tall.
    let counter = -1;
    let mid = Infinity;
    for (let i = 0; i < s.counters; i++) {
      const top = counterY(i, s.counters) - 1;
      const off = Math.max(top - y, 0, y - (top + COUNTER_H));
      const d = Math.abs(y - (top + COUNTER_H / 2));
      if (off <= reach && d < mid) {
        counter = i;
        mid = d;
      }
    }
    return counter >= 0 ? { what: 'counter', spot: spotOf('counter', counter) } : null;
  }
  if (y >= KITCHEN.top && y <= KITCHEN.bottom) return { what: 'floor', x, y };
  return null;
}

const doIt = (s: CocoaCounterState, a: CocoaAct | null): CocoaCounterState => (a ? actAs(s, a) : s);

/** What a tap (TAP) does: a walk to what it picks, or nothing. */
export function tapAct(s: CocoaCounterState, at: { x: number; y: number }): CocoaAct | null {
  const t = tapTarget(s, at.x, at.y);
  return t && { to: t.what === 'floor' ? { x: t.x, y: t.y } : t.spot };
}

/** What a swipe does: down takes a mug, left slides one. */
export const swipeAct = (way: Way): CocoaAct | null =>
  way === 'down' ? 'take' : way === 'left' ? 'slide' : null;

/** A tap (TAP): walk to what it picks (a new tap also clears the swipes kept on the way). */
export const cocoaTap = (s: CocoaCounterState, at: { x: number; y: number }): CocoaCounterState =>
  doIt(s, tapAct(s, at));

/** Swipe down at a brewer takes a mug (E down and up); left at a counter's end slides one. Else nothing. */
export const swipeAt = (s: CocoaCounterState, way: Way): CocoaCounterState =>
  doIt(s, swipeAct(way));

/** Is the hiker on the way to a spot? Then a swipe is kept for their arrival. */
export const onTheWay = (s: Pick<CocoaCounterState, 'goal'>): boolean => s.goal !== null;

/** A swipe made on the way, kept in order: at most [3] (later ones are dropped). */
export function keepSwipe(kept: readonly Way[], way: Way, keep: number = T.keep): readonly Way[] {
  return kept.length < keep ? [...kept, way] : kept;
}

/** On arrival (no longer on the way), the swipes kept are done in order. */
export function doKept(s: CocoaCounterState, kept: readonly Way[]): CocoaCounterState {
  return onTheWay(s) ? s : kept.reduce(swipeAt, s);
}

/**
 * A finger held still (TAP), each frame while it's down: at a dry brewer it
 * holds E, brewing faster; once the brewer isn't dry (or the hiker isn't at
 * one), E comes up. Lifted, E comes up (`release`).
 */
export function holdBrew(s: CocoaCounterState): CocoaCounterState {
  if (eDoes(s) === 'brew') return s.holding ? s : press(s);
  return s.holding ? release(s) : s;
}
