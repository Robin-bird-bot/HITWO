/**
 * The minigame runner's clock (56-custom-black-diamond-and-shop.md, section
 * 9.7): every game takes its time from it. Its speed is 1, or a Custom
 * hike's Slower Minigames ([0.8], `BALANCE.custom.effects.slowerClock`), which
 * the play stage gives from the game's settings (`speedOf`).
 *
 * - **Frame loops** multiply each frame's seconds by the speed
 *   (`useGameSpeedRef`, or the shared `useFixedLoop` and `useCountdown`).
 * - **Waits that are part of play** (a preview, the ranger's steps, a swap)
 *   divide their milliseconds by it (`gameMs`; `// game time:` marks one
 *   whose milliseconds were worked out above it).
 * - **Waits that aren't** (the pause after a game ends, a long press, a key
 *   repeat, a flash) stay in real time, marked `// real time:` where they're
 *   set (`gameClock.test.ts` checks every game).
 */
import { createContext, useContext, useEffect, useRef, type MutableRefObject } from 'react';

/** The play stage's clock speed (1: as fast as the real clock). */
export const GameSpeed = createContext(1);

/** The game's clock speed. */
export const useGameSpeed = (): number => useContext(GameSpeed);

/** The clock speed in a ref, for frame loops that run outside React's renders. */
export function useGameSpeedRef(): MutableRefObject<number> {
  const speed = useGameSpeed();
  const ref = useRef(speed);
  useEffect(() => {
    ref.current = speed;
  });
  return ref;
}

/** A frame's game seconds: its real milliseconds at the clock's speed. */
export const frameSec = (realMs: number, speed: number): number =>
  (realMs / 1000) * (speed > 0 ? speed : 1);

/** The real milliseconds a wait of `ms` game milliseconds takes at the clock's speed. */
export const gameMs = (ms: number, speed: number): number => ms / (speed > 0 ? speed : 1);
