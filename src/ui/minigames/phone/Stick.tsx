/**
 * The stick (60-phone-controls.md, section 6; mock-ups phone-station.png,
 * phone-firefly.png): a faint green ring [104] px across with a cross, and
 * a knob [46] px in the active hiker's color. Fixed (the default) sits at
 * the bottom of its strip; Float appears where the thumb lands anywhere in
 * the strip and fades back home when let go. Its output (stickMath.ts)
 * goes to the layer's store; in a game built on keys it also holds the
 * game's keys. In the pop-up's demo it only shows what the bot does.
 *
 * The smoother stick (63-phone-patch.md, sections 9 and 10): past its reach
 * the middle follows the finger on a leash (the knob draws as before, from
 * the middle), four ways don't flicker near a diagonal, and in Float the
 * resting ring lets touches through, so a thumb on the stick's usual spot
 * starts it there; the area reaches [20%] of the game's width into the
 * game, unless the game takes gestures there.
 *
 * The finger's place goes through `fromScreen` (63-phone-patch.md, section
 * 16): played sideways anyway, the stick reads the same way round.
 */
import { useContext, useState, type CSSProperties, type PointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { fromScreen, fromScreenBox } from '../../app/fromScreen';
import { useMinigameColor } from '../useMinigameColor';
import type { StickControl } from './scheme';
import { PhoneStoreContext } from './store';
import {
  ARROW_KEYS,
  heldKeys,
  knobAt,
  leash,
  NO_WAYS,
  STICK_STILL,
  stickToKeys,
  stickVector,
  type HeldWays,
  type StickVector,
} from './stickMath';
import { useVirtualKeys } from './useVirtualKeys';
import styles from './phone.module.css';

const S = BALANCE.phone.stick;
const NO_HIKER = { color: '#d3dfaf' };

interface Held {
  pointerId: number;
  /**
   * The stick's middle on the screen (the app's frame): the ring's (Fixed) or where the thumb
   * landed (Float), then one reach behind the finger once it goes past (the
   * leash). It goes home when the finger lifts.
   */
  cx: number;
  cy: number;
  /** Float: the strip's top-left on the screen, so the ring draws at the middle. */
  origin: { x: number; y: number } | null;
  knob: { x: number; y: number };
  v: StickVector;
  /** A game built on keys: the ways held now (four ways remember theirs). */
  ways: HeldWays;
}

export function Stick({
  control,
  float = false,
  scale = 1,
  side = 'left',
  reach: floatReach = 0,
}: {
  control: StickControl;
  /** Settings → Controls' Joysticks: Float. */
  float?: boolean;
  /** Stick size (and the demo's smaller controls). */
  scale?: number;
  /** The strip it's in: Float's area reaches into the game on this side's inner edge. */
  side?: 'left' | 'right';
  /** Float: how far the area reaches into the game (px; 0 keeps it to the strip). */
  reach?: number;
}) {
  const store = useContext(PhoneStoreContext);
  const color = useMinigameColor(store?.active() ?? NO_HIKER);
  const ring = S.ringPx * scale;
  const knob = S.knobPx * scale;
  const reach = (ring - knob) / 2;
  const [held, setHeld] = useState<Held | null>(null);
  const demo = !store || store.demo;
  /** Float: how far the area reaches into the game (px). */
  const into = Math.max(0, floatReach);

  // A game built on keys: the stick holds its keys.
  const keys = control.keys
    ? { ...ARROW_KEYS, ...(control.keys === true ? {} : control.keys) }
    : null;
  useVirtualKeys(keys && held && !demo ? heldKeys(held.ways, keys) : []);

  /**
   * The finger moved: past the reach the middle follows it (the leash), the
   * knob follows it from the middle, and the store gets the stick's output.
   */
  const follow = (h: Held, x: number, y: number): Held => {
    const mid = leash({ x: h.cx, y: h.cy }, { x, y }, ring / 2);
    const dx = x - mid.x;
    const dy = y - mid.y;
    const v = stickVector(dx, dy, ring / 2);
    store?.setStick(control.id, v);
    const ways = keys ? stickToKeys(v, control.mode, undefined, h.ways) : NO_WAYS;
    return { ...h, cx: mid.x, cy: mid.y, knob: knobAt(dx, dy, reach), v, ways };
  };
  const begin = (e: PointerEvent<HTMLElement>, landing: boolean) => {
    if (!store || store.demo || held || !store.grab(e.pointerId, control.id)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const box = fromScreenBox(e.currentTarget.getBoundingClientRect());
    const finger = fromScreen(e.clientX, e.clientY);
    const h: Held = landing
      ? {
          pointerId: e.pointerId,
          cx: finger.x,
          cy: finger.y,
          // The right strip's area starts `reach` before the strip, in the game.
          origin: { x: box.left + (side === 'right' ? into : 0), y: box.top },
          knob: { x: 0, y: 0 },
          v: STICK_STILL,
          ways: NO_WAYS,
        }
      : {
          pointerId: e.pointerId,
          cx: box.left + box.width / 2,
          cy: box.top + box.height / 2,
          origin: null,
          knob: { x: 0, y: 0 },
          v: STICK_STILL,
          ways: NO_WAYS,
        };
    setHeld(follow(h, finger.x, finger.y));
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (held?.pointerId !== e.pointerId) return;
    const finger = fromScreen(e.clientX, e.clientY);
    setHeld(follow(held, finger.x, finger.y));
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
  // Float: the whole strip (and [20%] of the game beside it) takes the thumb;
  // the resting ring lets touches through, so its usual spot starts it too.
  // The ring shows at the middle, and fades back home when let go.
  return (
    <>
      <div
        className={styles.floatArea}
        data-float-area={side}
        style={side === 'right' ? { left: -into } : { right: -into }}
        onPointerDown={(e) => begin(e, true)}
        {...handlers}
      />
      <div
        className={styles.stickBox}
        data-stick={control.id}
        data-away={held ? '' : undefined}
        data-home={held ? undefined : ''}
        style={{ pointerEvents: 'none' }}
      >
        {label}
        {ringOf({})}
      </div>
      {held?.origin && (
        <div
          className={styles.floating}
          style={{
            left: held.cx - held.origin.x - ring / 2,
            top: held.cy - held.origin.y - ring / 2,
          }}
        >
          {ringOf({})}
        </div>
      )}
    </>
  );
}
