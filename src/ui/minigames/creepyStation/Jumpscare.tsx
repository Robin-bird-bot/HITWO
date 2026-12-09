/**
 * The bear jumpscare over the game screen (48-hikers-games-and-gallery.md,
 * section 7): only the eyes, nose and roaring mouth, white and pixelly; the
 * red claws; then a dithered dissolve to black. Its timing is `jumpscare.ts`.
 * It mounts when the bear catches a hiker and runs on its own clock.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { mgSfx } from '../sound';
import { BAYER, scareCues, scareFrame, type ScareCue, type ScareOptions } from './scareTimeline';
import styles from './Jumpscare.module.css';

const J = BALANCE.ui.jumpscare;
const BEAR = asset('minigames/creepy-station/jumpscare-bear.png');
const CLAWS = asset('minigames/creepy-station/jumpscare-claws.png');
const SOUND: Record<ScareCue, string> = {
  sting: 'mg.jumpscare',
  slash: 'mg.jumpscareSlash',
  roar: 'bear.roar',
};

export function Jumpscare({ options }: { options: ScareOptions }) {
  const [t, setT] = useState(0);
  const fired = useRef(new Set<ScareCue>());
  useEffect(() => {
    const cues = scareCues(options);
    // real time: the scare after a catch is an animation, not play.
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      // real time: the scare's own clock.
      const now = (performance.now() - start) / 1000;
      for (const c of cues) {
        if (now >= c.at && !fired.current.has(c.cue)) {
          fired.current.add(c.cue);
          mgSfx(SOUND[c.cue]);
        }
      }
      setT(now);
      // real time: the scare's next frame.
      if (!scareFrame(now, options).done) raf = requestAnimationFrame(tick);
    };
    // real time: the scare's first frame.
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // It runs once, from the catch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const f = scareFrame(t, options);
  if (f.done) return <div className={styles.scare} style={{ background: '#000' }} aria-hidden />;
  return (
    <div className={styles.scare} aria-hidden>
      <div className={styles.dim} style={{ opacity: f.dim }} />
      <div
        className={styles.shake}
        style={{ transform: `translate(${f.shake.x}px, ${f.shake.y}px)` }}
      >
        {f.bear && (
          <img
            className={styles.bear}
            src={BEAR}
            alt=""
            draggable={false}
            style={{ transform: `scale(${f.bear.scale})` }}
          />
        )}
        {f.claw >= 0 && (
          <div
            className={styles.claws}
            style={
              {
                backgroundImage: `url("${CLAWS}")`,
                backgroundSize: `${320 * J.clawFrames}px 240px`,
                backgroundPosition: `${-320 * f.claw}px 0`,
              } as CSSProperties
            }
          />
        )}
      </div>
      {/* The dissolve: a 4 × 4 ordered dither, a cell at a time. */}
      {f.dither > 0 && (
        <svg className={styles.dither} viewBox="0 0 320 240" width={320} height={240}>
          <defs>
            <pattern id="scare-dither" width={4} height={4} patternUnits="userSpaceOnUse">
              {BAYER.flatMap((row, y) =>
                row.map((n, x) =>
                  n < f.dither ? (
                    <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#000" />
                  ) : null,
                ),
              )}
            </pattern>
          </defs>
          <rect width={320} height={240} fill="url(#scare-dither)" />
        </svg>
      )}
    </div>
  );
}
