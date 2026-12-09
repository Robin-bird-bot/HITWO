/**
 * Player colors as they're drawn (56-custom-black-diamond-and-shop.md,
 * sections 19.1 and 19.5). The animated ones move wherever a color shows big:
 *
 * - **a bar or tag** (party frames' header ribbons, Hiker Select's tags):
 *   `colorBar(id)` (playerColorBar.ts), spread onto the host, gives it the
 *   moving fill, the gleam for the shine colors (the gems, Gold, Holographic
 *   and Prismatic), and its ink;
 * - **a round token** (the map, Hiker Select's swatches, the summit's
 *   circles, the shop): `PlayerRing`, the color as a ring round it, with a
 *   glint and sparkles for the three with a shine;
 * - **a rounded box** (Hiker Select's spots): `PlayerEdge`.
 *
 * Solid colors are drawn by their host in the still shade, as before. Small
 * things (lines, graphs, logs, tables) always use the still shade.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import { colorVars, sparkSpots } from './playerColorBar';
import styles from './PlayerColor.module.css';

const C = BALANCE.cosmetics.colors;

/**
 * A player color as a ring round a round token, `width` px wide and `gap` px
 * out from its edge. It sits inside the token, so it walks with it, and never
 * takes a click. The shine colors (the gems, Gold, Holographic and
 * Prismatic) add a glint running round it and four-point sparkles, but not
 * round a token under [40] px (`small`).
 */
export function PlayerRing({
  colorId,
  width,
  gap = 0,
  small = false,
}: {
  colorId: PlayerColorId | undefined;
  width: number;
  gap?: number;
  small?: boolean;
}) {
  const c = playerColor(colorId);
  return (
    <span
      className={styles.ringBox}
      data-ring-color={c.id}
      style={{ '--rw': `${width}px`, '--rg': `${gap}px`, ...colorVars(c) } as CSSProperties}
      aria-hidden="true"
    >
      <span
        className={`${styles.ring} ${styles.fill}`}
        data-look={c.look}
        style={c.look ? undefined : { background: c.shade }}
      />
      {c.shine && <span className={styles.glintRing} data-glint="" />}
      {c.shine &&
        !small &&
        sparkSpots(C.shine.sparkles, C.shine.sparkleSec).map((s, i) => (
          <i
            key={i}
            className={styles.spark}
            data-spark=""
            style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.delay}s` }}
          />
        ))}
    </span>
  );
}

/** A player color as the edge of a rounded box, `width` px wide, its corners `radius` px. */
export function PlayerEdge({
  colorId,
  width,
  radius,
}: {
  colorId: PlayerColorId | undefined;
  width: number;
  radius: number;
}) {
  const c = playerColor(colorId);
  if (!c.look) return null;
  return (
    <span
      className={`${styles.edge} ${styles.fill}`}
      data-look={c.look}
      style={{ '--rw': `${width}px`, '--rr': `${radius}px`, ...colorVars(c) } as CSSProperties}
      aria-hidden="true"
    />
  );
}

/** A round swatch of a color, `size` px: the pickers'. Animated ones move. */
export function ColorSwatch({
  colorId,
  size,
  className,
}: {
  colorId: PlayerColorId;
  size: number;
  className?: string;
}) {
  const c = playerColor(colorId);
  return (
    <span
      className={[styles.swatch, styles.fill, className].filter(Boolean).join(' ')}
      data-look={c.look}
      data-swatch={c.id}
      style={
        {
          width: size,
          height: size,
          ...(c.look ? colorVars(c) : { background: c.shade }),
        } as CSSProperties
      }
      aria-hidden="true"
    />
  );
}
