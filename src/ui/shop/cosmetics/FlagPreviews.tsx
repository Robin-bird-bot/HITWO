/**
 * The FLAGS category's two pictures (shop-flags.png): the picked flag on
 * three beaten tiles of a real map, and planted at the summit.
 *
 * - **The map:** a corner of the Boreal Forest's menu still (a real map, with
 *   its tile centers in `public/assets/menu/maps/borealForest.json`), with
 *   the flag where the game stands it on a beaten tile (18.2).
 * - **The summit:** Summit Reached's own scene, just after the leader (the
 *   pass's favorite hiker) plants it. Under reduced motion it's one still frame.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { ROSTER_BY_ID } from '../../../content/roster';
import { useReducedMotion } from '../../app/useReducedMotion';
import { MAP_FLAG, type Cloth } from '../../cosmetics/flagLook';
import { PixelFlag } from '../../cosmetics/PixelFlag';
import { HEX } from '../../map/mapLayout';
import { spriteOf } from '../../summit/summitParty';
import { createSummitScene, timelineFor } from '../../summit/summitScene';
import styles from './FlagPreviews.module.css';

/** The preview's box (inside its frame). */
const BOX = { w: 374, h: 214 };
/** The still's part shown (image pixels), and three of its tiles there. */
const STILL = {
  file: 'menu/maps/borealForest.webp',
  size: { w: 2305, h: 2713 },
  tileWidth: 176.7,
  crop: { x: 600, y: 730, w: 830 },
  tiles: [
    { x: 824.3, y: 853.2 },
    { x: 1310.5, y: 862.7 },
    { x: 1047.4, y: 1136.7 },
  ],
};
const FOOT = MAP_FLAG.foot;
const MAP_POLE = MAP_FLAG.pole;

export function FlagMapPreview({
  cloth,
  at,
}: {
  cloth: Cloth | null;
  /** A moving flag (56, section 20): its cloth at `t` seconds. */
  at?: ((t: number) => Cloth) | undefined;
}) {
  const k = BOX.w / STILL.crop.w;
  /** World pixels to the preview's. */
  const world = (STILL.tileWidth / HEX.w) * k;
  const px = BALANCE.cosmetics.flags.mapPx * world;
  return (
    <div
      className={styles.map}
      data-flag-preview="map"
      style={
        {
          width: BOX.w,
          height: BOX.h,
          backgroundImage: `url(${asset(STILL.file)})`,
          backgroundSize: `${STILL.size.w * k}px ${STILL.size.h * k}px`,
          backgroundPosition: `${-STILL.crop.x * k}px ${-STILL.crop.y * k}px`,
        } as CSSProperties
      }
    >
      {cloth &&
        STILL.tiles.map((t, i) => {
          const x = (t.x - STILL.crop.x) * k + FOOT.dx * world;
          const y = (t.y - STILL.crop.y) * k + FOOT.dy * world;
          return (
            <span key={i} className={styles.mapFlag} style={{ left: x, top: y }}>
              <span className={styles.shadow} style={{ '--px': `${px}px` } as CSSProperties} />
              <PixelFlag
                cloth={cloth}
                at={at}
                px={px}
                pole={MAP_POLE}
                phase={i * 0.21}
                style={{ position: 'absolute', left: -px / 2, top: -(MAP_POLE + 1) * px }}
              />
            </span>
          );
        })}
    </div>
  );
}

/** Art pixels shown per screen pixel, and where the summit sits once the view has slid. */
const SUMMIT = { scale: 4, apex: { x: 84, y: 68 }, at: { x: 150, y: 150 } };

export function FlagSummitPreview({
  cloth,
  at,
  leaderId,
  color,
}: {
  cloth: Cloth;
  /** A moving flag (56, section 20): its cloth at `t` seconds. */
  at?: ((t: number) => Cloth) | undefined;
  leaderId: string;
  /** The leader's color: the first spot's on the pass (56, section 19.5). */
  color: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const hiker = ROSTER_BY_ID.get(leaderId);
    const leader = spriteOf({
      id: leaderId,
      family: hiker?.family ?? 'human',
      // The leader's spot color.
      color,
      characterId: leaderId,
    });
    const TL = timelineFor(false, 0);
    let scene: ReturnType<typeof createSummitScene>;
    try {
      scene = createSummitScene(cv, {
        look: 'alpine',
        party: [leader],
        timeline: TL,
        fireworks: null,
        flag: cloth,
        ...(at && !reduced ? { flagAt: at } : {}),
      });
    } catch {
      return;
    }
    // Just after the flag is planted, and the view has slid over.
    const from = TL.top + 2.4;
    if (reduced) {
      scene.draw(from + 1);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      scene.draw(from + (now - start) / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [cloth, at, leaderId, color, reduced]);
  return (
    <div
      className={styles.summit}
      data-flag-preview="summit"
      style={{ width: BOX.w, height: BOX.h }}
    >
      <canvas
        ref={canvas}
        width={320}
        height={200}
        className={styles.canvas}
        style={{
          width: 320 * SUMMIT.scale,
          height: 200 * SUMMIT.scale,
          left: SUMMIT.at.x - SUMMIT.apex.x * SUMMIT.scale,
          top: SUMMIT.at.y - SUMMIT.apex.y * SUMMIT.scale,
        }}
      />
    </div>
  );
}
