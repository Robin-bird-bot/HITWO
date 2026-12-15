/**
 * The card under the pointer while dragging on Hiker Select (43-phase-12f.md,
 * section 2). It lifts, a sweep runs across it and a sparkle pops; then it
 * leans into the motion, the shine's bands slide with it and it's brighter
 * the faster it moves. It straightens up when the pointer stops.
 *
 * Built once as the drag starts, at list size, and never re-rendered as it
 * moves (69-hiker-select-tap-and-drag.md, section 3): `writeGhost` follows
 * the pointer's store and writes the lean, the shine and the sparkles
 * straight to the page. With Lighter effects on it's a plain lifted card that
 * leans, with a soft shadow: no shine that follows, no sweep, no sparkles.
 */
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { useLighter } from '../app/device';
import { useReducedMotion } from '../app/useReducedMotion';
import { useDragPointerStore } from '../drag/drag';
import { HikerCard } from '../hikers/HikerCard';
import { useStage } from '../stage/StageContext';
import { popSpark, writeGhost } from './ghostWriter';
import styles from './HikerSelect.module.css';

const TP = BALANCE.ui.trailPost;
/** The card's size under the pointer. */
const GHOST_SCALE = 0.6;
/** A sparkle's size on a full-size card (px), the prototype's. */
const SPARK_PX = 26;

export function SelectGhost({ hikerId, start }: { hikerId: string; start?: string | undefined }) {
  const reduced = useReducedMotion();
  const plain = useLighter();
  const fit = useStage();
  const pointer = useDragPointerStore();
  const ref = useRef<HTMLDivElement>(null);
  const sparksRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !pointer) return;
    return writeGhost({
      el,
      glints: [...el.querySelectorAll<HTMLElement>('[data-card-glint]')],
      pointer,
      look: { reduced, plain, scale: fit.scale },
      frame: (cb) => window.requestAnimationFrame(cb),
      cancelFrame: (id) => window.cancelAnimationFrame(id),
      later: (cb, ms) => window.setTimeout(cb, ms),
      cancelLater: (id) => window.clearTimeout(id),
      now: () => performance.now(),
      spark: (at) => {
        const box = sparksRef.current;
        if (box) popSpark(box, at, SPARK_PX * GHOST_SCALE, styles.spark ?? '');
      },
      endSweep: () => el.removeAttribute('data-sweep'),
    });
  }, [pointer, reduced, plain, fit.scale]);

  return (
    <div
      ref={ref}
      className={styles.ghost}
      data-sweep={(!reduced && !plain) || undefined}
      data-still={reduced || undefined}
      data-plain={plain || undefined}
      style={{ '--go': plain ? 0 : TP.shine.pickedUp, '--ts': TP.lift } as CSSProperties}
    >
      <HikerCard
        hikerId={hikerId}
        start={start}
        side="front"
        scale={GHOST_SCALE}
        art="list"
        lite={plain}
      />
      <span ref={sparksRef} className={styles.sparks} aria-hidden="true" />
    </div>
  );
}
