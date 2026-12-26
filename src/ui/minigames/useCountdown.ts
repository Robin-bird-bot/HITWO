/**
 * A minigame's clock: seconds left out of `total`, ticking while `running`,
 * calling `onUp` once when it reaches 0. No clock (`total` null) never runs
 * out. A new `resetKey` starts it over (a new round).
 */
import { useEffect, useRef } from 'react';
import { frameSec, useGameSpeedRef } from './gameClock';
import { useClockTicks } from './sound';
import { useFed } from './fed';

export function useCountdown(
  total: number | null,
  running: boolean,
  onUp: () => void,
  resetKey: string | number = 0,
): number | null {
  const [clock, setClock] = useFed('clock', { key: resetKey, elapsed: 0 });
  const elapsed = clock.key === resetKey ? clock.elapsed : 0;
  const up = useRef(onUp);
  // Game seconds: Slower Minigames makes them last longer (56, section 9.7).
  const speed = useGameSpeedRef();
  const firedFor = useRef<string | number | null>(null);
  useEffect(() => {
    up.current = onUp;
  });
  useEffect(() => {
    if (!running || total === null) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const dt = frameSec(now - last, speed.current);
      last = now;
      setClock((c) => ({ key: resetKey, elapsed: (c.key === resetKey ? c.elapsed : 0) + dt }));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, total, resetKey, speed, setClock]);
  useEffect(() => {
    if (total !== null && running && elapsed >= total && firedFor.current !== resetKey) {
      firedFor.current = resetKey;
      up.current();
    }
  }, [elapsed, total, running, resetKey]);
  const left = total === null ? null : Math.max(0, total - elapsed);
  // The last five seconds tick, then time's up (32-audio-system.md, section 6).
  useClockTicks(left, running);
  return left;
}
