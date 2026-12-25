/**
 * Hooks the quick games share: the fixed-step game loop, reporting how the
 * game ended once (after the last frame has stayed up a moment), and keys.
 */
import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { useDemoMode } from '../demo';
import { BALANCE } from '../../../config/balance';
import type { MinigameResult } from '../../../minigames/types';
import { frameSec, useCountingIn, useGameSpeedRef } from '../gameClock';
import { useGameMarks } from '../onlinePlay';

const FIXED = 1 / 120;

/**
 * Runs `tick` at a fixed step while `running` (catching up after a slow frame,
 * up to 0.25 s), on the game's clock: Slower Minigames gives fewer steps a second.
 */
export function useFixedLoop<S extends { over: boolean }>(
  running: boolean,
  setGame: Dispatch<SetStateAction<S>>,
  tick: (s: S, dt: number) => S,
): void {
  const tickRef = useRef(tick);
  const speed = useGameSpeedRef();
  useEffect(() => {
    tickRef.current = tick;
  });
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let spare = 0;
    let frame = requestAnimationFrame(function loop(now) {
      spare = Math.min(0.25, spare + frameSec(now - last, speed.current));
      last = now;
      const steps = Math.floor(spare / FIXED);
      spare -= steps * FIXED;
      if (steps > 0) {
        setGame((s) => {
          let out = s;
          for (let i = 0; i < steps && !out.over; i++) out = tickRef.current(out, FIXED);
          return out;
        });
      }
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, setGame, speed]);
}

/**
 * Once the game is over, reports its result after the last frame has stayed up a moment.
 * The pause starts once, as it ends: a redraw meanwhile (online, the link's ping and its
 * answer redraw every screen each second) doesn't start it over, and it reports the game,
 * `onDone` and `result` as they are when it's up (93-co-op-continue-and-resume.md, section 1).
 */
export function useReportOnce<S extends { over: boolean }>(
  game: S,
  still: boolean,
  onDone: (r: MinigameResult) => void,
  result: (s: S) => MinigameResult,
): void {
  const reported = useRef(false);
  // On several devices: how each hiker is doing, for the others' corner strip.
  useGameMarks(game, result);
  const latest = useRef({ game, onDone, result });
  useEffect(() => {
    latest.current = { game, onDone, result };
  });
  const { over } = game;
  useEffect(() => {
    if (!over || still || reported.current) return;
    // real time: the pause after the game ends, before the results.
    const id = window.setTimeout(() => {
      reported.current = true;
      const now = latest.current;
      now.onDone(now.result(now.game));
    }, BALANCE.minigames.quick.endPauseSec * 1000);
    return () => window.clearTimeout(id);
  }, [over, still]);
}

/**
 * Key presses while `enabled`: `onKey` gets the key (lower case for
 * letters) and says whether it used it (then the page doesn't scroll).
 * Held keys don't repeat unless `repeat` is set. None while the game counts
 * in (59-injuries-slots-and-black-diamond.md, section 4).
 */
export function useKeys(
  enabled: boolean,
  onKey: (key: string, e: KeyboardEvent) => boolean,
  onUp?: (key: string) => void,
  repeat = false,
): void {
  const keyRef = useRef(onKey);
  const upRef = useRef(onUp);
  // In the pop-up's demo the bot plays: the player's keys do nothing.
  const demo = useDemoMode();
  // While it counts in (3, 2, 1, GO!), keys do nothing.
  const counting = useCountingIn();
  useEffect(() => {
    keyRef.current = onKey;
    upRef.current = onUp;
  });
  useEffect(() => {
    if (!enabled || demo || counting) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat && !repeat) {
        if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
        return;
      }
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (keyRef.current(key, e)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      upRef.current?.(key);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [enabled, repeat, demo, counting]);
}
