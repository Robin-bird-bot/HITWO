/**
 * One drag system for the whole game (Nov 14 update, section 6), on pointer
 * events so it works with a mouse and a finger.
 *
 * - A source spreads `useDrag(payload, ghost)`. A press becomes a drag only
 *   after the pointer moves a few pixels, so taps and clicks still work.
 * - A target calls `useDrop(id, { accepts, onDrop })` and spreads
 *   `drop.props(arg)` on each spot (one id can cover many spots, each with
 *   its own `arg`: every tile is `tile`, with its id).
 * - While dragging, each spot is marked `data-drop`: `ok` (it would take the
 *   thing: it glows), `hover` (the pointer's over it) or `no` (it dims).
 * - Dropping anywhere else, or Esc, cancels. The DragLayer draws the ghost.
 * - In Phone mode (60-phone-controls.md, sections 9 and 11) a drag starts a
 *   little later, spots reach a little further than they're drawn, and a
 *   stack's handle takes the whole stack in place of Shift.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import type { HikerId, ResourceId } from '../../engine';
import type { ClassId } from '../../engine/types';
import { deviceLine } from '../app/device';
import { dragStartPx } from '../touch/touch';

/**
 * What's being dragged: a hiker, a bag item or resource from a pack, a shop
 * card, or a hiker card on the selection screen (from the list, or a spot).
 */
export type DragPayload =
  | { kind: 'hiker'; hikerId: HikerId }
  /** `copy`: which list group it came from (Mom shows twice when sorted by family). */
  | {
      kind: 'pick';
      hikerId: string;
      spot: number | null;
      copy?: string;
      /** BY STARTING TRAIT: the tree this card starts with (Phase 10.7). */
      start?: string;
    }
  /** A level-up option card; `placed`: picked up again from the slot it was put in. */
  | { kind: 'levelOption'; option: number; placed?: true }
  | { kind: 'item'; hikerId: HikerId; itemUid: string }
  /**
   * A resource from a pack. `stack`: how many the pack holds; `all`: Shift was
   * held as the drag started (53-dec-7, section 4), or in Phone mode it
   * started on the stack handle (60, section 11), so the whole stack goes.
   */
  | { kind: 'resource'; hikerId: HikerId; resource: ResourceId; stack?: number; all?: true }
  | { kind: 'offer'; offerId: string }
  /**
   * The Team Builder's class card (49-tutorial-gallery-and-rewards.md,
   * section 4.2): from the classes strip, or `from` a lineup's spot ("yours:2",
   * "premade:1:3", "custom:0:2").
   */
  | { kind: 'class'; cls: ClassId; from?: string };

/**
 * Holding Shift as a resource drag starts takes the whole stack (53-dec-7,
 * section 4), as does the stack handle in Phone mode (`takesStack`). A
 * stack of 1 is just 1.
 */
export function withShift(payload: DragPayload, shift: boolean): DragPayload {
  if (payload.kind !== 'resource' || !shift || (payload.stack ?? 1) < 2) return payload;
  return { ...payload, all: true };
}

/** The ghost's ×N while a whole stack is dragged, or null. */
export const stackBadge = (payload: DragPayload): string | null =>
  payload.kind === 'resource' && payload.all ? `×${payload.stack ?? 1}` : null;

/** The tooltip on a resource stack in a pack. */
export const DRAG_HINT = 'Drag to move 1. Hold Shift to move them all.';

/** The tooltip on a resource stack: in Phone mode, the stack handle in place of Shift (60, section 11). */
export const dragHint = (phone: boolean): string =>
  deviceLine(DRAG_HINT, phone, 'Drag to move 1. Drag the corner tab to move them all.');

/** How far (screen pixels) the pointer moves before a press becomes a drag. */
export const DRAG_START = 6;

/**
 * A press becomes a drag only once it has moved this far, so a plain click
 * (on a path tab, a mini stamp or the morale pill) still clicks. A little
 * further in Phone mode (`BALANCE.phone.trail.dragStartPx`).
 */
export const startsDrag = (dx: number, dy: number, phone = false): boolean =>
  Math.hypot(dx, dy) >= dragStartPx(phone, DRAG_START);

/** A spot under the pointer: a target's id, and which of its spots. */
export interface DropSpot {
  id: string;
  arg?: string;
}

export interface DropTarget {
  accepts(payload: DragPayload, arg?: string): boolean;
  /** `at`: where it was dropped, in stage pixels (for a pop-up there). */
  onDrop(payload: DragPayload, arg: string | undefined, at: { x: number; y: number }): void;
}

export interface DragState {
  payload: DragPayload;
  /** The spot under the pointer that would take it, if any. */
  hover: DropSpot | null;
}

/** Where the pointer is during a drag, in screen pixels. Changes on every move. */
export class PointerStore {
  private point: { x: number; y: number } | null = null;
  private listeners = new Set<() => void>();
  get = () => this.point;
  set(point: { x: number; y: number } | null) {
    this.point = point;
    for (const l of this.listeners) l();
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export interface DragApi {
  state: DragState | null;
  /** The payload of the drag in progress, or of the last one after it ended. */
  last?: DragPayload | null;
  pointer: PointerStore;
  /** On a source's pointerdown: becomes a drag once the pointer moves. */
  begin(e: PointerEvent<Element>, payload: DragPayload, ghost: ReactNode): void;
  register(id: string, target: DropTarget): () => void;
  accepts(id: string, arg?: string): boolean;
  /** True just after a drop, so the click that follows the pointerup is ignored. */
  justDropped(): boolean;
}

export const DragContext = createContext<DragApi | null>(null);

/**
 * The same handlers as `DragContext`, but a value that never changes: a drag
 * source (`useDrag`), a target's registration (`useDrop`) and the ghost read
 * this one, so they don't re-render as a drag starts, moves to another spot
 * or ends (69-hiker-select-tap-and-drag.md, section 3). Its `state` is always
 * null: the drag in progress is `useDragState`'s.
 */
export const DragApiContext = createContext<DragApi | null>(null);

/** The drag in progress, if any. */
export const useDragState = () => useContext(DragContext)?.state ?? null;

/** What was dragged last: the drag in progress, or the one that just ended. */
export const useLastDrag = () => useContext(DragContext)?.last ?? null;

/** The pointer during a drag (screen pixels), re-rendering on every move. */
export function useDragPointer() {
  const api = useContext(DragContext);
  const store = api?.pointer;
  const get = store?.get ?? noPoint;
  return useSyncExternalStore(store?.subscribe ?? noSubscribe, get, get);
}
const noSubscribe = () => () => {};
const noPoint = () => null;

/**
 * The pointer's store itself, for code that follows it without re-rendering
 * (the ghost writes its own style from it).
 */
export const useDragPointerStore = (): PointerStore | null =>
  useContext(DragApiContext)?.pointer ?? null;

/**
 * Moves `el` to the pointer by `transform`, at most once a frame, until the
 * returned stop is called: no layout, no paint and no re-render as it moves
 * (69, section 3). `frame` is requestAnimationFrame (a test's stand-in).
 */
export function trackPointer(
  el: { style: { transform: string } },
  pointer: Pick<PointerStore, 'get' | 'subscribe'>,
  frame: (cb: () => void) => number,
  cancelFrame: (id: number) => void,
): () => void {
  let queued: number | null = null;
  const write = () => {
    queued = null;
    const at = pointer.get();
    if (at) el.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`;
  };
  // Where it is now, before the first paint.
  write();
  const stop = pointer.subscribe(() => {
    if (queued === null) queued = frame(write);
  });
  return () => {
    stop();
    if (queued !== null) cancelFrame(queued);
  };
}

export interface DragHandlers {
  onPointerDown?(e: PointerEvent<Element>): void;
  onDragStart?(e: React.DragEvent): void;
  onClickCapture?(e: MouseEvent<Element>): void;
  'data-draggable'?: true;
}

/**
 * Handlers that make an element a drag source. `stop`: the press doesn't
 * reach what's underneath (a token's press shouldn't also pan the map).
 */
export function useDrag(
  payload: DragPayload | null,
  ghost: ReactNode,
  { disabled = false, stop = false }: { disabled?: boolean; stop?: boolean } = {},
): DragHandlers {
  // The handlers never change: a source doesn't re-render as a drag goes on.
  const api = useContext(DragApiContext);
  if (!api || !payload || disabled) return {};
  return {
    'data-draggable': true,
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      if (stop) e.stopPropagation();
      api.begin(e, payload, ghost);
    },
    // The browser's own image dragging would cancel ours.
    onDragStart: (e) => e.preventDefault(),
    onClickCapture: (e) => {
      if (api.justDropped()) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}

export interface DropProps {
  'data-drop-id': string;
  'data-drop-arg'?: string;
  'data-drop'?: 'ok' | 'hover' | 'no';
}

/** Registers a drop target; `props(arg)` marks each of its spots. */
export function useDrop(id: string, target: DropTarget) {
  // Registered once with the handlers that never change; marked from the drag's state.
  const api = useContext(DragApiContext);
  const state = useContext(DragContext)?.state ?? null;
  const live = useRef(target);
  useEffect(() => {
    live.current = target;
  });
  useEffect(() => {
    if (!api) return;
    return api.register(id, {
      accepts: (p, arg) => live.current.accepts(p, arg),
      onDrop: (p, arg, at) => live.current.onDrop(p, arg, at),
    });
  }, [api, id]);
  return {
    props(arg?: string): DropProps {
      const base: DropProps = { 'data-drop-id': id, ...(arg ? { 'data-drop-arg': arg } : {}) };
      if (!state) return base;
      const hovered = state.hover?.id === id && state.hover.arg === arg;
      return {
        ...base,
        'data-drop': hovered ? 'hover' : target.accepts(state.payload, arg) ? 'ok' : 'no',
      };
    },
  };
}
