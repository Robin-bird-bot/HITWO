/**
 * A small fire by day on any tile where someone sits by the fire
 * (39-phase-12c.md, section 22; Claude's idea). At night the light pool
 * shows it instead (nightPools.ts).
 */
import type { Hiker, TileId } from '../../engine';
import styles from './DayFires.module.css';

export function DayFires({
  hikers,
  centerOf,
}: {
  hikers: readonly Hiker[];
  centerOf(tileId: TileId): { x: number; y: number } | undefined;
}) {
  const tiles = [
    ...new Set(hikers.filter((h) => h.byFire && h.status === 'active').map((h) => h.tileId)),
  ];
  return (
    <>
      {tiles.map((id) => {
        const c = centerOf(id);
        if (!c) return null;
        return (
          <span
            key={id}
            className={styles.fire}
            style={{ left: c.x - 42, top: c.y + 4 }}
            role="img"
            aria-label="Someone sits by the fire here"
          >
            <span className={styles.flame} />
            <span className={styles.inner} />
            <span className={styles.logs} />
          </span>
        );
      })}
    </>
  );
}
