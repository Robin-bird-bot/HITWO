/**
 * The party's level and its XP bar in the night recap (35-ui-overhaul.md,
 * section 8.1), with PARTY LEVEL 3! stamped on over it, and confetti, as a
 * level is reached. The booklet's Leveling Up plays the same one (81-booklet-
 * second-edition.md, section 7).
 */
import { useMemo, type CSSProperties } from 'react';
import styles from './NightCamp.module.css';
import { scatter } from './scatter';

const CONFETTI = ['#E9B44C', '#9466C4', '#fff3c4', '#E2683C', '#4A8FD4'];

export function PartyBar({
  level,
  pop,
  share,
  into,
  of,
  stamped,
  bonus = false,
  reduced,
  width,
  fillMs,
}: {
  /** The level on the badge. */
  level: number;
  /** It was just reached: the badge pops. */
  pop: boolean;
  /** How full the bar is, 0 to 1. */
  share: number;
  /** The XP into this level, and what it takes. */
  into: number;
  of: number;
  /** The level just reached: its stamp is up. */
  stamped: number | undefined;
  /** Bonus XP is filling it. */
  bonus?: boolean;
  reduced: boolean;
  /** Narrower than the recap's (the booklet's), and its own fill's time: the recap moves the bar itself. */
  width?: number;
  fillMs?: number;
}) {
  return (
    <div className={styles.xp} style={width ? { width } : undefined}>
      <div className={styles.level} key={`lv-${level}`} data-pop={pop || undefined}>
        <span>PARTY LV</span>
        <b>{level}</b>
        {stamped !== undefined && !reduced && <Confetti />}
      </div>
      <div className={styles.bar} data-flash={stamped ?? undefined} data-bonus={bonus || undefined}>
        <i
          style={{
            width: `${share * 100}%`,
            ...(fillMs ? { transition: `width ${fillMs}ms ease-in-out` } : {}),
          }}
        >
          <s />
        </i>
      </div>
      <span className={styles.num}>
        {Math.max(0, Math.round(into))} / {of} XP
      </span>
      {stamped !== undefined && (
        <div key={`stamp-${stamped}`} className={styles.stamp} role="status">
          PARTY LEVEL {stamped}!
        </div>
      )}
    </div>
  );
}

/** A burst of confetti from the level badge. */
function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => {
        const angle = scatter(i, 7) * Math.PI * 2;
        const far = 90 + scatter(i, 8) * 160;
        return {
          dx: Math.cos(angle) * far,
          dy: Math.sin(angle) * far - 60,
          spin: (scatter(i, 9) - 0.5) * 720,
          color: CONFETTI[i % CONFETTI.length]!,
        };
      }),
    [],
  );
  return (
    <span className={styles.confetti} aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          style={
            {
              background: b.color,
              '--dx': `${b.dx}px`,
              '--dy': `${b.dy}px`,
              '--spin': `${b.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
