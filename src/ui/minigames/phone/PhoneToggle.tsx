/**
 * A toggle in a strip (60-phone-controls.md, section 6; mock-up
 * phone-mines.png): two stacked halves (MOW / BAG IT) under A TAP WILL. The
 * lit half is what a tap on the game does; the game takes it with
 * `input.takeToggle(id)`, and it springs back to the top half (Claude's call).
 */
import { useContext, type CSSProperties } from 'react';
import type { ToggleControl } from './scheme';
import { PhoneStoreContext } from './store';
import styles from './phone.module.css';

export function PhoneToggle({ control, scale = 1 }: { control: ToggleControl; scale?: number }) {
  const store = useContext(PhoneStoreContext);
  const lit = store?.toggle(control.id) ?? 0;
  const live = !!store && !store.demo;
  return (
    <div
      className={styles.toggleBox}
      data-toggle={control.id}
      style={{ '--s': scale } as CSSProperties}
    >
      <div className={styles.label}>A TAP WILL</div>
      <div className={styles.toggle} role="radiogroup" aria-label="A tap will">
        {control.halves.map((word, i) => (
          <button
            key={word}
            type="button"
            role="radio"
            aria-checked={lit === i}
            data-on={lit === i || undefined}
            tabIndex={-1}
            {...(live
              ? {
                  onPointerDown: (e: { stopPropagation(): void }) => {
                    e.stopPropagation();
                    store?.setToggle(control.id, i);
                  },
                }
              : {})}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  );
}
