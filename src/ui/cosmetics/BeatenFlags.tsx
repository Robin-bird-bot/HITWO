/**
 * Flags on beaten challenges (55-medium-fixes-caps-and-the-shop.md, section
 * 18.2): on every tile of this section where the party beat a challenge, the
 * pass's flag stands at the tile's left side, so it doesn't cover the tile's
 * icons. It's drawn at `BALANCE.cosmetics.flags.mapPx` screen pixels per art
 * pixel (a 48 × 32 cloth on a 68 px pole) with a soft shadow at its foot,
 * above the tile art and under the tokens, and stays for the section.
 *
 * A newly beaten tile's flag drops in (`dropSec`) once the windows over the
 * map are gone, so the party sees it land. Flags already there when the map
 * opens just stand.
 */
import { useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { MAP_FLAG, type Cloth } from './flagLook';
import { PixelFlag } from './PixelFlag';
import styles from './BeatenFlags.module.css';

const F = BALANCE.cosmetics.flags;
const FOOT = MAP_FLAG.foot;
const MAP_POLE = MAP_FLAG.pole;

export function BeatenFlags({
  tiles,
  cloth,
  at,
  hold = false,
  centerOf,
  scaleOf,
}: {
  /** The tiles with a flag, in the order they were beaten. */
  tiles: readonly string[];
  cloth: Cloth;
  /** A moving flag (56, section 20): its cloth at `t` seconds. */
  at?: ((t: number) => Cloth) | undefined;
  /** A window is over the map: a new flag waits to drop until it's gone. */
  hold?: boolean;
  centerOf(tileId: string): { x: number; y: number } | undefined;
  scaleOf(tileId: string): number;
}) {
  // Flags already standing when the map opened don't drop again.
  const [standing] = useState(() => new Set(tiles));
  const [planted, setPlanted] = useState<readonly string[]>(tiles);
  if (!hold && tiles.some((t) => !planted.includes(t))) setPlanted(tiles);
  return (
    <>
      {tiles
        .filter((id) => planted.includes(id))
        .map((id, i) => {
          const c = centerOf(id);
          if (!c) return null;
          const s = scaleOf(id);
          const px = F.mapPx * s;
          return (
            <div
              key={id}
              className={styles.flag}
              data-flag-tile={id}
              data-drop={standing.has(id) ? undefined : ''}
              style={
                {
                  left: c.x + FOOT.dx * s,
                  top: c.y + FOOT.dy * s,
                  '--drop': `${F.dropSec}s`,
                  '--px': `${px}px`,
                } as CSSProperties
              }
            >
              <span className={styles.shadow} aria-hidden="true" />
              <PixelFlag
                cloth={cloth}
                at={at}
                px={px}
                pole={MAP_POLE}
                phase={(i * 0.37) % 1}
                className={styles.cloth}
                style={{ left: -px / 2, top: -(MAP_POLE + 1) * px }}
              />
            </div>
          );
        })}
    </>
  );
}
