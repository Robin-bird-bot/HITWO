/**
 * The big gold button when everyone has acted (36-phase-12b.md, section 7):
 * EVERYONE HAS ACTED over what comes next, with its icon and an arrow, at the
 * lower middle of the map. It pops up a moment after the last action with
 * `ui.allActed` and pulses gently; pressing it ends the phase like End phase,
 * without asking. With "Move on when everyone has acted" on, a ring fills
 * around it and the phase ends by itself; anything opening over the map
 * hides it and stops the ring.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { Icon } from '../icons/Icon';
import { movesOnNow, type NextStep } from './nextStep';
import styles from './NextStepButton.module.css';

const X = BALANCE.ui.overhaul.next;

export function NextStepButton({
  next,
  covered,
  auto,
  onPress,
  phone = false,
}: {
  next: NextStep | null;
  /** Something is open over the map: it hides. */
  covered: boolean;
  /** "Move on when everyone has acted" is on. */
  auto: boolean;
  onPress(): void;
  /** The hike's phone layout (70-phone-hike.md, section 3): 52 tall, filling its slot in the bottom row. */
  phone?: boolean;
}) {
  const wanted = !!next && !covered;
  // It shows a moment after the last action, with its sound.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!wanted) return;
    const t = setTimeout(() => {
      setShown(true);
      sfx('ui.allActed');
    }, X.showMs);
    return () => {
      clearTimeout(t);
      setShown(false);
    };
  }, [wanted, next?.label]);

  const press = useRef(onPress);
  useEffect(() => {
    press.current = onPress;
  });
  const go = () => {
    sfx('ui.endPhase');
    press.current();
  };
  // Moving on by itself: the ring fills, then the phase ends.
  const autoNow = shown && movesOnNow({ on: auto, next, covered });
  useEffect(() => {
    if (!autoNow) return;
    const t = setTimeout(go, X.autoMs);
    return () => clearTimeout(t);
  }, [autoNow]);

  if (!next || !shown) return null;
  return (
    <button
      type="button"
      className={styles.next}
      data-tut="next-step"
      data-sound="none"
      data-auto={autoNow || undefined}
      data-phone={phone || undefined}
      style={{ '--auto': `${X.autoMs}ms` } as CSSProperties}
      onClick={go}
    >
      {autoNow && (
        <svg
          className={styles.ring}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect
            className={styles.ringEdge}
            x="1"
            y="2"
            width="98"
            height="96"
            rx="3"
            ry="15"
            pathLength="100"
          />
          <rect
            className={styles.ringFill}
            x="1"
            y="2"
            width="98"
            height="96"
            rx="3"
            ry="15"
            pathLength="100"
          />
        </svg>
      )}
      <Icon name={next.icon} size={phone ? 22 : 34} />
      <span className={styles.words}>
        <small>EVERYONE HAS ACTED</small>
        <b>{next.label}</b>
      </span>
      <span className={styles.arrow} aria-hidden="true">
        →
      </span>
    </button>
  );
}
