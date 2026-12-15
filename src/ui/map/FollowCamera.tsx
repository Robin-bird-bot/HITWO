/**
 * Keeps something on the stage over its spot on the map while the map pans
 * (68-hike-lag-and-crashes.md, section 2): the action wheel and its card by
 * the selected hiker, the move pop-up by its tile. They're placed from the
 * game screen's camera when it renders; while a pan or pinch moves the live
 * camera, this shifts them by the difference at their world point `at`, with
 * the `translate` property (so their own `transform` stays), without
 * re-rendering them. The wrapper has no box (`display: contents`).
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { onCameraFrame, type CameraStore } from './cameraStore';
import { worldToStage, type Bounds, type Camera, type Point } from './mapLayout';

export function FollowCamera({
  store,
  committed,
  bounds,
  at,
  children,
}: {
  store: CameraStore;
  /** The camera the children were placed with. */
  committed: Camera;
  bounds: Bounds;
  /** The world point they're anchored to. */
  at: Point;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const placed = useRef({ committed, bounds, at });
  useLayoutEffect(() => {
    placed.current = { committed, bounds, at };
  });

  // After every render (the children were just placed), and on each frame the map moves.
  useLayoutEffect(() => {
    shift(ref.current, store.get(), placed.current);
  });
  useLayoutEffect(
    () => onCameraFrame(store, (cam) => shift(ref.current, cam, placed.current)),
    [store],
  );

  return (
    <div ref={ref} style={{ display: 'contents' }}>
      {children}
    </div>
  );
}

function shift(
  box: HTMLElement | null,
  live: Camera,
  { committed, bounds, at }: { committed: Camera; bounds: Bounds; at: Point },
): void {
  if (!box) return;
  const now = worldToStage(live, at, bounds);
  const then = worldToStage(committed, at, bounds);
  const dx = now.x - then.x;
  const dy = now.y - then.y;
  const value = Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? '' : `${dx}px ${dy}px`;
  for (const el of Array.from(box.children)) {
    if (el instanceof HTMLElement) el.style.translate = value;
  }
}
