/**
 * The drop spots' boxes, read once per drag (69-hiker-select-tap-and-drag.md,
 * section 3). Finding the spot under the finger used to ask the page on every
 * move (`elementsFromPoint`, and in Phone mode every spot's
 * `getBoundingClientRect`); a screen whose spots hold still (Hiker Select)
 * reads their boxes as the drag starts, and again only after a scroll or a
 * resize (`dirty`).
 *
 * The rules are the DragLayer's own:
 * - **Under the point:** the innermost spot whose box holds it and whose
 *   target would take the drop (later in the page is nearer the top, so an
 *   inner spot wins over the one around it). A spot marked "exact" counts
 *   only when nothing else covers it there.
 * - **Near it (Phone mode):** with none under the finger, the nearest within
 *   `BALANCE.phone.trail.dropSlopPx`, not covered at its nearest point.
 */
import type { Box } from '../app/fromScreen';
import { nearestDrop, nearestIn } from '../touch/touch';
import type { DragPayload, DropSpot, DropTarget } from './drag';

/** A drop spot's element: what the cache reads from it. */
export interface SpotEl {
  readonly dataset: { dropId?: string; dropArg?: string; dropExact?: string };
  contains(other: unknown): boolean;
}

/** The page, as the cache sees it (the DragLayer's is the document). */
export interface SpotPage<E extends SpotEl> {
  /** Every element marked `data-drop-id`, in the page's order. */
  spots(): Iterable<E>;
  /** An element's box, in the app's frame (`boxOf`). */
  box(el: E): Box | null;
  /** The topmost element at a point in the app's frame (`elementFromPoint`). */
  top(x: number, y: number): unknown;
}

export interface SpotCache {
  /** The spot under the point that would take the drop, or (Phone mode) the nearest. */
  at(
    x: number,
    y: number,
    payload: DragPayload,
    targets: ReadonlyMap<string, DropTarget>,
    phone?: boolean,
  ): DropSpot | null;
  /** The boxes moved (a scroll or a resize): read them again at the next look. */
  dirty(): void;
}

interface Cached<E> {
  el: E;
  id: string;
  arg: string | undefined;
  exact: boolean;
  box: Box;
}

const holds = (b: Box, x: number, y: number) =>
  x >= b.left && x < b.right && y >= b.top && y < b.bottom;

const dropSpot = <E>(s: Cached<E>): DropSpot => ({ id: s.id, ...(s.arg ? { arg: s.arg } : {}) });

export function spotCache<E extends SpotEl>(page: SpotPage<E>): SpotCache {
  let list: Cached<E>[] | null = null;
  const all = (): Cached<E>[] => {
    if (list) return list;
    list = [];
    for (const el of page.spots()) {
      const id = el.dataset.dropId;
      const box = id ? page.box(el) : null;
      if (!id || !box) continue;
      list.push({
        el,
        id,
        arg: el.dataset.dropArg,
        exact: el.dataset.dropExact !== undefined,
        box,
      });
    }
    return list;
  };
  const takes = (s: Cached<E>, payload: DragPayload, targets: ReadonlyMap<string, DropTarget>) =>
    !!targets.get(s.id)?.accepts(payload, s.arg);

  const under = (
    x: number,
    y: number,
    payload: DragPayload,
    targets: ReadonlyMap<string, DropTarget>,
  ): DropSpot | null => {
    const spots = all();
    let top: unknown;
    let looked = false;
    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i]!;
      if (!holds(s.box, x, y)) continue;
      if (s.exact) {
        if (!looked) {
          top = page.top(x, y);
          looked = true;
        }
        if (top && !s.el.contains(top)) continue;
      }
      if (takes(s, payload, targets)) return dropSpot(s);
    }
    return null;
  };

  const near = (
    x: number,
    y: number,
    payload: DragPayload,
    targets: ReadonlyMap<string, DropTarget>,
  ): DropSpot | null => {
    const spots = all().filter((s) => !s.exact && takes(s, payload, targets));
    const i = nearestDrop(
      { x, y },
      spots.map((s) => s.box),
    );
    const s = i === null ? undefined : spots[i];
    if (!s) return null;
    const at = nearestIn({ x, y }, s.box);
    const top = page.top(at.x, at.y);
    return top && !s.el.contains(top) ? null : dropSpot(s);
  };

  return {
    at: (x, y, payload, targets, phone = false) =>
      under(x, y, payload, targets) ?? (phone ? near(x, y, payload, targets) : null),
    dirty: () => {
      list = null;
    },
  };
}
