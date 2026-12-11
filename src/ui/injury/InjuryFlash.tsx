/**
 * The injury flash (59-injuries-slots-and-black-diamond.md, section 1;
 * mock-ups `injury-flash.png`, `pass-out-flash.png`,
 * `injury-flash-several.png`): a red glow around the screen's edges and a
 * small paper strip at the top middle for each hurt hiker, with the cause's
 * icon, `{Name} is hurt` and a small red line. Passing out (or being knocked
 * out) flashes deeper and dims the screen a moment.
 *
 * - The strips drop in one after another, the icon thumps and the strip
 *   shakes once; each stays its time, then slides back up. A click or tap
 *   anywhere ends them sooner (the click still goes through).
 * - Its sounds play as it shows: the crack and a voice for each strip (a
 *   party slot's when its chip lands on the plate).
 * - Reduced motion: no flash, no thump and no shake; the strips fade in.
 *
 * The queue (`useInjuryFlashQueue`) decides when a group shows.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { hurtCues } from '../../audio/gameSounds';
import { playCues } from '../../audio/useGameSounds';
import { BALANCE } from '../../config/balance';
import type { GameState } from '../../engine';
import { useReducedMotion } from '../app/useReducedMotion';
import { Icon } from '../icons/Icon';
import { MinigameIcon } from '../minigames/MinigameIcon';
import { groupHoldSec, type InjuryGroup, type StripIcon } from './injuryStrips';
import styles from './InjuryFlash.module.css';

const F = BALANCE.injuries.flash;
const P = BALANCE.injuries.plate;

/** The flash's timings and sizes, as CSS variables. */
const VARS = {
  '--glow-in': `${F.glowInSec}s`,
  '--glow-out': `${F.glowOutSec}s`,
  '--dim': String(F.dim),
  '--dim-sec': `${F.dimSec}s`,
  '--icon': `${F.iconPx}px`,
  '--name': `${F.namePx}px`,
  '--drop': `${F.dropSec}s`,
  '--up': `${F.upSec}s`,
  '--thump-scale': String(F.thumpScale),
  '--thump-deg': `${-F.thumpDeg}deg`,
  '--shake': `${F.shakePx}px`,
  '--gap': `${F.gapPx}px`,
  '--top': `${F.topPx}px`,
} as CSSProperties;

/** A strip's icon: a minigame's own, or one of the game's. */
export function StripIconView({ icon, size }: { icon: StripIcon; size: number }) {
  return 'minigame' in icon ? (
    <MinigameIcon id={icon.minigame} size={size} />
  ) : (
    <Icon name={icon.icon} size={size} strokeWidth={2.4} />
  );
}

export function InjuryFlash({
  state,
  group,
  onEnd,
}: {
  state: GameState;
  group: InjuryGroup | null;
  onEnd(): void;
}) {
  const reduced = useReducedMotion();
  const [up, setUp] = useState<string | null>(null);
  const heard = useRef(new Set<string>());
  const key = group?.key ?? null;

  // Its sounds, once a group: each strip's crack and voice as it drops in.
  useEffect(() => {
    if (!group || heard.current.has(group.key)) return;
    heard.current.add(group.key);
    group.strips.forEach((s, i) => {
      const at = i * F.staggerSec + (s.party ? P.flySec : 0);
      playCues(hurtCues(state, s.hikerId, s.out, at));
    });
    // Only when a new group shows (the state moves on under it).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // It stays its time, then slides up; then it's done.
  useEffect(() => {
    if (!group) return;
    const going = up === group.key;
    const ms = (going ? F.upSec : groupHoldSec(group, F)) * 1000;
    const t = window.setTimeout(() => (going ? onEnd() : setUp(group.key)), ms);
    return () => window.clearTimeout(t);
  }, [group, up, onEnd]);

  // A click or tap anywhere ends it sooner (and still does what it does).
  useEffect(() => {
    if (!key) return;
    const tap = () => setUp(key);
    window.addEventListener('pointerdown', tap, true);
    return () => window.removeEventListener('pointerdown', tap, true);
  }, [key]);

  if (!group) return null;
  const out = group.strips.some((s) => s.out);
  const going = up === group.key;
  return (
    <div
      key={group.key}
      className={styles.layer}
      style={VARS}
      data-reduced={reduced || undefined}
      role="status"
      aria-live="assertive"
    >
      {!reduced && <div className={styles.glow} data-out={out || undefined} />}
      {!reduced && out && <div className={styles.dim} />}
      <div className={styles.stack}>
        {group.strips.map((s, i) => (
          <div
            key={s.key}
            className={styles.strip}
            data-out={s.out || undefined}
            data-up={going || undefined}
            style={{ '--delay': `${i * F.staggerSec}s` } as CSSProperties}
          >
            <span className={styles.badge} data-out={s.out || undefined} aria-hidden="true">
              <StripIconView icon={s.icon} size={Math.round(F.iconPx * 0.56)} />
            </span>
            <span className={styles.words}>
              <b className={styles.name}>{s.title}</b>
              <small className={styles.line}>{s.line}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
