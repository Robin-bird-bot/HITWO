/**
 * A tall faint pad in a strip (64-touch-reworks.md, section 9; mock-up
 * phone-lava-touch.png): Floor Is Lava's ◀ and ▶ in TOUCH, showing which
 * half of the screen runs which way. Rafting's paddle size, but not a
 * button: it takes no finger of its own, so a finger on it reaches the
 * game like the rest of the strip (`screen`). It lights while the game
 * runs that way (`phone.show(id, { lit })`), and in the pop-up's demo as
 * the bot runs.
 */
import { useContext, type CSSProperties } from 'react';
import { TriText } from '../../icons/Tri';
import { buttonSize, type PadControl } from './scheme';
import { PhoneStoreContext } from './store';
import styles from './phone.module.css';

export function PhonePad({ control, scale = 1 }: { control: PadControl; scale?: number }) {
  const store = useContext(PhoneStoreContext);
  const lit = !!store?.look(control.id).lit;
  const { w, h } = buttonSize('tall');
  return (
    <span
      className={styles.pad}
      data-pad={control.id}
      data-lit={lit || undefined}
      style={{ width: w * scale, height: h * scale, '--s': scale } as CSSProperties}
    >
      <TriText text={control.label} />
    </span>
  );
}
