/**
 * The booklet's page flip as state (78-the-booklet.md, section 3), apart
 * from drawing it, so it can be tested.
 *
 * - Forward (›, a link, a jump ahead): the page showing turns over around
 *   its left edge, onto the page it's going to, already laid out under it.
 * - Back: the page before comes back over from the left.
 * - A jump flips once, never through every page between.
 * - A press during a flip finishes that flip at once, then starts the next
 *   one from where it ended.
 * - With reduced motion, a short crossfade instead.
 */
import { BALANCE } from '../../config/balance';

export type FlipPhase = 'idle' | 'turning-forward' | 'turning-back';

export interface FlipState {
  phase: FlipPhase;
  /** The page showing, or the one a flip is turning to (an index into BOOK_PAGES). */
  page: number;
  /** While turning: the page it turns from. Idle: the same as `page`. */
  from: number;
  /** Counts the flips, so each one is a new animation. */
  n: number;
}

export const flipAt = (page: number): FlipState => ({ phase: 'idle', page, from: page, n: 0 });

/** The flip done: the page it was going to shows. */
export const settle = (f: FlipState): FlipState =>
  f.phase === 'idle' ? f : { ...f, phase: 'idle', from: f.page };

/**
 * A turn to page `to`. Mid-flip, the flip finishes first and the new one
 * starts from its page; a turn to the page already showing (or already being
 * turned to) does nothing.
 */
export function turnTo(f: FlipState, to: number): FlipState {
  if (to === f.page) return f;
  const from = settle(f).page;
  return {
    phase: to > from ? 'turning-forward' : 'turning-back',
    page: to,
    from,
    n: f.n + 1,
  };
}

/**
 * Where the booklet is: its flip, and the page a link came from for the
 * `‹ BACK TO …` chip (2.3), which any other move clears.
 */
export interface BookNav {
  flip: FlipState;
  /** The page a link was followed from, or null. */
  back: number | null;
}

export type NavEvent =
  /** ‹ › and the keys, the dots, the contents, Home and End: to a page. */
  | { kind: 'go'; to: number }
  /** A link in the words: to its page, remembering this one. */
  | { kind: 'link'; to: number }
  /** The BACK chip: to the page the link came from. */
  | { kind: 'back' }
  /** A flip's animation ended (its `n`). */
  | { kind: 'settle'; n: number };

export const navAt = (page: number): BookNav => ({ flip: flipAt(page), back: null });

/** The next place, on a book of `last + 1` pages. Unchanged when nothing moves. */
export function navStep(nav: BookNav, e: NavEvent, last: number): BookNav {
  if (e.kind === 'settle') {
    return nav.flip.n === e.n && nav.flip.phase !== 'idle'
      ? { ...nav, flip: settle(nav.flip) }
      : nav;
  }
  const to = e.kind === 'back' ? nav.back : Math.max(0, Math.min(last, e.to));
  if (to === null || to === nav.flip.page) return nav;
  return {
    flip: turnTo(nav.flip, to),
    back: e.kind === 'link' ? nav.flip.page : null,
  };
}

/** What a key does in the booklet (2.2), or null for a key it leaves alone. */
export type BookKey = 'next' | 'prev' | 'first' | 'last' | 'close';

export function bookKey(e: { key: string; repeat?: boolean }): BookKey | null {
  switch (e.key) {
    case 'ArrowRight':
    case 'PageDown':
      // Holding a key turns one page, not one per repeat (section 3).
      return e.repeat ? null : 'next';
    case 'ArrowLeft':
    case 'PageUp':
      return e.repeat ? null : 'prev';
    case 'Home':
      return 'first';
    case 'End':
      return 'last';
    case 'Escape':
      return 'close';
    default:
      return null;
  }
}

/** How the turning page moves: a crossfade with reduced motion, else over to its side. */
export const sheetDir = (reduced: boolean, phase: FlipPhase): 'fade' | 'forward' | 'back' =>
  reduced ? 'fade' : phase === 'turning-back' ? 'back' : 'forward';

/** How long a flip takes: the crossfade with reduced motion, else the phone's or the computer's. */
export const flipMs = (phone: boolean, reduced: boolean): number =>
  reduced
    ? BALANCE.booklet.fadeMs
    : phone
      ? BALANCE.booklet.flipMs.phone
      : BALANCE.booklet.flipMs.computer;

/** The flip's easing (section 3). */
export const FLIP_EASE = 'cubic-bezier(.3,.1,.2,1)';

/** Whether the person asked for less motion (as the clock wipe checks it). */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
