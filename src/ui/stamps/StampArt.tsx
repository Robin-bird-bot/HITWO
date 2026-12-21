/**
 * A stamp (74-stamps-daily-and-pass-and-play.md, section 3): a perforated
 * postage stamp, the paper edge's round bites a radial-gradient mask; inside,
 * a frame in the tier's edge color, the tier's fill and the stamp's icon in
 * the tier's dark color; the tier numeral in a badge at the bottom right. Not
 * earned yet: a dashed grey frame and a grey icon. Tier V's frame turns like
 * the prismatic shine while on screen, still under Lighter and reduced motion.
 * CSS and SVG only: no pictures to decode.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  STAMP_TIERS,
  TIER_NUMERALS,
  type StampDef,
  type StampIcon,
  type StampTier,
} from '../../content/stamps';
import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { Cap } from '../parchment/Cap';
import styles from './Stamps.module.css';

/** Every stamp icon but the cap is in the game's icon set (checked here). */
const iconName = (icon: Exclude<StampIcon, 'cap'>): IconName => icon;

/** Is it on screen? (Tier V's sweep runs only then; 74, section 3.8.) */
function useOnScreen(on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [on]);
  return [ref, seen] as const;
}

export function StampArt({
  def,
  tier,
  size,
  badge = true,
  tilt,
}: {
  def: Pick<StampDef, 'id' | 'icon'>;
  tier: StampTier;
  /** The stamp's width in stage px (it's 1.16 times as tall). */
  size: number;
  /** The tier numeral's badge (off on the tiny pass slots). */
  badge?: boolean;
  /** Degrees (the end-of-hike window's −4). */
  tilt?: number;
}) {
  const t = STAMP_TIERS[tier]!;
  const prism = tier === 5;
  const [ref, onScreen] = useOnScreen(prism);
  const inner = size * 0.42;
  const style = {
    '--s': `${size}px`,
    '--edge': t.edge,
    '--fill': t.fill,
    '--ink': t.ink,
    ...(tilt ? { transform: `rotate(${tilt}deg)` } : {}),
  } as CSSProperties;
  return (
    <div
      ref={ref}
      className={styles.stamp}
      style={style}
      data-stamp={def.id}
      data-tier={tier}
      data-locked={tier === 0 || undefined}
      data-prism={prism || undefined}
      data-on={(prism && onScreen) || undefined}
      aria-hidden="true"
    >
      <span className={styles.paper} />
      <span className={styles.frame}>
        {prism && <span className={styles.sweep} />}
        <span className={styles.face}>
          {def.icon === 'cap' ? (
            <span className={styles.capIcon}>
              <Cap kind={def.id === 'goldenTouch' && prism ? 'prism' : 'gold'} size={inner} />
            </span>
          ) : (
            <Icon name={iconName(def.icon)} size={inner} strokeWidth={2.2} />
          )}
        </span>
      </span>
      {badge && tier > 0 && <span className={styles.badge}>{TIER_NUMERALS[tier]}</span>}
    </div>
  );
}

/** A tier's numeral in a circle of its colors (the detail's tier rows). */
export function TierCircle({ tier, size = 46 }: { tier: number; size?: number }) {
  const t = STAMP_TIERS[tier]!;
  return (
    <span
      className={styles.tierCircle}
      data-tier={tier}
      style={{ '--edge': t.edge, '--fill': t.fill, '--d': `${size}px` } as CSSProperties}
    >
      {TIER_NUMERALS[tier]}
    </span>
  );
}
