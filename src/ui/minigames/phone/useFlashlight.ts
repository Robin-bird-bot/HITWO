/**
 * A flashlight game's light on a phone (60-phone-controls.md, section 8.1),
 * shared by Spooky Ghost!, Find the Object, Resource Memory and Safari: the
 * FINGER light (above the finger, gliding, once the finger has been held
 * [0.15 s] or moved [8 px]: 63-phone-patch.md, section 14) or the STICK
 * light (the right stick's `light`), and a tap in the light picks. The
 * math is light.ts.
 *
 *   const handlers = useFlashlight({ phone, sceneRef, on, light, radius, move, pick });
 *
 * `move` sets the game's light (every frame it moves), `pick` is a tap on
 * something in the light (the game's own click). Spread `handlers` on the
 * play area in place of the mouse's. In the pop-up's demo (`demo`) the bot
 * moves the light and the STICK pick's knob follows it.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { BALANCE } from '../../../config/balance';
import { useCountingIn } from '../gameClock';
import {
  aboveFinger,
  glide,
  lightFollows,
  lightTap,
  lightWay,
  stickLight,
  type LightAxis,
  type LightPoint,
} from './light';
// The kit's gestures through its index, as the games take them.
import { useGameGestures, type GameGestures } from './index';
import type { PhoneInput } from './usePhoneInput';

export interface FlashlightOptions {
  phone: PhoneInput;
  sceneRef: RefObject<HTMLElement | null>;
  /** The player's own play on a phone (not the demo, the game running). */
  on: boolean;
  /** The pop-up's demo on a phone: the STICK knob shows the bot's light. */
  demo?: boolean;
  /** The game's light now (scene units) and its reach. */
  light: LightPoint;
  radius: number;
  axis?: LightAxis;
  /** Keeps the light in the game's field. */
  clamp?(p: LightPoint): LightPoint;
  /** Sets the game's light. */
  move(p: LightPoint): void;
  /** A tap on something in the light: the game's own click there. */
  pick(p: LightPoint): void;
  /** The stick's id in the scheme (`light`). */
  stickId?: string;
}

/** Pointer handlers for the play area while `on` (none otherwise). */
export function useFlashlight(opts: FlashlightOptions): ReturnType<typeof useGameGestures> {
  const { phone, demo = false, stickId = 'light' } = opts;
  // While the game counts in (3, 2, 1, GO!) the light stays put.
  const counting = useCountingIn();
  const on = opts.on && !counting;
  const way = lightWay(phone.choice);
  const latest = useRef(opts);
  useEffect(() => {
    latest.current = opts;
  });
  /** Where the light is (ours while moving it), where it glides to, and where it was as the finger came down. */
  const pos = useRef<LightPoint>(opts.light);
  const target = useRef<LightPoint | null>(null);
  const atDown = useRef<LightPoint>(opts.light);
  /** FINGER: the finger down now (real time ms it came down, where it is), and whether the light follows it yet. */
  const finger = useRef<{ downMs: number; at: LightPoint; follows: boolean } | null>(null);
  const follow = (at: LightPoint) => {
    target.current = aboveFinger(at, pos.current, latest.current.axis);
  };

  // The frame loop: the glide (FINGER) or the stick (STICK).
  // real time: the light follows a finger or a thumb, not the game's clock.
  useEffect(() => {
    if (!on) return;
    pos.current = latest.current.light;
    target.current = null;
    finger.current = null;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const o = latest.current;
      const keep = o.clamp ?? ((p: LightPoint) => p);
      let next: LightPoint | null = null;
      // FINGER: a finger held long enough without moving far: the light comes to it.
      const f = finger.current;
      if (way === 'finger' && f && !f.follows && lightFollows((now - f.downMs) / 1000, 0)) {
        f.follows = true;
        target.current = aboveFinger(f.at, pos.current, o.axis);
      }
      if (way === 'stick') {
        const v = o.phone.stick(stickId);
        if (v.x || v.y) next = keep(stickLight(pos.current, v, dt, o.axis));
      } else if (target.current) {
        next = keep(glide(pos.current, target.current, dt));
        if (next.x === target.current.x && next.y === target.current.y) target.current = null;
      }
      if (next) {
        pos.current = next;
        o.move(next);
      } else {
        // Still: the game's light is where it is (a pick may have moved it).
        pos.current = o.light;
      }
      // real time: the next frame.
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [on, way, stickId]);

  // The demo: the STICK knob leans the way the bot's light goes.
  // real time: the knob shows how the light moved since the last frame.
  useEffect(() => {
    if (!demo || way !== 'stick') return;
    let was = latest.current.light;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const dt = (now - last) / 1000;
      last = now;
      const o = latest.current;
      const speed = BALANCE.phone.search.light.stickSpeed;
      if (dt > 0) {
        const vx = (o.light.x - was.x) / (speed * dt);
        const vy = o.axis === 'x' ? 0 : (o.light.y - was.y) / (speed * dt);
        const len = Math.hypot(vx, vy);
        o.phone.mirror(stickId, len > 1 ? { x: vx / len, y: vy / len } : { x: vx, y: vy });
      }
      was = o.light;
      // real time: the next frame.
      frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      latest.current.phone.mirror(stickId, { x: 0, y: 0 });
    };
  }, [demo, way, stickId]);

  const gestures: GameGestures = {
    onDown(at) {
      if (way !== 'finger') return;
      // The light stays put until the finger is held or moves (63, section 14).
      atDown.current = pos.current;
      // real time: a finger's timing, whatever the game's speed.
      finger.current = { downMs: performance.now(), at, follows: false };
    },
    onDrag(_by, at, far) {
      const f = finger.current;
      if (way !== 'finger' || !f) return;
      f.at = at;
      if (!f.follows && lightFollows(0, far)) f.follows = true;
      if (f.follows) follow(at);
    },
    onTap(at) {
      const o = latest.current;
      const from = way === 'finger' ? atDown.current : pos.current;
      if (lightTap(way, at, from, o.radius, o.axis) !== 'pick') return;
      o.pick(at);
      // The light stays ours: where it was (a quick tap), above the finger, or where the stick left it.
      o.move(pos.current);
    },
    onUp() {
      finger.current = null;
    },
  };
  return useGameGestures(opts.sceneRef, gestures, { on });
}
