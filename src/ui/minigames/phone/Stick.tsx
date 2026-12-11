/**
 * The stick (60-phone-controls.md, section 6; mock-ups phone-station.png,
 * phone-firefly.png): a faint green ring [104] px across with a cross, and
 * a knob [46] px in the active hiker's color. Fixed (the default) sits at
 * the bottom of its strip; Float appears where the thumb lands anywhere in
 * the strip and fades back home when let go. Its output (stickMath.ts)
 * goes to the layer's store; in a game built on keys it also holds the
 * game's keys. In the pop-up's demo it only shows what the bot does.
 */
import { useContext, useState, type CSSProperties, type PointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { useMinigameColor } from '../useMinigameColor';
import type { StickControl } from './scheme';
import { PhoneStoreContext } from './store';
import {
  ARROW_KEYS,
  heldKeys,
  knobAt,
  STICK_STILL,
  stickToKeys,
  stickVector,
  type StickVector,
} from './stickMath';
import { useVirtualKeys } from './useVirtualKeys';
import styles from './phone.module.css';

const S = BALANCE.phone.stick;
const NO_HIKER = { color: '#d3dfaf' };

interface Held {
  pointerId: number;
  /** The stick's middle on the screen: the ring's (Fixed) or where the thumb landed (Float). */
  cx: number;
  cy: number;
  /** Float: where the thumb landed, in the strip. */
  at: { x: number; y: number } | null;
  knob: { x: number; y: number };
  v: StickVector;
}

export function Stick({
  control,
  float = false,
  scale = 1,
}: {
  control: StickControl;
  /** Settings → Controls' Joysticks: Float. */
  float?: boolean;
  /** Stick size (and the demo's smaller controls). */
  scale?: number;
}) {
  const store = useContext(PhoneStoreContext);
  const color = useMinigameColor(store?.active() ?? NO_HIKER);
  const ring = S.ringPx * scale;
  const knob = S.knobPx * scale;
  const reach = (ring - knob) / 2;
  const [held, setHeld] = useState<Held | null>(null);
  const demo = !store || store.demo;

  // A game built on keys: the stick holds its keys.
  const keys = control.keys
    ? { ...ARROW_KEYS, ...(control.keys === true ? {} : control.keys) }
    : null;
  useVirtualKeys(keys && held && !demo ? heldKeys(stickToKeys(held.v, control.mode), keys) : []);

  /** The finger moved: the knob follows it, and the store gets the stick's output. */
  const follow = (h: Held, x: number, y: number): Held => {
    const dx = x - h.cx;
    const dy = y - h.cy;
    const v = stickVector(dx, dy, ring / 2);
    store?.setStick(control.id, v);
    return { ...h, knob: knobAt(dx, dy, reach), v };
  };
  const begin = (e: PointerEvent<HTMLElement>, landing: boolean) => {
    if (!store || store.demo || held || !store.grab(e.pointerId, control.id)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    const h: Held = landing
      ? {
          pointerId: e.pointerId,
          cx: e.clientX,
          cy: e.clientY,
          at: { x: e.clientX - box.left, y: e.clientY - box.top },
          knob: { x: 0, y: 0 },
          v: STICK_STILL,
        }
      : {
          pointerId: e.pointerId,
          cx: box.left + box.width / 2,
          cy: box.top + box.height / 2,
          at: null,
          knob: { x: 0, y: 0 },
          v: STICK_STILL,
        };
    setHeld(follow(h, e.clientX, e.clientY));
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (held?.pointerId === e.pointerId) setHeld(follow(held, e.clientX, e.clientY));
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    if (held?.pointerId !== e.pointerId || !store) return;
    store.letGo(e.pointerId);
    store.setStick(control.id, STICK_STILL);
    setHeld(null);
  };
  const handlers = demo
    ? {}
    : { onPointerMove: move, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end };

  const shown = demo ? (store?.stick(control.id) ?? STICK_STILL) : null;
  const offset =
    held?.knob ?? (shown ? { x: shown.x * reach, y: shown.y * reach } : { x: 0, y: 0 });
  const ringOf = (props: object) => (
    <div className={styles.ring} style={{ width: ring, height: ring }} {...props}>
      <div
        className={styles.knob}
        data-held={held ? '' : undefined}
        style={
          {
            width: knob,
            height: knob,
            background: color,
            transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
            '--spring': `${S.springSec}s`,
          } as CSSProperties
        }
      />
    </div>
  );
  const label = (
    <div className={styles.label} style={{ '--s': scale } as CSSProperties}>
      {control.label}
      {control.sub && <b>{control.sub}</b>}
    </div>
  );

  if (!float || demo) {
    return (
      <div className={styles.stickBox} data-stick={control.id}>
        {label}
        {ringOf({
          ...(demo ? {} : { onPointerDown: (e: PointerEvent<HTMLElement>) => begin(e, false) }),
          ...handlers,
        })}
      </div>
    );
  }
  // Float: the whole strip takes the thumb; the ring shows where it lands, and fades back home.
  return (
    <>
      <div className={styles.floatArea} onPointerDown={(e) => begin(e, true)} {...handlers} />
      <div
        className={styles.stickBox}
        data-stick={control.id}
        data-away={held ? '' : undefined}
        data-home={held ? undefined : ''}
      >
        {label}
        {ringOf({})}
      </div>
      {held?.at && (
        <div
          className={styles.floating}
          style={{ left: held.at.x - ring / 2, top: held.at.y - ring / 2 }}
        >
          {ringOf({})}
        </div>
      )}
    </>
  );
}
