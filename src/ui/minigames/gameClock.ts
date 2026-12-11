/**
 * The minigame runner's clock (56-custom-black-diamond-and-shop.md, section
 * 9.7): every game takes its time from it. Its speed is 1, or a Custom
 * hike's Slower Minigames ([0.8], `BALANCE.custom.effects.slowerClock`), which
 * the play stage gives from the game's settings (`speedOf`). While the game
 * counts in (59-injuries-slots-and-black-diamond.md, section 4) the speed is
 * 0: the game sits still and no clock runs.
 *
 * - **Stopped:** a speed of 0 (Phone mode held upright: the turn screen
 *   covers the game) stops every frame loop until it turns back.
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

/** The play stage's clock speed (1: as fast as the real clock; 0: stopped, counting in). */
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

/**
 * True while the play stage counts the game in (3, 2, 1, GO!): the game's
 * key hooks ignore keys (59, section 4). A layer over the scene takes the
 * pointer.
 */
export const CountingIn = createContext(false);

/** Whether the game is being counted in. */
export const useCountingIn = (): boolean => useContext(CountingIn);

/** A usable speed: 0 is stopped; a missing or broken one is the real clock. */
const usable = (speed: number): number => (speed >= 0 && Number.isFinite(speed) ? speed : 1);

/** A frame's game seconds: its real milliseconds at the clock's speed (none while stopped). */
export const frameSec = (realMs: number, speed: number): number => (realMs / 1000) * usable(speed);

/**
 * The longest wait a browser's timer takes: a wait set while the clock is
 * stopped doesn't end before the clock runs again (a wait that takes the
 * speed starts over when it changes).
 */
export const STOPPED_MS = 2_147_483_647;

/** The real milliseconds a wait of `ms` game milliseconds takes at the clock's speed. */
export const gameMs = (ms: number, speed: number): number => {
  const s = usable(speed);
  return s > 0 ? ms / s : STOPPED_MS;
};
