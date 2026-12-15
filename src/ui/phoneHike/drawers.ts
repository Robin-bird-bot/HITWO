/**
 * The hike's drawers on the phone layout (70-phone-hike.md, sections 5–7 and
 * 11): which one is open, as a plain state and its events, so the rules can
 * be tested without a screen.
 *
 * - One at a time: opening one closes the others.
 * - ✕, a swipe, a tap on the map or a window opening over the trail closes it.
 * - The strip (section 4): a tap selects; a tap on the selected hiker, or a
 *   long-press on anyone, opens their details; while the details are open, a
 *   tap on another tile shows them there (and selects them).
 * - The grid look (section 5): selecting a hiker opens the bag drawer, with
 *   the actions at its top.
 */
import { BALANCE } from '../../config/balance';
import type { HikerId } from '../../engine';

export type DrawerId = 'bag' | 'details' | 'log' | 'menu';

export interface DrawerState {
  open: DrawerId | null;
  /** Whose details the details drawer shows. */
  detailsOf: HikerId | null;
}

export const NO_DRAWER: DrawerState = { open: null, detailsOf: null };

export type DrawerEvent =
  /** A button that opens a drawer (the turn card, the book, ☰): open it, or close it if it's open. */
  | { kind: 'toggle'; drawer: Exclude<DrawerId, 'details'> }
  /** ✕ or a swipe. */
  | { kind: 'close' }
  /** A tap on the map, or a window opening over the trail. */
  | { kind: 'away' }
  /** A tap on a strip tile, with who was selected before it. */
  | { kind: 'stripTap'; hikerId: HikerId; selectedId: HikerId | null }
  /** A long-press on a strip tile. */
  | { kind: 'stripHold'; hikerId: HikerId }
  /** The selected hiker changed (anywhere): with the grid look, their bag opens. */
  | { kind: 'selected'; hikerId: HikerId | null; grid: boolean };

export function drawerStep(s: DrawerState, e: DrawerEvent): DrawerState {
  switch (e.kind) {
    case 'toggle':
      return s.open === e.drawer ? NO_DRAWER : { open: e.drawer, detailsOf: null };
    case 'close':
    case 'away':
      return s.open ? NO_DRAWER : s;
    case 'stripHold':
      return { open: 'details', detailsOf: e.hikerId };
    case 'stripTap':
      if (s.open === 'details') {
        // Their own tile again closes it; another's shows them.
        return s.detailsOf === e.hikerId ? NO_DRAWER : { open: 'details', detailsOf: e.hikerId };
      }
      // The selected hiker again: their details.
      return e.hikerId === e.selectedId ? { open: 'details', detailsOf: e.hikerId } : s;
    case 'selected':
      // The details drawer follows the strip itself; the grid look opens the bag otherwise.
      if (!e.grid || !e.hikerId || s.open === 'details') return s;
      return { open: 'bag', detailsOf: null };
  }
}

/**
 * A swipe that closes a drawer (sections 5 and 6): it moved [60] px or more
 * toward the drawer's own side (right for one from the right), and more
 * across than up or down.
 */
export function swipeCloses(
  side: 'left' | 'right',
  dx: number,
  dy: number,
  px: number = BALANCE.phone.hike.drawer.swipePx,
): boolean {
  const toward = side === 'right' ? dx : -dx;
  return toward >= px && Math.abs(dx) > Math.abs(dy);
}

/**
 * The tutorial's targets inside the bag drawer (section 12; the lessons' ids
 * in src/content/tutorial): the trait buttons, the bag, the resources and
 * what's equipped. With the grid look its actions are there too, so
 * Abilities and an action's check (`confirm`) are; with the wheel they're
 * on the wheel's card by the token. No lesson points inside the details
 * drawer.
 */
const BAG_TARGETS: readonly string[] = ['trait-buttons', 'bag', 'resources', 'equipped'];
const BAG_GRID_TARGETS: readonly string[] = ['abilities', 'confirm'];

/** Is this tutorial target inside the bag drawer (with the grid look or not)? */
export const inBagDrawer = (id: string, grid: boolean): boolean =>
  BAG_TARGETS.includes(id) || (grid && BAG_GRID_TARGETS.includes(id));

/**
 * The drawer a tutorial step opens for itself (section 12): the bag drawer
 * when one of its targets is in it, or none. It closes again after the step.
 */
export function tutorialDrawer(targets: readonly string[], grid: boolean): 'bag' | null {
  return targets.some((id) => inBagDrawer(id, grid)) ? 'bag' : null;
}
