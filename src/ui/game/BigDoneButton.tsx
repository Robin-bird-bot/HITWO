/**
 * The big DONE (97-co-op-changes.md, section 3.1; mock-up 97-done-big.png):
 * once a co-op player has nothing left to do, DONE leaves its corner for the
 * bottom middle of the trail, pulsing gently. It hides under any window.
 * Pressed, it goes back to its corner, with who it waits for.
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../config/balance';
import type { BigDone } from './bigDone';
import styles from './BigDoneButton.module.css';

const D = BALANCE.ui.bigDone;

export function BigDoneButton({
  done,
  covered,
  onPress,
  phone = false,
}: {
  done: BigDone | null;
  /** Something is open over the map: it hides. */
  covered: boolean;
  onPress(): void;
  /** The hike's phone layout: between the party strip and END, over the bottom row. */
  phone?: boolean;
}) {
  const wanted = !!done && !covered;
  // A moment after the last action, so it never flashes up before a challenge opens.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!wanted) return;
    const t = setTimeout(() => setShown(true), D.showMs);
    return () => {
      clearTimeout(t);
      setShown(false);
    };
  }, [wanted]);
  // The one in the corner is away while this one is up (`html[data-big-done]`).
  useEffect(() => {
    if (!shown) return;
    document.documentElement.dataset.bigDone = '';
    return () => void delete document.documentElement.dataset.bigDone;
  }, [shown]);

  if (!done || !shown) return null;
  return <BigDoneFace done={done} phone={phone} onPress={onPress} />;
}

/** The button itself. */
export function BigDoneFace({
  done,
  phone = false,
  onPress,
}: {
  done: BigDone;
  phone?: boolean;
  onPress(): void;
}) {
  return (
    <button
      type="button"
      className={styles.big}
      data-big=""
      data-phone={phone || undefined}
      data-long={done.label.length > D.longFrom || undefined}
      data-sound="ui.endPhase"
      onClick={onPress}
    >
      <b>{done.label}</b>
      <small>{done.sub}</small>
    </button>
  );
}
