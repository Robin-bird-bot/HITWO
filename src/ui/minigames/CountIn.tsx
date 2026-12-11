/**
 * The count-in over a game (59-injuries-slots-and-black-diamond.md, section
 * 4; mock-up docs/mockups/dec10/countdown.png): 3, 2, 1 and GO! in the
 * middle of the scene, in Edit Undo, light green with a thick dark outline,
 * each popping in; under it who goes first, or EVERYONE AT ONCE. Each step
 * plays its sound as it shows. The layer takes every pointer press, so
 * nothing reaches the game until GO! is gone; the play stage stops the
 * game's clock and keys meanwhile (`GameSpeed` 0, `CountingIn`).
 *
 * Reduced motion: the numbers change without the pop.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { COUNT_STEPS, countInLine } from '../../minigames/countIn';
import type { MinigameInfo } from '../../minigames/types';
import { PixelScreen } from './PixelScreen';
import { mgSfx } from './sound';
import styles from './CountIn.module.css';

const C = BALANCE.minigames.countIn;

export function CountIn({
  info,
  players,
  onDone,
  hold,
}: {
  info: Pick<MinigameInfo, 'atOnce'>;
  /** Who plays, in line order. */
  players: readonly { name: string }[];
  /** GO! has gone: the game runs. */
  onDone(): void;
  /** Stay on this step (the debug page's stills). */
  hold?: number;
}) {
  const [step, setStep] = useState(() =>
    hold === undefined ? 0 : Math.max(0, Math.min(COUNT_STEPS.length - 1, hold)),
  );
  const now = COUNT_STEPS[step] ?? COUNT_STEPS[0]!;
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // Each step's sound as it shows: the beeps match the numbers.
  useEffect(() => {
    mgSfx(now.sound);
  }, [now]);
  useEffect(() => {
    if (hold !== undefined) return;
    // real time: the count-in itself (the game's clock is stopped while it runs).
    const id = window.setTimeout(() => {
      if (step + 1 < COUNT_STEPS.length) setStep(step + 1);
      else done.current();
    }, now.sec * 1000);
    return () => window.clearTimeout(id);
  }, [step, now, hold]);

  const line = countInLine(info, players);
  return (
    <PixelScreen transparent className={styles.overlay}>
      <div
        className={styles.block}
        data-count-in=""
        onPointerDown={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span
          key={step}
          className={styles.word}
          style={
            {
              fontSize: C.fontPx,
              '--pop-from': C.popFrom,
              '--pop-sec': `${C.popSec}s`,
            } as CSSProperties
          }
        >
          {now.word}
        </span>
        {line && <span className={styles.line}>{line}</span>}
      </div>
    </PixelScreen>
  );
}
