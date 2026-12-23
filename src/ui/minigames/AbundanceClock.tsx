/**
 * The hike's Abundance bar becoming the Woods Monster's clock, over his Dodge
 * while it stands still (84-woods-monster-entrance-gift-and-song.md, section
 * 3.2). Its steps are `clockIntro.ts`; the count-in comes after it.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { useReducedMotion } from '../app/useReducedMotion';
import { abundanceColor } from '../panels/abundanceLook';
import { CLOCK_LINE, clockCues, clockFrame } from './clockIntro';
import { SurviveMeter } from './dodge/SurviveMeter';
import { PixelScreen } from './PixelScreen';
import { mgSfx } from './sound';
import styles from './AbundanceClock.module.css';

export interface ClockIntro {
  /** The biome's Abundance as he came. */
  abundance: number;
  /** How long his Dodge lasts (s). */
  secs: number;
}

/** The bar's track on the panel, and the meter's on Dodge's top line (scene units). */
const BAR = { x: 87.5, y: 95.5, w: 145, h: 6.5 };
const METER = { x: 143.25, y: 9, w: 84, h: 6 };

export function AbundanceClock({ intro, onDone }: { intro: ClockIntro; onDone(): void }) {
  const reduced = useReducedMotion();
  const [t, setT] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    let raf = 0;
    let start: number | null = null;
    const owed = [...clockCues(reduced)];
    // real time: the game's own clock is stopped under it.
    const tick = (now: number) => {
      start ??= now;
      const at = (now - start) / 1000;
      while (owed.length && at >= owed[0]!.at) mgSfx(owed.shift()!.sound);
      setT(at);
      if (clockFrame(at, reduced).done) done.current();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const f = clockFrame(t, reduced);
  const max = BALANCE.abundance.max;
  const level = Math.max(0, Math.min(max, Math.floor(intro.abundance)));
  const full = level / max;
  const from = { x: BAR.x + BAR.w * full, w: BAR.w * (1 - full) };
  const at = f.fly?.at ?? 0;
  const between = (a: number, b: number) => a + (b - a) * at;
  return (
    <PixelScreen transparent className={styles.overlay}>
      <div
        className={styles.block}
        data-abundance-clock=""
        onPointerDown={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <SurviveMeter share={f.fill} secs={f.fill > 0 ? intro.secs : null} />
        <div
          className={styles.panel}
          style={{ opacity: f.panel.opacity, transform: `scale(${f.panel.scale})` }}
        >
          <div className={styles.head}>
            <span>ABUNDANCE</span>
            <span>
              {level}/{max}
            </span>
          </div>
          <div className={styles.track}>
            <span
              className={styles.fill}
              style={{ width: `${full * 100}%`, background: abundanceColor(level) }}
            />
            <span
              className={styles.empty}
              style={{ left: `${full * 100}%`, right: 0, opacity: f.empty }}
            />
          </div>
        </div>
        <p className={styles.line} style={{ opacity: f.line }}>
          {CLOCK_LINE}
        </p>
        {f.fly && (
          <span
            className={styles.fly}
            style={{
              left: between(from.x, METER.x),
              top: between(BAR.y, METER.y),
              width: between(from.w, METER.w),
              height: between(BAR.h, METER.h),
              opacity: f.fly.opacity,
            }}
          />
        )}
      </div>
    </PixelScreen>
  );
}
