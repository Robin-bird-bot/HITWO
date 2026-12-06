/**
 * The Trail Sign on the map (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 6.2): dotted lines from a sign in use to each tile it shows, and
 * the wooden banner beside it that folds into a small "{n} SHOWN" tag.
 */
import { useEffect, useState } from 'react';
import type { Section, TileId } from '../../engine';
import { BALANCE } from '../../config/balance';
import { Icon } from '../icons/Icon';
import { HEX } from './mapLayout';
import type { Placer } from './illustrated/geometryContext';
import styles from './MapView.module.css';

/** A sign a hiker stands on, the tiles it shows, and its latest arrival (an event id). */
export interface SignInUse {
  signId: TileId;
  targets: TileId[];
  look: number;
}

/** How far into a tile the dots stop, so they end at its edge (a share of the hex's height). */
const INSET = 0.42;

/** Cream dots on brown, from each sign to its tiles, ending at the tiles' edges. */
export function SignLines({
  signs,
  section,
  place,
}: {
  signs: readonly SignInUse[];
  section: Section;
  place: Placer;
}) {
  const lines = signs.flatMap((s) => {
    const sign = section.tiles[s.signId];
    if (!sign) return [];
    const a = place.center(sign);
    return s.targets.flatMap((id) => {
      const t = section.tiles[id];
      if (!t) return [];
      const b = place.center(t);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const cut = HEX.h * INSET;
      if (len <= cut * 2) return [];
      const ux = (b.x - a.x) / len;
      const uy = (b.y - a.y) / len;
      return [
        {
          key: `${s.signId}-${id}`,
          d: `M${(a.x + ux * cut).toFixed(1)} ${(a.y + uy * cut).toFixed(1)} L${(b.x - ux * cut).toFixed(1)} ${(b.y - uy * cut).toFixed(1)}`,
        },
      ];
    });
  });
  if (!lines.length) return null;
  return (
    <svg className={styles.signLines} width={1} height={1} aria-hidden="true">
      {lines.map((l) => (
        <g key={l.key}>
          <path
            d={l.d}
            stroke="#8A6A3E"
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray="0 13"
            fill="none"
          />
          <path
            d={l.d}
            stroke="#F7F1E4"
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeDasharray="0 13"
            fill="none"
          />
        </g>
      ))}
    </svg>
  );
}

/**
 * The banner: it opens as a hiker arrives (after the walk), stays
 * `bannerSec` or until the map is clicked (`foldKey` changes), then folds
 * into the tag. Hovering the tag or the sign's tile brings it back. While
 * `hold` (the sign's own challenge, or another window, is up) it waits, so
 * it opens once the map can be seen.
 */
export function SignBanner({
  sign,
  section,
  place,
  foldKey,
  hold = false,
  hovered,
  onHover,
}: {
  sign: SignInUse;
  section: Section;
  place: Placer;
  foldKey: number;
  hold?: boolean;
  hovered: boolean;
  onHover(on: boolean): void;
}) {
  const [stage, setStage] = useState<'walking' | 'open' | 'folded'>('walking');
  const [lastFold, setLastFold] = useState(foldKey);
  const [lastLook, setLastLook] = useState(sign.look);
  // A new arrival opens it again (set while rendering, React's way to reset on a prop).
  if (lastLook !== sign.look) {
    setLastLook(sign.look);
    setStage('walking');
  }
  if (lastFold !== foldKey) {
    setLastFold(foldKey);
    if (stage === 'open') setStage('folded');
  }
  useEffect(() => {
    if (stage === 'folded' || (stage === 'walking' && hold)) return;
    const ms =
      stage === 'walking' ? BALANCE.audio.walkSec * 1000 : BALANCE.ui.trailSign.bannerSec * 1000;
    const timer = window.setTimeout(() => setStage(stage === 'walking' ? 'open' : 'folded'), ms);
    return () => window.clearTimeout(timer);
  }, [stage, sign.look, hold]);

  const tile = section.tiles[sign.signId];
  if (!tile) return null;
  const at = place.center(tile);
  const k = place.scale(tile.id);
  const n = sign.targets.length;
  const open = stage === 'open' || (hovered && stage !== 'walking');
  const right = at.x + (HEX.w / 2) * k;
  return (
    <>
      <div
        className={styles.signBanner}
        style={{ left: right + 18, top: at.y - 44 }}
        data-folded={open ? undefined : ''}
        role="status"
        aria-hidden={!open}
      >
        <div className={styles.signBannerTitle}>
          <Icon name="sign" size={16} strokeWidth={2.5} />
          TRAIL SIGN
        </div>
        <div className={styles.signBannerLine}>
          {n} {n === 1 ? 'CHALLENGE' : 'CHALLENGES'} SHOWN
          <br />
          WHILE A HIKER STANDS HERE
        </div>
      </div>
      <div
        className={styles.signTag}
        style={{ left: right - 26, top: at.y + 18 }}
        // Hidden while the banner is out by itself; a hover keeps it, so it doesn't flicker.
        data-hidden={stage !== 'folded' ? '' : undefined}
        onPointerEnter={() => onHover(true)}
        onPointerLeave={() => onHover(false)}
      >
        {n} SHOWN
      </div>
    </>
  );
}
