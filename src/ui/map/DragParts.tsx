/**
 * What shows on a map while a hiker is dragged (83-movement-crossroads-and-
 * logjam.md, section 1.1), shared by the hike's map (`MapView`) and the
 * booklet's (`BookBoard`), so a drag looks the same in both:
 *
 * - `DragArrow`: the gold line with its head, from the hiker's tile to the pointer;
 * - `CostChip`: the move's cost, on the tile under them.
 *
 * Both are drawn in map space, inside the map's world.
 */
import { useId } from 'react';
import type { Tile } from '../../engine';
import { useDragPointer } from '../drag/drag';
import type { Placer } from './illustrated/geometryContext';
import { HEX, type Point } from './mapLayout';
import styles from './DragParts.module.css';

/** While a hiker is dragged: an arrow from their tile to the pointer, in map space. */
export function DragArrow({
  from,
  place,
  toWorld,
}: {
  from: Tile | undefined;
  place: Placer;
  /** The drag's pointer (the app's frame), as a point on the map; null while it can't be told. */
  toWorld(pointer: Point): Point | null;
}) {
  const at = useDragPointer();
  const head = `drag-head-${useId().replaceAll(':', '')}`;
  const b = at && toWorld(at);
  if (!from || !b) return null;
  const a = place.center(from);
  // Stop short of the pointer, so the head sits just under the ghost.
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 30) return null;
  const k = (len - 24) / len;
  const end = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  return (
    <svg className={styles.dragArrow} width="1" height="1" aria-hidden="true" data-drag-arrow="">
      <defs>
        <marker
          id={head}
          viewBox="0 0 10 10"
          refX="6"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M0 0 L10 5 L0 10 z" fill="#F2B950" />
        </marker>
      </defs>
      <line x1={a.x} y1={a.y} x2={end.x} y2={end.y} markerEnd={`url(#${head})`} />
    </svg>
  );
}

/** The move's cost, on the tile under a dragged hiker. */
export function CostChip({
  at,
  place,
  text,
}: {
  at: Tile | undefined;
  place: Placer;
  text: string;
}) {
  if (!at) return null;
  const c = place.center(at);
  return (
    <div className={styles.costChip} style={{ left: c.x, top: c.y + HEX.h / 2 - 10 }} role="status">
      {text}
    </div>
  );
}
