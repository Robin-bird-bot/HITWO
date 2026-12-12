/**
 * AIM: STICK on the phone layer (63-phone-patch.md, section 11): each frame
 * the `aim` stick moves the game's aim mark and a held `THROW` throws (the
 * math is aim.ts). Shared by Hailstorm, Ember Watch and Squirrel Theft.
 *
 *   useAimStick({ phone, on, mark, setMark, box, fire, repeat });
 *
 * `mark` reads where the mark is now and `setMark` moves it (the game keeps
 * it: Ember Watch's own aim, or the component's); `fire` throws at the mark
 * (the game keeps its own wait between throws). While the game counts in
 * (3, 2, 1, GO!) nothing moves or throws.
 */
import { useEffect, useRef } from 'react';
import { useCountingIn } from '../gameClock';
import { moveMark, throwsNow, type AimBox, type AimPoint } from './aim';
import type { PhoneInput } from './usePhoneInput';

export interface AimStickOptions {
  phone: PhoneInput;
  /** The player plays with AIM: STICK (on the phone layer, not the demo, the game running). */
  on: boolean;
  mark(): AimPoint;
  setMark(p: AimPoint): void;
  box: AimBox;
  /** A throw at the mark. */
  fire(): void;
  /** Holding THROW keeps throwing (Hailstorm, Ember Watch), or one throw per press (Squirrel Theft). */
  repeat: boolean;
}

export function useAimStick(opts: AimStickOptions): void {
  const counting = useCountingIn();
  const on = opts.on && !counting;
  const latest = useRef(opts);
  useEffect(() => {
    latest.current = opts;
  });
  // real time: the mark follows a thumb, not the game's clock (as the flashlights' light).
  useEffect(() => {
    if (!on) return;
    let last = performance.now();
    // A THROW already held as the stick takes over waits for its next press.
    let was = latest.current.phone.held('throw');
    let frame = requestAnimationFrame(function step(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const o = latest.current;
      const v = o.phone.stick('aim');
      if (v.x || v.y) {
        const from = o.mark();
        const to = moveMark(from, v, dt, o.box);
        if (to.x !== from.x || to.y !== from.y) o.setMark(to);
      }
      const held = o.phone.held('throw');
      if (throwsNow(held, was, o.repeat)) o.fire();
      was = held;
      // real time: the next frame.
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [on]);
}
