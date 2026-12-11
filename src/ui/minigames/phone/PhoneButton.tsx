/**
 * A button in a strip (60-phone-controls.md, section 6): round [66] px
 * (JUMP [78], CATCH [82]) or tall [96 × 150] (Rafting's paddles), in the
 * minigame's green box style, with words, never key letters. Lit (light
 * green, dark text) while pressed or while the game lights it (the thing to
 * press now). It can be held or tapped; in a game built on keys it holds
 * its key while pressed.
 */
import { useContext, useState, type CSSProperties, type PointerEvent } from 'react';
import { TriText } from '../../icons/Tri';
import { buttonSize, type ButtonControl } from './scheme';
import { PhoneStoreContext } from './store';
import { sendKey } from './useVirtualKeys';
import styles from './phone.module.css';

export function PhoneButton({ control, scale = 1 }: { control: ButtonControl; scale?: number }) {
  const store = useContext(PhoneStoreContext);
  const [finger, setFinger] = useState<number | null>(null);
  const look = store?.look(control.id) ?? {};
  const { w, h } = buttonSize(control.size);
  const demo = !store || store.demo;

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (!store || store.demo || !store.grab(e.pointerId, control.id)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setFinger(e.pointerId);
    if (control.key) sendKey(control.key, true);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    if (finger !== e.pointerId || !store) return;
    store.letGo(e.pointerId);
    setFinger(null);
    if (control.key) sendKey(control.key, false);
  };

  return (
    <button
      type="button"
      className={styles.button}
      data-tall={control.size === 'tall' || undefined}
      data-lit={finger !== null || look.lit || undefined}
      data-button={control.id}
      tabIndex={-1}
      style={{ width: w * scale, height: h * scale, '--s': scale } as CSSProperties}
      {...(demo
        ? {}
        : {
            onPointerDown: down,
            onPointerUp: up,
            onPointerCancel: up,
            onLostPointerCapture: up,
            onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
          })}
    >
      <TriText text={look.label ?? control.label} />
    </button>
  );
}
