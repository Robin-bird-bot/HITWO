/**
 * Runs every drag (see drag.ts): follows the pointer after a press moves a
 * few pixels, finds the spot under it, drops or cancels, and draws a copy of
 * the dragged thing under the pointer. Put it inside the Stage, around the game.
 *
 * Points are in the app's frame (`fromScreen`, 63-phone-patch.md, section 16);
 * `document.elementFromPoint` gets them back on the window (`toScreen`).
 */
import { sfx } from '../../audio/engine';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { isPhone } from '../app/device';
import { boxOf, fromScreen, fromScreenBox, toScreen } from '../app/fromScreen';
import { useStage } from '../stage/StageContext';
import { nearestDrop, nearestIn, takesStack } from '../touch/touch';
import {
  DragApiContext,
  DragContext,
  PointerStore,
  trackPointer,
  type DragApi,
  type DragPayload,
  type DragState,
  type DropSpot,
  type DropTarget,
  stackBadge,
  startsDrag,
  withShift,
} from './drag';
import styles from './DragLayer.module.css';
import { spotCache, type SpotCache, type SpotPage } from './spotCache';

/** The page's drop spots, for a drag that reads their boxes once (`cacheSpots`). */
const PAGE: SpotPage<HTMLElement> = {
  spots: () => document.querySelectorAll<HTMLElement>('[data-drop-id]'),
  box: boxOf,
  top: (x, y) => {
    const s = toScreen(x, y);
    return document.elementFromPoint(s.x, s.y);
  },
};

/**
 * The first spot under a point (the app's frame) that the target says would take it.
 * In Phone mode, with none right under the finger, the nearest within a
 * few pixels (60-phone-controls.md, section 9).
 */
function spotAt(
  x: number,
  y: number,
  payload: DragPayload,
  targets: Map<string, DropTarget>,
  phone = false,
): DropSpot | null {
  return spotUnder(x, y, payload, targets) ?? (phone ? spotNear(x, y, payload, targets) : null);
}

/** The spot drawn under the point that would take it. */
function spotUnder(
  x: number,
  y: number,
  payload: DragPayload,
  targets: Map<string, DropTarget>,
): DropSpot | null {
  const s = toScreen(x, y);
  const top = document.elementFromPoint(s.x, s.y);
  for (const el of document.elementsFromPoint(s.x, s.y)) {
    // A window over the whole screen: nothing under it takes a drop (the trade's: 97, section 5).
    if ((el as HTMLElement).dataset.dropWall !== undefined) return null;
    const spot = (el as HTMLElement).closest<HTMLElement>('[data-drop-id]');
    const id = spot?.dataset.dropId;
    if (!spot || !id) continue;
    // A spot marked "exact" only counts when nothing else covers it there (the
    // trail map under a window or a frame: 42-phase-12e.md, section 7).
    if (spot.dataset.dropExact !== undefined && top && !spot.contains(top)) continue;
    const arg = spot.dataset.dropArg;
    if (targets.get(id)?.accepts(payload, arg)) return { id, ...(arg ? { arg } : {}) };
  }
  return null;
}

/**
 * The nearest spot that would take it, within `BALANCE.phone.trail.dropSlopPx`
 * of the point, and not covered there by anything else. Spots marked "exact"
 * (the whole map) never reach further.
 */
function spotNear(
  x: number,
  y: number,
  payload: DragPayload,
  targets: Map<string, DropTarget>,
): DropSpot | null {
  const spots = [...document.querySelectorAll<HTMLElement>('[data-drop-id]')].filter((el) => {
    const id = el.dataset.dropId;
    return (
      !!id &&
      el.dataset.dropExact === undefined &&
      !!targets.get(id)?.accepts(payload, el.dataset.dropArg)
    );
  });
  const boxes = spots.map((el) => fromScreenBox(el.getBoundingClientRect()));
  const i = nearestDrop({ x, y }, boxes);
  const el = i === null ? undefined : spots[i];
  const box = i === null ? undefined : boxes[i];
  if (!el || !box) return null;
  const at = nearestIn({ x, y }, box);
  const s = toScreen(at.x, at.y);
  const top = document.elementFromPoint(s.x, s.y);
  if (top && !el.contains(top)) return null;
  const arg = el.dataset.dropArg;
  return { id: el.dataset.dropId!, ...(arg ? { arg } : {}) };
}

export function DragLayer({
  children,
  onDragChange,
  cacheSpots = false,
  plainGhost = false,
}: {
  children: ReactNode;
  /** The drag starting, moving to another spot, or ending. */
  onDragChange?(state: DragState | null): void;
  /**
   * Read the drop spots' boxes once as a drag starts (and again after a
   * scroll or a resize), not on every move: Hiker Select, whose spots hold
   * still (69-hiker-select-tap-and-drag.md, section 3).
   */
  cacheSpots?: boolean;
  /** Lighter effects: no drop-shadow filter on the ghost (it draws its own soft shadow). */
  plainGhost?: boolean;
}) {
  const [state, setState] = useState<DragState | null>(null);
  // The last drag's payload, kept after it ends (the frames' pack counts fade out with it).
  const [last, setLast] = useState<DragPayload | null>(null);
  const [ghost, setGhost] = useState<ReactNode>(null);
  const pointer = useMemo(() => new PointerStore(), []);
  const targets = useRef(new Map<string, DropTarget>());
  const dropped = useRef(false);
  const stop = useRef<(() => void) | null>(null);
  const change = useRef(onDragChange);
  const cached = useRef(cacheSpots);
  const fit = useStage();
  const fitRef = useRef(fit);
  useEffect(() => {
    change.current = onDragChange;
    cached.current = cacheSpots;
    fitRef.current = fit;
  });
  useEffect(() => () => stop.current?.(), []);

  const api = useMemo<DragApi>(() => {
    const update = (next: DragState | null) => {
      setState(next);
      if (next) setLast(next.payload);
      change.current?.(next);
      if (next) document.body.dataset.dragging = next.payload.kind;
      else delete document.body.dataset.dragging;
    };
    return {
      state: null,
      pointer,
      justDropped: () => dropped.current,
      register(id, target) {
        targets.current.set(id, target);
        return () => {
          if (targets.current.get(id) === target) targets.current.delete(id);
        };
      },
      accepts: () => false,
      begin(e, picked, g) {
        const phone = isPhone();
        // Shift as it starts: a resource's whole stack (53-dec-7, section 4); in
        // Phone mode, a press on the stack handle (60, section 11).
        const onHandle = e.target instanceof Element && !!e.target.closest('[data-stack-handle]');
        const stack = picked.kind === 'resource' ? (picked.stack ?? 1) : 1;
        const whole = takesStack({ phone, shift: e.shiftKey, onHandle, stack });
        const payload = withShift(picked, whole);
        const badge = stackBadge(payload);
        const p0 = fromScreen(e.clientX, e.clientY);
        let active = false;
        let hover: DropSpot | null = null;
        // The spots' boxes, read once for this drag (`cacheSpots`), and again after a scroll or resize.
        let spots: SpotCache | null = null;
        const stale = () => spots?.dirty();
        const find = (x: number, y: number) =>
          spots
            ? spots.at(x, y, payload, targets.current, phone)
            : spotAt(x, y, payload, targets.current, phone);
        const move = (ev: PointerEvent) => {
          const at = fromScreen(ev.clientX, ev.clientY);
          if (!active && !startsDrag(at.x - p0.x, at.y - p0.y, phone)) return;
          if (!active) {
            active = true;
            if (cached.current) {
              spots = spotCache(PAGE);
              document.addEventListener('scroll', stale, { capture: true, passive: true });
              window.addEventListener('resize', stale);
            }
            sfx('ui.dragPick');
            setGhost(
              badge ? (
                <span className={styles.stack}>
                  {g}
                  <b>{badge}</b>
                </span>
              ) : (
                g
              ),
            );
            update({ payload, hover: null });
          }
          pointer.set(at);
          const next = find(at.x, at.y);
          if (next?.id !== hover?.id || next?.arg !== hover?.arg) {
            hover = next;
            update({ payload, hover });
          }
        };
        const finish = (drop: boolean, ev?: PointerEvent) => {
          end();
          if (!active) return;
          // The click that follows this pointerup isn't a click.
          dropped.current = true;
          window.setTimeout(() => (dropped.current = false), 0);
          pointer.set(null);
          update(null);
          setGhost(null);
          if (!drop || !ev) {
            sfx('ui.dragNo');
            return;
          }
          const at = fromScreen(ev.clientX, ev.clientY);
          const spot = find(at.x, at.y);
          // Dropped somewhere it can't go: it slides back.
          sfx(spot ? 'ui.dragDrop' : 'ui.dragNo');
          if (spot) {
            targets.current.get(spot.id)?.onDrop(payload, spot.arg, {
              x: (at.x - fitRef.current.left) / fitRef.current.scale,
              y: (at.y - fitRef.current.top) / fitRef.current.scale,
            });
          }
        };
        const up = (ev: PointerEvent) => finish(true, ev);
        const cancel = () => finish(false);
        const key = (ev: KeyboardEvent) => {
          if (ev.key !== 'Escape' || !active) return;
          ev.stopPropagation();
          cancel();
        };
        const end = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', cancel);
          window.removeEventListener('keydown', key, true);
          document.removeEventListener('scroll', stale, { capture: true });
          window.removeEventListener('resize', stale);
          stop.current = null;
        };
        stop.current?.();
        stop.current = end;
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('keydown', key, true);
      },
    };
  }, [pointer]);

  // The value changes with the drag, so spots re-mark themselves; the handlers stay the same.
  const value = useMemo<DragApi>(
    () => ({
      ...api,
      state,
      last,
      accepts: (id, arg) => !!state && !!targets.current.get(id)?.accepts(state.payload, arg),
    }),
    [api, state, last],
  );

  return (
    <DragApiContext.Provider value={api}>
      <DragContext.Provider value={value}>
        {children}
        {state && (
          <Ghost pointer={pointer} plain={plainGhost}>
            {ghost}
          </Ghost>
        )}
      </DragContext.Provider>
    </DragApiContext.Provider>
  );
}

/**
 * The copy under the pointer, at the stage's scale. It follows the pointer
 * by `transform`, written from the pointer's store at most once a frame: it
 * doesn't re-render as the pointer moves (69-hiker-select-tap-and-drag.md,
 * section 3).
 */
function Ghost({
  pointer,
  plain,
  children,
}: {
  pointer: PointerStore;
  plain: boolean;
  children: ReactNode;
}) {
  const fit = useStage();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    return trackPointer(
      el,
      pointer,
      (cb) => window.requestAnimationFrame(cb),
      (id) => window.cancelAnimationFrame(id),
    );
  }, [pointer]);
  return createPortal(
    <div ref={ref} className={styles.ghost} aria-hidden="true">
      <div
        className={styles.ghostBody}
        style={{ scale: String(fit.scale) }}
        data-plain={plain || undefined}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
